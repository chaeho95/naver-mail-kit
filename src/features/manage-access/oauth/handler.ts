import type { Context, sendMail } from '../../../entities/mailbox/index.ts';
import { error, register } from './client.ts';
import { authorize } from './consent.ts';
import { token } from './tokens.ts';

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
