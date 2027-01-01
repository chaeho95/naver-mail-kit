import {
  type Job,
  type Context,
  Fault,
  type State,
  hasGrant,
  count,
  requireOwner,
  credentials,
  checkedBatch,
  checkAction,
  equal,
} from '../../entities/mailbox/index.ts';
import { live, execute } from './execute.ts';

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
  if (a.type === 'batch') {
    const change = a.change;
    return [
      t('일괄 변경', 'Batch') + ' (' + a.uids.length + ')',
      t('현재 폴더  ', 'From folder  ') + a.folder,
      change.type === 'move'
        ? t('대상 폴더  ', 'To folder  ') + change.destination
        : change.seen
          ? t('읽음으로 표시', 'Mark as read')
          : t('안 읽음으로 표시', 'Mark as unread'),
      'UIDVALIDITY ' + a.uidValidity,
      'UID ' + a.uids.join(', '),
    ].join('\n');
  }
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
  services = live,
) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(session)) throw new Fault(401, 'unauthorized');
  const en = data.lang === 'en';
  const pending = (state: State, items: Job[]) =>
    items
      .filter((j) => j.expires > Date.now() && hasGrant(state, j.grant))
      .map((job) => ({
        id: job.id,
        expires: job.expires,
        count: count(job.action),
        summary: summary(job, en),
      }));
  if (action === 'pending')
    return ctx.vault.jobs((state, items) => {
      requireOwner(state, session);
      return { items: pending(state, items) };
    });
  if (!['preview', 'reject', 'approve'].includes(action)) throw new Fault(400, 'bad_request');
  const proof = (job: Job) => ctx.sign(JSON.stringify(['review', session, job]));
  const { item, account, remaining } = await ctx.vault.jobs((state, items) => {
    requireOwner(state, session);
    const account = credentials(state);
    const index = items.findIndex((i) => i.id === data.id);
    const item = items[index];
    if (!item || !account || !hasGrant(state, item.grant) || Date.now() >= item.expires)
      throw new Fault(410, 'expired');
    if (item.action.type === 'batch') checkedBatch(item.action);
    else checkAction(item.action);
    if (
      action === 'approve' &&
      (typeof data.receipt !== 'string' || !equal(data.receipt, proof(item)))
    )
      throw new Fault(403, 'preview_required');
    // Consume before I/O. A timeout or a second browser tab cannot resend the same request.
    if (action !== 'preview') items.splice(index, 1);
    return { item, account, remaining: action === 'preview' ? [] : pending(state, items) };
  });
  if (action === 'reject') return { message: 'rejected', items: remaining };
  if (Date.now() >= item.expires) throw new Fault(410, 'expired');
  const a = item.action;
  if (action === 'preview') {
    let details = summary(item, en);
    if (a.type === 'batch') {
      const rows = await services.inspectBatch(account, a);
      if (rows.length !== a.uids.length || rows.some((row, i) => row.uid !== a.uids[i]))
        throw new Fault(409, 'changed');
      const line = (s: string) => s.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ').slice(0, 256);
      details +=
        '\n\n' +
        rows
          .map((row) => '#' + row.uid + '  ' + line(row.from) + '\n' + line(row.subject))
          .join('\n\n');
    } else if (a.type !== 'send') {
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
    await execute(account, a, services);
    return { message: 'approved', items: remaining };
  } catch {
    throw new Fault(502, 'uncertain');
  }
}
