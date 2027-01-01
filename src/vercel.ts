import { createHmac, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/server';
import { mailServer } from './mcp.ts';
import { apiPath, metadataRoot, metadata, challenge, oauthConfig, oauthVerifier } from './oauth.ts';
import type { Credentials } from './mail.ts';
import { access } from './grants.ts';
import { accessMonitor } from './notices.ts';
import type { sendMail } from './smtp.ts';
import { builtIn, configuration, Fault, type Context } from './vault.ts';
import { webWorkflow } from './web.ts';

function localIssuer(ctx: Context) {
  return {
    issuer: ctx.origin,
    metadata: ctx.origin + metadataRoot + apiPath,
    resource: ctx.origin + apiPath,
    scopes: ['mail:read', 'mail:prepare'],
    subject: 'owner',
    clients: [],
  };
}

const ttl = 30 * 86400000;
const field = /^[^\p{Cc}\p{Z}]{1,256}$/u;
const hostPattern = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.vercel\.app$/;
const digest = (key: string, login: string, expires: string, review?: string) =>
  createHash('sha256')
    .update(
      JSON.stringify(['naver-mail-mcp/vercel', login, expires, key, ...(review ? [review] : [])]),
    )
    .digest();

// 키 만료일과 계정을 검증값에 묶는다. 예전 합성 데이터 키로 실제 계정을 열 수 없다.
export function cloudKey(login = '', review?: string) {
  if (login && (!field.test(login) || login.includes('@'))) throw Error('LOGIN');
  const token = randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + ttl).toISOString();
  return { token, expires, hash: digest(token, login, expires, review).toString('hex') };
}

// 기존 고정 키와 분리해, 같은 검토 기기의 비밀값이 다른 계정/기간으로 옮겨지는 것을 거부한다.
export function oauthReviewSecret(login: string, expires: string, secret: string) {
  if (!/^[a-f0-9]{64}$/.test(secret)) throw Error('REVIEW_SECRET');
  const binding = createHmac('sha256', Buffer.from(secret, 'hex'))
    .update(JSON.stringify(['naver-mail-mcp/oauth-review/v1', login, expires]))
    .digest('hex');
  return secret + '.' + binding;
}

