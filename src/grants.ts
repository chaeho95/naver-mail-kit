import { sortSummary } from './sort-plan.ts';
import { z } from 'zod';
import { savedPages, clearGrant } from './organize.ts';
import { setAutomation, policyFor } from './automation.ts';
import { credentials, requireOwner } from './owner.ts';
import { reserveNotice, deliverNotice, recentNotices, type NoticeTask } from './notices.ts';
import type { sendMail } from './smtp.ts';
import { type Context, type State, Fault, randomId, digest, equal } from './vault.ts';

const read = 'mail:read';
const prepare = 'mail:prepare';
const scopes = [read, prepare];
const methods = ['none', 'client_secret_post', 'client_secret_basic'] as const;
const accessLife = 900;
const consentLife = 300;
const grantLife = 30 * 86400_000;
const resource = (origin: string) => origin + '/api/agent-mcp';
const idPattern = /^[a-zA-Z0-9_-]{43}$/;
const headers = {
  'cache-control': 'private, no-store',
  pragma: 'no-cache',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
};
function error(code: string, status = 400) {
  return Response.json({ error: code }, { status, headers });
}
export function metadata(origin: string) {
  return {
    issuer: origin,
    authorization_endpoint: origin + '/api/authorize',
    token_endpoint: origin + '/api/token',
    registration_endpoint: origin + '/api/register',
    revocation_endpoint: origin + '/api/revoke',
    token_endpoint_auth_methods_supported: methods,
    revocation_endpoint_auth_methods_supported: methods,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    scopes_supported: scopes,
    code_challenge_methods_supported: ['S256'],
    authorization_response_iss_parameter_supported: true,
  };
}

// 등록 시 제공자의 콜백 형식만 인정하고, 로그인 시 등록한 URI 전체와 일치하는지 확인한다.
// client_name, client_uri 등 등록자가 보내는 표시 이름이나 링크는 신뢰하지 않는다.
function provider(uri: string) {
  if (uri === 'https://claude.ai/api/mcp/auth_callback') return 'Claude';
  if (
    uri === 'https://chatgpt.com/connector_platform_oauth_redirect' ||
    /^https:\/\/chatgpt\.com\/connector\/oauth\/[A-Za-z0-9_-]{1,160}$/.test(uri)
  )
    return 'ChatGPT';
  if (
    /^https:\/\/oauth-redirect(?:-sandbox|-test)?\.googleusercontent\.com\/[ar]\/user_bound_custom-mcp-[A-Za-z0-9_-]{1,224}$/.test(
      uri,
    )
  )
    return 'Gemini';
}

const registration = z.object({
  redirect_uris: z.array(z.string().max(384)).min(1).max(8),
  token_endpoint_auth_method: z.enum(methods).default('client_secret_basic'),
  grant_types: z
    .array(z.enum(['authorization_code', 'refresh_token']))
    .min(1)
    .max(2)
    .default(['authorization_code']),
  response_types: z.array(z.literal('code')).length(1).default(['code']),
  scope: z.string().max(128).optional(),
});

function parseScopes(value: string | null | undefined, allowed: string[]) {
  if (value === null || value === undefined) return allowed;
  const requested = value.split(' ');
  if (requested.includes(read) && requested.every((item) => allowed.includes(item))) {
    return allowed.filter((item) => requested.includes(item));
  }
}

// 공개 DCR은 DB를 쓰지 않는다. 짧은 식별자 안에 허용한 콜백의 해시와 설정을 서명한다.
// 이 ID 자체는 인증이나 메일 접근 권한을 제공하지 않는다.
const clientSecret = (ctx: Context, id: string) => ctx.sign('secret:' + ctx.origin + ':' + id);
function register(ctx: Context, body: string) {
  let raw: unknown;
  try {
    raw = JSON.parse(body);
  } catch {
    return error('invalid_client_metadata');
  }
  const data = registration.safeParse(raw).data;
  if (!data || !data.grant_types.includes('authorization_code'))
    return error('invalid_client_metadata');
  const requested = parseScopes(data.scope, scopes);
  if (!requested) return error('invalid_client_metadata');
  const uris = data.redirect_uris;
  const client = provider(uris[0]!);
  if (!client || !uris.every((uri) => provider(uri) === client))
    return error('invalid_redirect_uri');
  const id = [
    randomId(),
    data.token_endpoint_auth_method,
    data.grant_types.includes('refresh_token') ? '1' : '0',
    requested.includes(prepare) ? '1' : '0',
    ...uris.map(digest),
  ].join('.');
  const client_id = id + '.' + ctx.sign('client:' + ctx.origin + ':' + id);
  return Response.json(
    {
      ...data,
      scope: requested.join(' '),
      client_id,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      ...(data.token_endpoint_auth_method === 'none'
        ? {}
        : {
            client_secret: clientSecret(ctx, client_id),
            client_secret_expires_at: 0,
          }),
    },
    { status: 201, headers },
  );
}
function registered(ctx: Context, id: string | null) {
  if (!id || id.length > 512) return;
  const parts = id.split('.');
  const signature = parts.pop();
  if (!signature || !equal(signature, ctx.sign('client:' + ctx.origin + ':' + parts.join('.'))))
    return;
  const [, method, refresh, write, ...redirects] = parts;
  return {
    id,
    method,
    refresh: refresh === '1',
    allowed: write === '1' ? scopes : [read],
    redirects,
  };
}

