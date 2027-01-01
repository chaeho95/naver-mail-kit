import { Fault, configuration, type Enqueue } from '../../entities/mailbox/index.ts';
import {
  handleOwner,
  manage,
  accessMonitor,
  metadata,
  oauthRequest,
} from '../../features/manage-access/index.ts';
import { manageSort } from '../../features/organize-mail/index.ts';
import { review } from '../../features/web-review/index.ts';

const headers = {
  'cache-control': 'private, no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
};
const cookieName = '__Host-nmail-owner';
function cookie(request: Request, name: string) {
  const values = (request.headers.get('cookie') ?? '')
    .split(';')
    .map((v) => v.trim())
    .filter((v) => v.startsWith(name + '='));
  if (values.length > 1) throw new Fault(400, 'bad_request');
  return values[0]?.slice(name.length + 1) ?? '';
}
function json(body: object, status = 200, token?: string) {
  const result = Response.json(body, { status, headers });
  if (status === 429) result.headers.set('retry-after', '60');
  if (token !== undefined)
    result.headers.set(
      'set-cookie',
      cookieName +
        '=' +
        token +
        '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' +
        (token ? 900 : 0),
    );
  return result;
}

async function bounded(request: Request) {
  const max = 32768;
  if (Number(request.headers.get('content-length')) > max) throw new Fault(413, 'too_large');
  const reader = request.body?.getReader();
  if (!reader) return request;
  const chunks: Buffer[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      void reader.cancel().catch(() => {});
      throw new Fault(413, 'too_large');
    }
    chunks.push(Buffer.from(value));
  }
  return new Request(request.url, {
    headers: request.headers,
    method: request.method,
    body: Buffer.concat(chunks),
  });
}

export function webHandler(
  env: NodeJS.ProcessEnv,
  ctx = configuration(env),
  owner = handleOwner,
  notify?: Parameters<typeof manage>[5],
  enqueue?: Enqueue,
) {
  const rejected = accessMonitor(ctx, notify);
  let minute = 0,
    count = 0;
  return async function handle(request: Request): Promise<Response> {
    try {
      if (!ctx) throw new Fault(503, 'configuration');
      const url = new URL(request.url);
      if (
        url.origin !== ctx.origin ||
        (request.headers.has('host') && request.headers.get('host') !== url.host)
      )
        throw new Fault(404, 'not_found');
      const path = url.pathname;
      if (request.url.length > 8192) throw new Fault(414, 'too_large');
      if (['/api/issuer', '/.well-known/oauth-authorization-server'].includes(path)) {
        if (!['GET', 'HEAD'].includes(request.method)) throw new Fault(405, 'method');
        return new Response(
          request.method === 'HEAD' ? null : JSON.stringify(metadata(ctx.origin)),
          {
            headers: {
              ...headers,
              'content-type': 'application/json',
              'access-control-allow-origin': '*',
            },
          },
        );
      }
      if (
        !['/api/owner', '/api/authorize', '/api/register', '/api/token', '/api/revoke'].includes(
          path,
        )
      )
        throw new Fault(404, 'not_found');
      if (request.method !== (path === '/api/authorize' ? 'GET' : 'POST'))
        throw new Fault(405, 'method');
      if (path !== '/api/authorize' && url.search) throw new Fault(400, 'bad_request');
      const now = Math.floor(Date.now() / 60000);
      if (now !== minute) {
        count = 0;
        minute = now;
      }
      if (++count > 90) throw new Fault(429, 'rate_limit');
      if (path !== '/api/owner') {
        const result = await oauthRequest(request, ctx, notify);
        for (const [key, value] of Object.entries(headers)) result.headers.set(key, value);
        return result;
      }
      const h = request.headers;
      if (
        h.get('origin') !== ctx.origin ||
        (h.has('sec-fetch-site') && h.get('sec-fetch-site') !== 'same-origin')
      )
        throw new Fault(403, 'origin');
      if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(h.get('content-type') ?? ''))
        throw new Fault(415, 'bad_request');
      const data = await (await bounded(request)).json().catch(() => null);
      if (!data || Array.isArray(data) || typeof data.action !== 'string')
        throw new Fault(400, 'bad_request');
      const session = cookie(request, cookieName);
      const { action } = data;
      if (
        !['status', 'setup', 'recover', 'loginOptions'].includes(action) &&
        !/^[A-Za-z0-9_-]{43}$/.test(session)
      )
        throw new Fault(401, 'unauthorized');
      if (['sortApprove', 'sortCancel', 'sortResume'].includes(action))
        return json(await manageSort(ctx, action, data, session, enqueue));
      if (action === 'connections')
        return json({ ...(await manage(ctx, action, data, session)), sortingAvailable: !!enqueue });
      if (['consent', 'allow', 'deny', 'disconnect', 'policy'].includes(action))
        return json(
          await manage(ctx, action, data, session, cookie(request, '__Host-nmail-flow'), notify),
        );
      if (['pending', 'preview', 'approve', 'reject'].includes(action))
        return json(await review(ctx, action, data, session));
      const result = await owner(ctx, action, data, session);
      return json(result.body, 200, result.cookie);
    } catch (e) {
      if (
        e instanceof Fault &&
        ['invalid_setup', 'invalid_recovery', 'passkey_failed', 'already_setup'].includes(e.code)
      )
        await rejected();
      return e instanceof Fault
        ? json({ error: e.code }, e.status)
        : json({ error: 'unavailable' }, 503);
    }
  };
}
