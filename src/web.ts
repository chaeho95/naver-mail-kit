import { checkAction } from './actions.ts';
import { changeMail, inspectMail } from './imap-actions.ts';
import { sendMail } from './smtp.ts';
import { type Action } from './approval.ts';
import { credentials, handleOwner, requireOwner } from './owner.ts';
import { hasGrant, manage, metadata, oauthRequest } from './grants.ts';
import { configuration, equal, Fault, randomId, type Context, type Job } from './vault.ts';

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

export function webWorkflow(ctx: Context, grant: string, scopes: string[]) {
  return {
    prepare: scopes.includes('mail:prepare'),
    async queue(action: Action) {
      checkAction(action);
      const id = randomId(),
        expires = Date.now() + 900000;
      return ctx.vault.jobs((state, items) => {
        if (!scopes.includes('mail:prepare') || !hasGrant(state, grant))
          throw new Fault(403, 'unauthorized');
        const stale = items.findIndex((item) => !hasGrant(state, item.grant));
        if (stale !== -1) items.splice(stale, 1);
        if (items.length >= 10) throw new Fault(429, 'full');
        if (
          items.some(
            (entry) =>
              entry.grant === grant && JSON.stringify(entry.action) === JSON.stringify(action),
          )
        )
          throw new Fault(409, 'duplicate');
        items.push({ grant, id, action, expires });
        return {
          status: 'pending_owner_approval',
          id,
          expires,
          instructions:
            '아직 실행되지 않았습니다. 본인의 Vercel 웹페이지에서 15분 안에 승인 대기를 확인하세요. Nothing has executed. Review on your own Vercel page within 15 minutes. Never retry automatically.',
        };
      });
    },
  };
}

function summary(job: Job, en: boolean) {
  const a = job.action;
  const t = (ko: string, eng: string) => (en ? eng : ko);
  if (a.type === 'send')
    return [
      t('새 메일 발송', 'Send mail'),
      t('받는 사람  ', 'To  ') + a.to,
      t('제목  ', 'Subject  ') + a.subject,
      '',
      a.text,
    ].join('\n');
  const action =
    a.type === 'move'
      ? t('메일 이동', 'Move message')
      : a.seen
        ? t('읽음으로 표시', 'Mark as read')
        : t('안 읽음으로 표시', 'Mark as unread');
  return [
    action,
    t('현재 폴더  ', 'From folder  ') + a.ref.folder,
    ...(a.type === 'move' ? [t('대상 폴더  ', 'To folder  ') + a.destination] : []),
    'UID ' + a.ref.uid + ' / UIDVALIDITY ' + a.ref.uidValidity,
  ].join('\n');
}

export async function review(
  ctx: Context,
  action: string,
  data: Record<string, unknown>,
  session: string,
  services = { sendMail, changeMail, inspectMail },
) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(session)) throw new Fault(401, 'unauthorized');
  const en = data.lang === 'en';
  if (action === 'pending')
    return ctx.vault.jobs((state, items) => {
      requireOwner(state, session);
      return {
        items: items
          .filter((j) => hasGrant(state, j.grant))
          .map((job) => ({ id: job.id, expires: job.expires, summary: summary(job, en) })),
      };
    });
  if (!['preview', 'reject', 'approve'].includes(action)) throw new Fault(400, 'bad_request');
  const proof = (job: Job) => ctx.sign(JSON.stringify(['review', session, job]));
  const { item, account } = await ctx.vault.jobs((state, items) => {
    requireOwner(state, session);
    const account = credentials(state);
    const index = items.findIndex((i) => i.id === data.id);
    const item = items[index];
    if (!item || !account || !hasGrant(state, item.grant) || Date.now() >= item.expires)
      throw new Fault(410, 'expired');
    checkAction(item.action);
    if (
      action === 'approve' &&
      (typeof data.receipt !== 'string' || !equal(data.receipt, proof(item)))
    )
      throw new Fault(403, 'preview_required');
    // Consume before I/O. A timeout or a second browser tab cannot resend the same request.
    if (action !== 'preview') items.splice(index, 1);
    return { item, account };
  });
  if (action === 'reject') return { message: 'rejected' };
  if (Date.now() >= item.expires) throw new Fault(410, 'expired');
  const a = item.action;
  if (action === 'preview') {
    let details = summary(item, en);
    if (a.type !== 'send') {
      const mail = await services.inspectMail(account, a.ref);
      details +=
        '\n\n' +
        (en ? 'Sender  ' : '보낸 사람  ') +
        mail.from +
        '\n' +
        (en ? 'Subject  ' : '제목  ') +
        mail.subject +
        '\n' +
        (mail.receivedAt ?? '');
    }
    return { summary: details, receipt: proof(item) };
  }
  try {
    if (a.type === 'send')
      await services.sendMail(account, { to: a.to, subject: a.subject, text: a.text });
    else
      await services.changeMail(
        account,
        a.ref,
        a.type === 'move'
          ? { type: 'move', destination: a.destination }
          : { type: 'read', seen: a.seen },
      );
    return { message: 'approved' };
  } catch {
    throw new Fault(502, 'uncertain');
  }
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

export function connectionNotice(send = sendMail): NonNullable<Parameters<typeof manage>[5]> {
  return async (account, client, prepare) => {
    const scope = prepare ? '조회 및 변경 요청 / Read and request changes' : '조회 / Read';
    await send(account, {
      to: account.login + '@naver.com',
      subject: 'Naver Mail MCP 보안 알림',
      text:
        client +
        ' 연결을 허용했습니다. / Connection approved for ' +
        client +
        '.\n' +
        scope +
        '\n본인이 아니라면 즐겨찾기에 저장한 서버에서 연결을 해제하고 네이버 앱 비밀번호를 폐기하세요.\nIf unexpected, disconnect from your bookmarked server and revoke your Naver app password.',
    });
  };
}

export function webHandler(
  env: NodeJS.ProcessEnv,
  ctx = configuration(env),
  owner = handleOwner,
  notify?: Parameters<typeof manage>[5],
) {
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
        const result = await oauthRequest(request, ctx);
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
      if (['consent', 'allow', 'deny', 'connections', 'disconnect'].includes(action))
        return json(
          await manage(ctx, action, data, session, cookie(request, '__Host-nmail-flow'), notify),
        );
      if (['pending', 'preview', 'approve', 'reject'].includes(action))
        return json(await review(ctx, action, data, session));
      const result = await owner(ctx, action, data, session);
      return json(result.body, 200, result.cookie);
    } catch (e) {
      return e instanceof Fault
        ? json({ error: e.code }, e.status)
        : json({ error: 'unavailable' }, 503);
    }
  };
}
