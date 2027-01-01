import { createRemoteJWKSet, decodeProtectedHeader, jwtVerify } from 'jose';

export const apiPath = '/api/agent-mcp';
export const metadataRoot = '/.well-known/oauth-protected-resource';
const issuerPattern =
  /^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)?\.auth0\.com\/$/;

export function oauthConfig(env: NodeJS.ProcessEnv, origin: string, prepare: boolean) {
  const issuer = env.NMAIL_OAUTH_ISSUER;
  const subject = env.NMAIL_OAUTH_SUBJECT;
  const clients = env.NMAIL_OAUTH_CLIENT_ID?.split(',').map((id) => id.trim());
  if (
    !issuer ||
    !issuerPattern.test(issuer) ||
    !subject ||
    !/^[^\p{C}\p{Z}]{1,255}$/u.test(subject) ||
    subject.endsWith('@clients') ||
    !clients ||
    !clients.every((id) => /^[A-Za-z0-9_-]{1,128}$/.test(id))
  )
    return;
  return {
    issuer,
    subject,
    clients,
    resource: origin + apiPath,
    metadata: origin + metadataRoot + apiPath,
    scopes: prepare ? ['mail:read', 'mail:prepare'] : ['mail:read'],
  };
}

type Config = NonNullable<ReturnType<typeof oauthConfig>>;

export function challenge(config: Config, error?: 'invalid_token' | 'insufficient_scope') {
  return [
    'Bearer realm="nmail-vercel"',
    'resource_metadata="' + config.metadata + '"',
    'scope="' + config.scopes.join(' ') + '"',
    ...(error ? ['error="' + error + '"'] : []),
  ].join(', ');
}

// 공개 메타데이터에는 인증 서버와 리소스 정보만 담는다. 계정과 클라이언트는 비공개다.
export function metadata(config: Config) {
  return {
    resource: config.resource,
    authorization_servers: [config.issuer],
    scopes_supported: config.scopes,
    bearer_methods_supported: ['header'],
  };
}

export function oauthVerifier() {
  // 함수 인스턴스에서 동일 테넌트의 공개 키만 재사용한다. 토큰과 판정은 캐시하지 않는다.
  let cache: { issuer: string; keys: ReturnType<typeof createRemoteJWKSet> } | undefined;
  return async (config: Config, authorization: string): Promise<200 | 401 | 403> => {
    if (
      authorization.length > 16384 ||
      !/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/i.test(authorization)
    )
      return 401;
    const token = authorization.slice(7);
    try {
      const header = decodeProtectedHeader(token);
      if (
        header.alg !== 'RS256' ||
        typeof header.kid !== 'string' ||
        !header.kid ||
        header.kid.length > 256 ||
        (header.typ !== undefined &&
          !['JWT', 'at+jwt', 'application/at+jwt'].includes(header.typ)) ||
        'jku' in header ||
        'jwk' in header ||
        'x5u' in header ||
        'x5c' in header
      )
        return 401;
      if (!cache || cache.issuer !== config.issuer) {
        const keys = createRemoteJWKSet(new URL('.well-known/jwks.json', config.issuer), {
          timeoutDuration: 5000,
          cooldownDuration: 30000,
          cacheMaxAge: 600000,
        });
        cache = { issuer: config.issuer, keys };
      }
      const { payload } = await jwtVerify(token, cache.keys, {
        algorithms: ['RS256'],
        issuer: config.issuer,
        subject: config.subject,
        audience: config.resource,
        requiredClaims: ['iat', 'exp'],
      });
      const { aud, iat, nbf, exp, scope, client_id, azp } = payload;
      if (
        iat === undefined ||
        exp === undefined ||
        !Number.isSafeInteger(iat) ||
        !Number.isSafeInteger(exp) ||
        (nbf !== undefined && !Number.isSafeInteger(nbf)) ||
        iat <= 0 ||
        iat > Math.floor(Date.now() / 1000) ||
        exp <= iat ||
        payload.gty === 'client-credentials' ||
        'cnf' in payload
      )
        return 401;

      // Auth0의 openid 요청에는 같은 테넌트의 userinfo 주소도 포함될 수 있다.
      if (
        Array.isArray(aud) &&
        aud.some((value) => value !== config.resource && value !== config.issuer + 'userinfo')
      )
        return 401;

      // Auth0 기본 프로필은 azp, RFC 9068 프로필은 client_id를 사용한다.
      const client = client_id === undefined ? azp : client_id;
      if (
        typeof client !== 'string' ||
        !config.clients.includes(client) ||
        (azp !== undefined && client !== azp)
      )
        return 401;
      if (typeof scope !== 'string') return 403;
      const granted = new Set(scope.split(' '));
      return config.scopes.every((value) => granted.has(value)) ? 200 : 403;
    } catch {
      // 검증 라이브러리의 오류에는 계정 식별자와 토큰 내용이 포함될 수 있다.
      return 401;
    }
  };
}
