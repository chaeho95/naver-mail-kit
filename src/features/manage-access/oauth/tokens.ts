import {
  type Context,
  equal,
  randomId,
  type Grant,
  digest,
  type sendMail,
  prune,
  clearGrant,
  readScope,
  credentials,
} from '../../../entities/mailbox/index.ts';
import { type NoticeTask, reserveNotice, deliverNotice } from '../notices.ts';
import {
  registered,
  clientSecret,
  idPattern,
  accessLife,
  error,
  headers,
  resource,
  parseScopes,
} from './client.ts';

function authenticate(ctx: Context, request: Request, p: URLSearchParams) {
  let id = p.get('client_id');
  let secret = p.get('client_secret');
  const header = request.headers.get('authorization');
  if (header !== null) {
    if (secret !== null || !/^Basic [a-zA-Z0-9+/]{1,1024}={0,2}$/i.test(header)) return;
    const [username, password, extra] = Buffer.from(header.slice(6), 'base64')
      .toString('utf8')
      .split(':');
    if (!username || !password || extra !== undefined || (id !== null && id !== username)) return;
    id = username;
    secret = password;
  }
  const client = registered(ctx, id);
  if (!client) return;
  if (client.method === 'none') return secret === null ? client : undefined;
  const method = header ? 'client_secret_basic' : 'client_secret_post';
  if (client.method === method && secret && equal(secret, clientSecret(ctx, client.id)))
    return client;
}

// 서명으로 위조 토큰을 저장소 조회 전에 거부한다. 유효한 과거 갱신 토큰이 다시 도착하면
// 재사용 목록을 영구 보관하지 않고도 해당 연결 하나의 모든 권한을 폐기할 수 있다.
export function issue(ctx: Context, kind: 'a' | 'r' | 'c', id: string, nonce = randomId()) {
  const payload = [kind, id, nonce].join('.');
  return payload + '.' + ctx.sign('token:' + ctx.origin + ':' + payload);
}
function tokenId(ctx: Context, token: string, kind?: 'a' | 'r' | 'c') {
  if (token.length !== 133) return;
  const [type, id, nonce, mac] = token.split('.');
  if (
    !(type === 'a' || type === 'r' || (kind === 'c' && type === 'c')) ||
    (kind && type !== kind) ||
    !id ||
    !nonce ||
    !mac ||
    ![id, nonce, mac].every((value) => idPattern.test(value))
  )
    return;
  if (equal(mac, ctx.sign('token:' + ctx.origin + ':' + [type, id, nonce].join('.')))) return id;
}

// AI 회사는 여러 서버에서 연결 하나를 함께 쓴다. 한 서버가 토큰을 새로 받아도 다른 서버는 이전 토큰으로
// 접속한다. 그래서 이전 액세스 토큰도 만료될 때까지 받아 준다. 연결을 해제하면 모두 바로 막힌다.
const earlierLimit = 16;
const reuseWindow = 30_000;
function mint(ctx: Context, grant: Grant, now: number, used?: string) {
  if (grant.access && grant.accessEnd)
    grant.earlier = [...(grant.earlier ?? []), { access: grant.access, end: grant.accessEnd }]
      .filter((item) => item.end > now)
      .slice(-earlierLimit);
  const access_token = issue(ctx, 'a', grant.id);
  grant.access = digest(access_token);
  grant.accessEnd = Math.min(grant.expires, now + accessLife * 1000);
  // 다음 갱신 토큰은 서버 키로 정한다. 같은 요청이 겹쳐도 같은 값을 주므로 연결이 둘로 갈라지지 않는다.
  const refresh_token = grant.refresh
    ? issue(ctx, 'r', grant.id, used && ctx.sign('next:' + used))
    : undefined;
  if (refresh_token) {
    const next = digest(refresh_token);
    if (used && next !== grant.current)
      grant.replaced = { refresh: digest(used), end: now + reuseWindow };
    grant.current = next;
  } else grant.expires = grant.accessEnd;
  return {
    access_token,
    token_type: 'Bearer',
    expires_in: Math.floor((grant.accessEnd - now) / 1000),
    scope: grant.scopes.join(' '),
    refresh_token,
  };
}

