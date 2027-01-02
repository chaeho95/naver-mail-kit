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

// The owner's screen draws the request from these fields in either language.
function describe(action: Job['action']) {
  if (action.type === 'send') {
    const { type, to, subject, text } = action;
    return { type, to, subject, text };
  }
  const { folder } = action.type === 'batch' ? action : action.ref;
  const change = action.type === 'batch' ? action.change : action;
  return change.type === 'move'
    ? { type: change.type, folder, destination: change.destination }
    : { type: change.type, folder, seen: change.seen };
}

export async function review(
  ctx: Context,
  action: string,
  data: Record<string, unknown>,
  session: string,
  services = live,
) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(session)) throw new Fault(401, 'unauthorized');
  const pending = (state: State, items: Job[]) =>
    items
      .filter((j) => j.expires > Date.now() && hasGrant(state, j.grant))
      .map(({ id, grant, expires, action }) => ({
        id,
        expires,
        count: count(action),
        connection: {
          id: grant,
          client: state.grants.active?.find((item) => item.id === grant)?.client,
        },
        request: describe(action),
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
    const result = { receipt: proof(item), request: describe(a) };
    if (a.type === 'send') return result;
    const line = (s: string) => s.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ').slice(0, 256);
    if (a.type === 'batch') {
      const rows = await services.inspectBatch(account, a);
      if (rows.length !== a.uids.length || rows.some((row, i) => row.uid !== a.uids[i]))
        throw new Fault(409, 'changed');
      const mails = rows.map(({ uid, from, subject }) => ({
        uid,
        from: line(from),
        subject: line(subject),
      }));
      return { ...result, mails };
    }
    const { from, subject, receivedAt } = await services.inspectMail(account, a.ref);
    const mail = { uid: a.ref.uid, from: line(from), subject: line(subject), receivedAt };
    return { ...result, mails: [mail] };
  }
  try {
    await execute(account, a, services);
    return { message: 'approved', items: remaining };
  } catch {
    throw new Fault(502, 'uncertain');
  }
}
