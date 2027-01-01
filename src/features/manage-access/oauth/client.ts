import { z } from 'zod';
import {
  readScope,
  prepareScope,
  type Context,
  randomId,
  digest,
  equal,
} from '../../../entities/mailbox/index.ts';

const scopes = [readScope, prepareScope];
const methods = ['none', 'client_secret_post', 'client_secret_basic'] as const;
export const accessLife = 900;
export const consentLife = 300;
export const grantLife = 30 * 86400_000;
export const resource = (origin: string) => origin + '/api/agent-mcp';
export const idPattern = /^[a-zA-Z0-9_-]{43}$/;
export const headers = {
  'cache-control': 'private, no-store',
  pragma: 'no-cache',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
};
export function error(code: string, status = 400) {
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
export function provider(uri: string) {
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

export function parseScopes(value: string | null | undefined, allowed: string[]) {
  if (value === null || value === undefined) return allowed;
  const requested = value.split(' ');
  if (requested.includes(readScope) && requested.every((item) => allowed.includes(item))) {
    return allowed.filter((item) => requested.includes(item));
  }
}

// 공개 DCR은 DB를 쓰지 않는다. 짧은 식별자 안에 허용한 콜백의 해시와 설정을 서명한다.
// 이 ID 자체는 인증이나 메일 접근 권한을 제공하지 않는다.
export const clientSecret = (ctx: Context, id: string) =>
  ctx.sign('secret:' + ctx.origin + ':' + id);
export function register(ctx: Context, body: string) {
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
    requested.includes(prepareScope) ? '1' : '0',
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
export function registered(ctx: Context, id: string | null) {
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
    allowed: write === '1' ? scopes : [readScope],
    redirects,
  };
}