const common = { 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' };
function deny(status: number, authenticate?: string, allow = 'POST') {
  return new Response(null, {
    status,
    headers: {
      ...common,
      ...(authenticate ? { 'www-authenticate': authenticate } : {}),
      ...(status === 405 ? { allow } : {}),
      ...(status === 429 ? { 'retry-after': '60' } : {}),
    },
  });
}

function settings(env: NodeJS.ProcessEnv) {
  const host = env.NMAIL_HOST,
    hash = env.NMAIL_KEY_SHA256,
    expires = env.NMAIL_EXPIRES;
  if (
    env.VERCEL_ENV !== 'production' ||
    !host ||
    !hostPattern.test(host) ||
    !expires ||
    env.NODE_TLS_REJECT_UNAUTHORIZED === '0'
  )
    return;
  const end = Date.parse(expires),
    left = end - Date.now();
  if (!Number.isFinite(left) || left <= 0 || left > ttl) return;
  const origin = 'https://' + host;
  let credentials: Credentials = null;
  if (env.NMAIL_MODE === 'naver') {
    const login = env.NMAIL_LOGIN,
      password = env.NMAIL_APP_PASSWORD;
    if (!login || login.includes('@') || !field.test(login) || !password || !field.test(password))
      return;
    credentials = { login, password };
  } else if (env.NMAIL_MODE !== 'demo') return;

  const review = env.NMAIL_REVIEW_SECRET;
  const base = { host, origin, credentials, expires, end };
  if (env.NMAIL_AUTH === 'oauth') {
    if (hash !== undefined) return;
    const oauth = oauthConfig(env, origin, review !== undefined);
    if (!oauth) return;
    let secret;
    if (review !== undefined) {
      if (!/^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(review)) return;
      secret = review.slice(0, 64);
      const expected = oauthReviewSecret(credentials?.login ?? '', expires, secret);
      if (!timingSafeEqual(Buffer.from(expected), Buffer.from(review))) return;
    }
    return { ...base, oauth, secret };
  }
  if (
    (env.NMAIL_AUTH !== undefined && env.NMAIL_AUTH !== 'bearer') ||
    env.NMAIL_OAUTH_ISSUER !== undefined ||
    env.NMAIL_OAUTH_SUBJECT !== undefined ||
    env.NMAIL_OAUTH_CLIENT_ID !== undefined ||
    !hash ||
    !/^[a-f0-9]{64}$/.test(hash) ||
    (review !== undefined && !/^[a-f0-9]{64}$/.test(review))
  )
    return;
  return { ...base, oauth: undefined, hash, secret: review };
}

// 두 공개 경로와 Vercel 재작성 후 경로는 메타데이터만 반환한다.
export function resourceHandler(env: NodeJS.ProcessEnv) {
  return function resource(request: Request): Response {
    const ctx = configuration(env);
    const config = builtIn(env)
      ? ctx
        ? { origin: ctx.origin, host: new URL(ctx.origin).host, oauth: localIssuer(ctx) }
        : undefined
      : settings(env);
    if (!config?.oauth) return deny(404);
    const { origin, host, oauth } = config;
    if (
      ![oauth.metadata, origin + metadataRoot, origin + '/api/resource'].includes(request.url) ||
      (request.headers.has('host') && request.headers.get('host') !== host)
    )
      return deny(404);
    if (request.method !== 'GET' && request.method !== 'HEAD')
      return deny(405, undefined, 'GET, HEAD');
    return new Response(request.method === 'HEAD' ? null : JSON.stringify(metadata(oauth)), {
      headers: {
        ...common,
        'content-type': 'application/json',
        'access-control-allow-origin': '*',
      },
    });
  };
}

// Vercel은 TLS를 종료한다. 로컬 인증서, 파일 저장소, 백그라운드 타이머를 사용하지 않는다.
export function cloudHandler(
  env: NodeJS.ProcessEnv,
  ctx = configuration(env),
  notify?: typeof sendMail,
) {
  const rejected = accessMonitor(ctx, notify);
  const verify = oauthVerifier();
  let active = 0;
  return async function handle(request: Request): Promise<Response> {
    const h = request.headers;
    if (builtIn(env)) {
      if (!ctx) return deny(503);
      const { origin } = ctx;
      if (
        request.url !== origin + apiPath ||
        (h.has('host') && h.get('host') !== new URL(origin).host)
      )
        return deny(404);
      if (h.has('origin') && h.get('origin') !== origin) return deny(403);
      const auth = h.get('authorization') ?? '';
      try {
        const grant = await access(ctx, auth);
        if (!grant) {
          if (auth) await rejected();
          return deny(401, challenge(localIssuer(ctx), auth ? 'invalid_token' : undefined));
        }
        return await serve(
          request,
          grant.credentials,
          webWorkflow(ctx, grant.id, grant.scopes),
          grant.scopes,
        );
      } catch (e) {
        return deny(e instanceof Fault ? e.status : 503);
      }
    }
    const config = settings(env);
    if (!config) return deny(503);
    const { host, origin, credentials, oauth, secret } = config;

    if (request.url !== origin + apiPath || (h.has('host') && h.get('host') !== host))
      return deny(404);
    if (h.has('origin') && h.get('origin') !== origin) return deny(403);
    const auth = h.get('authorization') ?? '';
    if (oauth) {
      const status = await verify(oauth, auth);
      if (status === 401) return deny(401, challenge(oauth, auth ? 'invalid_token' : undefined));
      if (status === 403) return deny(403, challenge(oauth, 'insufficient_scope'));
      if (Date.now() >= config.end) return deny(503);
    } else if (
      !/^Bearer [a-zA-Z0-9_-]{43}$/i.test(auth) ||
      !timingSafeEqual(
        digest(auth.slice(7), credentials?.login ?? '', config.expires, secret),
        Buffer.from(config.hash, 'hex'),
      )
    )
      return deny(401, 'Bearer realm="nmail-vercel"');
    return serve(request, credentials, secret ? { secret } : undefined, oauth?.scopes);
  };
  async function serve(
    request: Request,
    credentials: Credentials,
    flow: Parameters<typeof mailServer>[1],
    scopes?: string[],
  ) {
    const h = request.headers;
    if (request.method !== 'POST') return deny(405);
    if (h.has('mcp-session-id')) return deny(400);
    if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(h.get('content-type') ?? ''))
      return deny(415);
    if (Number(h.get('content-length')) > 16384) return deny(413);
    if (active >= 4) return deny(429);
    const mcp = mailServer(credentials, flow, scopes);
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
      maxRequestBodySize: 16384,
    });
    active++;
    try {
      await mcp.connect(transport);
      const response = await transport.handleRequest(request);
      const headers = new Headers(response.headers);
      for (const [key, value] of Object.entries(common)) headers.set(key, value);
      return new Response(response.body, { status: response.status, headers });
    } catch {
      return deny(500);
    } finally {
      active--;
      await mcp.close();
    }
  }
}
