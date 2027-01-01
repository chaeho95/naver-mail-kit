import { createHash, randomBytes, createHmac } from 'node:crypto';

export const ttl = 30 * 86400000;
export const field = /^[^\p{Cc}\p{Z}]{1,256}$/u;
export const hostPattern = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.vercel\.app$/;
export const digest = (key: string, login: string, expires: string, review?: string) =>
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