type Consent = {
  id: string;
  client: string;
  clientHash: string;
  redirect: string;
  resource: string;
  scopes: string[];
  challenge: string;
  refresh: boolean;
  expires: number;
  state: string;
  browser: string;
};
type Grant = Omit<Consent, 'state' | 'browser'> & {
  code: string;
  codeEnd: number;
  access?: string;
  accessEnd?: number;
  current?: string;
};
export type Grants = { pending?: Consent[]; active?: Grant[] };

function prune(store: Grants, now: number) {
  store.pending = store.pending?.filter((item) => item.expires > now) ?? [];
  store.active =
    store.active?.filter((item) => item.expires > now && (item.access || item.codeEnd > now)) ?? [];
  return { pending: store.pending, active: store.active };
}

async function authorize(ctx: Context, p: URLSearchParams) {
  const client = registered(ctx, p.get('client_id'));
  const redirect = p.get('redirect_uri') ?? '';
  const label = provider(redirect);
  if (!client || !label || !client.redirects.includes(digest(redirect)))
    return error('invalid_request');
  // PKCE는 항상 필수다. 클라이언트가 상태값을 보낸 경우에만 그대로 돌려준다.
  const state = p.get('state') ?? '';
  if (p.has('state') && !/^[\x21-\x7e]{1,4096}$/.test(state)) return error('invalid_request');
  const challenge = p.get('code_challenge') ?? '';
  if (p.get('response_type') !== 'code') return error('unsupported_response_type');
  if (!idPattern.test(challenge) || p.get('code_challenge_method') !== 'S256')
    return error('invalid_request');
  if (p.get('resource') !== resource(ctx.origin)) return error('invalid_target');
  const requested = parseScopes(p.get('scope'), client.allowed);
  if (!requested) return error('invalid_scope');
  const id = randomId(),
    browser = randomId();
  await ctx.vault.change((s) => {
    if (!credentials(s)) throw new Fault(403, 'unconfigured');
    const now = Date.now();
    const { pending } = prune(s.grants, now);
    if (pending.length >= 6) throw new Fault(429, 'busy');
    pending.push({
      id,
      client: label,
      clientHash: digest(client.id),
      redirect,
      resource: resource(ctx.origin),
      scopes: requested,
      challenge,
      refresh: client.refresh,
      expires: now + consentLife * 1000,
      state,
      browser: digest(browser),
    });
  });
  return new Response(null, {
    status: 302,
    headers: {
      ...headers,
      location: ctx.origin + '/?consent=' + id,
      'set-cookie':
        '__Host-nmail-flow=' +
        browser +
        '; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=' +
        consentLife,
    },
  });
}