export async function token(
  ctx: Context,
  request: Request,
  p: URLSearchParams,
  revoke: boolean,
  notify?: typeof sendMail,
) {
  const client = authenticate(ctx, request, p);
  if (!client) {
    const denied = error('invalid_client', 401);
    if (request.headers.has('authorization'))
      denied.headers.set('www-authenticate', 'Basic realm="nmail"');
    return denied;
  }
  const clientHash = digest(client.id);
  if (revoke) {
    const value = p.get('token');
    if (!value) return error('invalid_request');
    const id = tokenId(ctx, value);
    if (id)
      await ctx.vault.change((state) => {
        const { active } = prune(state.grants, Date.now());
        if (
          active.some((g) => g.id === id && g.clientHash === clientHash) ||
          (state.sort?.grant === id && state.sort.clientHash === clientHash)
        )
          clearGrant(state, id);
        state.grants.active = active.filter((g) => g.id !== id || g.clientHash !== clientHash);
      });
    return new Response(null, { headers });
  }
  if (p.get('resource') !== resource(ctx.origin)) return error('invalid_target');
  const type = p.get('grant_type');
  if (type !== 'authorization_code' && type !== 'refresh_token')
    return error('unsupported_grant_type');
  const code = p.get('code') ?? '';
  const verifier = p.get('code_verifier') ?? '';
  const refresh = p.get('refresh_token') ?? '';
  const id = type === 'authorization_code' ? tokenId(ctx, code, 'c') : tokenId(ctx, refresh, 'r');
  if (
    type === 'authorization_code'
      ? !id || !/^[a-zA-Z0-9._~-]{43,128}$/.test(verifier)
      : !id || !client.refresh
  )
    return error('invalid_grant');
  let task: NoticeTask | undefined;
  const result = await ctx.vault.change((state) => {
    task = undefined;
    const now = Date.now();
    const { active } = prune(state.grants, now);
    const grant = active.find((g) => g.id === id);
    if (!grant || grant.clientHash !== clientHash || grant.resource !== resource(ctx.origin))
      return;
    if (
      type === 'authorization_code' &&
      (!equal(grant.code, digest(code)) ||
        grant.redirect !== p.get('redirect_uri') ||
        !equal(grant.challenge, digest(verifier)))
    )
      return;
    const { current, replaced } = grant;
    if (
      type === 'authorization_code'
        ? grant.access !== undefined
        : !(current && equal(current, digest(refresh))) &&
          !(replaced && replaced.end > now && equal(replaced.refresh, digest(refresh)))
    ) {
      state.grants.active = active.filter((item) => item !== grant);
      clearGrant(state, grant.id);
      task = reserveNotice(state, 'replay');
      return;
    }
    if (p.has('scope')) {
      const requested = parseScopes(p.get('scope'), grant.scopes);
      if (!requested || requested.length !== grant.scopes.length) return 'invalid_scope';
    }
    return mint(ctx, grant, now, type === 'refresh_token' ? refresh : undefined);
  });
  if (task && notify) await deliverNotice(ctx, task, notify);
  if (result === 'invalid_scope') return error(result);
  return result ? Response.json(result, { headers }) : error('invalid_grant');
}

export async function access(ctx: Context, authorization: string) {
  if (!/^Bearer /i.test(authorization)) return;
  const value = authorization.slice(7);
  const id = tokenId(ctx, value, 'a');
  if (!id) return;
  const state = await ctx.vault.read();
  const grant = state.grants.active?.find((g) => g.id === id);
  const now = Date.now();
  if (
    grant &&
    grant.expires > now &&
    grant.resource === resource(ctx.origin) &&
    grant.scopes.includes(readScope) &&
    [{ access: grant.access, end: grant.accessEnd }, ...(grant.earlier ?? [])].some(
      (item) => item.access && item.end && item.end > now && equal(item.access, digest(value)),
    )
  ) {
    const account = credentials(state);
    if (account) return { id, scopes: grant.scopes, credentials: account };
  }
}