export async function manage(
  ctx: Context,
  action: string,
  data: Record<string, unknown>,
  session: string,
  flow = '',
  notify?: typeof sendMail,
): Promise<object> {
  let task: NoticeTask | undefined;
  function handle(state: State) {
    task = undefined;
    requireOwner(state, session);
    const now = Date.now();
    const { pending, active } = prune(state.grants, now);
    if (action === 'connections') {
      return {
        ...sortSummary(state),
        connections: active.map(({ id, client, scopes }) => ({
          id,
          client,
          scopes,
          ...policyFor(state, id),
          ...savedPages(state, id),
        })),
        notices: recentNotices(state),
      };
    }
    if (action === 'policy') {
      setAutomation(state, data.id, data.policy);
      if (notify) task = reserveNotice(state, 'policy');
      return { message: 'updated' };
    }
    if (action === 'disconnect') {
      if (typeof data.id === 'string') clearGrant(state, data.id);
      state.grants.active = active.filter((g) => g.id !== data.id);
      return {};
    }
    const request = pending.find((item) => item.id === data.id);
    if (
      !request ||
      request.resource !== resource(ctx.origin) ||
      !idPattern.test(flow) ||
      !equal(request.browser, digest(flow))
    )
      throw new Fault(400, 'consent_expired');
    const { client, redirect, scopes, state: clientState } = request;
    if (action === 'consent') return { client, redirect, scopes };
    state.grants.pending = pending.filter((item) => item !== request);
    const target = new URL(redirect);
    target.searchParams.set('iss', ctx.origin);
    if (clientState) target.searchParams.set('state', clientState);
    if (action === 'deny') target.searchParams.set('error', 'access_denied');
    else if (action === 'allow') {
      if (!state.owner.session || state.owner.session.end <= now + 10 * 60000)
        throw new Fault(401, 'unauthorized');
      if (active.length >= 10) throw new Fault(409, 'connection_limit');
      if (data.prepare === true && !scopes.includes(prepare)) throw new Fault(400, 'invalid_scope');
      const code = issue(ctx, 'c', request.id);
      active.push({
        id: request.id,
        clientHash: request.clientHash,
        challenge: request.challenge,
        refresh: request.refresh,
        resource: request.resource,
        client,
        redirect,
        scopes: data.prepare === true ? scopes : [read],
        code: digest(code),
        codeEnd: now + 60_000,
        expires: now + grantLife,
      });
      target.searchParams.set('code', code);
      if (notify)
        task = reserveNotice(state, 'connected', { client, prepare: data.prepare === true });
    } else throw new Fault(400, 'invalid_request');
    return { redirect: target.href };
  }
  if (action === 'connections') {
    const result = handle(await ctx.vault.read());
    const usage = await ctx.vault.usage?.().catch(() => null);
    return { ...result, usage: usage ?? null };
  }
  if (action === 'consent') return handle(await ctx.vault.read());
  const response = await ctx.vault.change(handle);
  // Never send inside a retryable transaction. An SMTP failure must not repeat consent.
  if (task && notify) await deliverNotice(ctx, task, notify);
  return response;
}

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
function issue(ctx: Context, kind: 'a' | 'r' | 'c', id: string) {
  const payload = [kind, id, randomId()].join('.');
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
function mint(ctx: Context, grant: Grant, now: number) {
  const access_token = issue(ctx, 'a', grant.id);
  grant.access = digest(access_token);
  grant.accessEnd = Math.min(grant.expires, now + accessLife * 1000);
  const refresh_token = grant.refresh ? issue(ctx, 'r', grant.id) : undefined;
  if (refresh_token) grant.current = digest(refresh_token);
  else grant.expires = grant.accessEnd;
  return {
    access_token,
    token_type: 'Bearer',
    expires_in: Math.floor((grant.accessEnd - now) / 1000),
    scope: grant.scopes.join(' '),
    refresh_token,
  };
}

async function token(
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
    if (
      type === 'authorization_code'
        ? grant.access !== undefined
        : !grant.current || !equal(grant.current, digest(refresh))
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
    return mint(ctx, grant, now);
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
    grant.access &&
    grant.accessEnd &&
    grant.accessEnd > now &&
    grant.expires > now &&
    grant.resource === resource(ctx.origin) &&
    grant.scopes.includes(read) &&
    equal(grant.access, digest(value))
  ) {
    const account = credentials(state);
    if (account) return { id, scopes: grant.scopes, credentials: account };
  }
}
export function hasGrant(state: State, id: string) {
  return !!state.grants.active?.some(
    (g) => g.id === id && g.access && g.expires > Date.now() && g.scopes.includes(prepare),
  );
}

async function payload(request: Request) {
  if (!request.body || Number(request.headers.get('content-length')) > 8192) return;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(chunks).toString('utf8');
    total += value.length;
    if (total > 8192) {
      void reader.cancel().catch(() => {});
      return;
    }
    chunks.push(value);
  }
}

export async function oauthRequest(
  request: Request,
  ctx: Context,
  notify?: typeof sendMail,
): Promise<Response> {
  const url = new URL(request.url);
  if (
    url.origin !== ctx.origin ||
    url.href.length > 8192 ||
    url.hash ||
    (request.headers.has('host') && request.headers.get('host') !== url.host)
  )
    return error('invalid_request');
  const { pathname } = url;
  const authorizeRequest = pathname === '/api/authorize';
  if (!authorizeRequest && !['/api/register', '/api/token', '/api/revoke'].includes(pathname))
    return error('invalid_request', 404);
  if (request.method !== (authorizeRequest ? 'GET' : 'POST')) return error('invalid_request', 405);
  let p = url.searchParams;
  if (!authorizeRequest) {
    if (url.search || request.headers.has('content-encoding')) return error('invalid_request');
    const registering = pathname === '/api/register';
    const mime = registering ? 'application/json' : 'application/x-www-form-urlencoded';
    if (request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== mime)
      return error('invalid_request', 415);
    const body = await payload(request);
    if (body === undefined) return error('invalid_request', 413);
    if (registering) return register(ctx, body);
    p = new URLSearchParams(body);
  }
  if (p.size > 32 || new Set(p.keys()).size !== p.size || p.has('access_token'))
    return error('invalid_request');
  return authorizeRequest
    ? authorize(ctx, p)
    : token(ctx, request, p, pathname === '/api/revoke', notify);
}
