import {
  type State,
  Fault,
  type Context,
  type SortInput,
  snapshotMail,
  sortInputSchema,
  activeSort,
  randomId,
  equal,
  type Enqueue,
  requireOwner,
  stalledSort,
  stopSort,
} from '../../entities/mailbox/index.ts';

const sortLifetime = 7 * 86400000;
function grant(s: State, id: string) {
  const g = s.grants.active?.find(
    (g) =>
      g.id === id &&
      g.expires > Date.now() &&
      g.access &&
      g.scopes.includes('mail:prepare') &&
      g.scopes.includes('mail:read'),
  );
  if (!g || !s.owner.active) throw new Fault(403, 'unauthorized');
  return g;
}
export async function prepareSort(
  ctx: Context,
  grantId: string,
  input: SortInput,
  snapshot = snapshotMail,
) {
  const args = sortInputSchema.parse(input);
  const before = await ctx.vault.read();
  grant(before, grantId);
  const busy = (s: State) => s.sort && activeSort(s.sort) && s.sort.expires > Date.now();
  if (busy(before))
    return {
      status: 'sort_in_progress',
      instructions: 'Check the existing plan on your own site. Do not submit another.',
    };
  const sources = await snapshot(before.owner.active!.account, args.folders, [
    ...new Set(Object.values(args.destinations).filter((v): v is string => !!v)),
  ]);
  const total = sources.reduce((n, b) => n + b.total, 0);
  if (!total) return { status: 'empty' };
  if (total > 100000 || sources.length > 100 || Buffer.byteLength(JSON.stringify(sources)) > 49152)
    return { status: 'sort_too_large', instructions: 'Choose fewer folders. Nothing has changed.' };
  const id = randomId();
  return ctx.vault.change((s) => {
    const g = grant(s, grantId);
    if (busy(s)) throw new Fault(409, 'conflict');
    const now = Date.now();
    const expires = Math.min(g.expires, now + 900000);
    s.sort = {
      id,
      grant: grantId,
      client: g.client,
      clientHash: g.clientHash,
      state: 'pending',
      sources,
      destinations: args.destinations,
      rules: args.rules ?? [],
      total,
      scanned: 0,
      moved: 0,
      review: 0,
      unconfirmed: 0,
      index: 0,
      seq: 0,
      groups: [],
      failures: 0,
      updated: now,
      expires,
    };
    return {
      status: 'sort_pending_owner_approval',
      id,
      total,
      folderCount: sources.length,
      expires,
      instructions:
        '본인 서버의 전체 메일 정리에서 15분 안에 대상과 규칙을 확인하고 일괄 승인하세요. Nothing has run. Review the whole plan on your own site within 15 minutes. Only the owner can start it. After approval the chat can close.',
    };
  });
}
export function ticket(ctx: Context, id: string, seq: number) {
  return id + '.' + seq + '.' + ctx.sign(JSON.stringify(['nmail-sort-v1', ctx.origin, id, seq]));
}
export function parseTicket(ctx: Context, value: string) {
  const m = /^([a-zA-Z0-9_-]{43})\.(0|[1-9]\d{0,7})\.([a-zA-Z0-9_-]{43})$/.exec(value);
  if (!m || !equal(value, ticket(ctx, m[1]!, Number(m[2])))) return;
  return { id: m[1]!, seq: Number(m[2]) };
}
export async function manageSort(
  ctx: Context,
  action: string,
  data: Record<string, unknown>,
  session: string,
  enqueue?: Enqueue,
) {
  function check(s: State) {
    requireOwner(s, session);
    const r = s.sort;
    if (!r || r.id !== data.id || !activeSort(r) || r.expires <= Date.now())
      throw new Fault(410, 'expired');
    if (action === 'sortCancel') return r;
    if (!s.owner.session || s.owner.session.end <= Date.now() + 600000)
      throw new Fault(403, 'recent_login');
    if (action === 'sortApprove' && r.state === 'pending') grant(s, r.grant);
    else if (action !== 'sortResume' || (r.state !== 'paused' && !stalledSort(r)))
      throw new Fault(409, 'conflict');
    return r;
  }
  if (action === 'sortCancel') {
    await ctx.vault.change((s) => stopSort(check(s)));
    return { message: 'updated' };
  }
  if (!enqueue) throw new Fault(503, 'unavailable');
  const run = await ctx.vault.change((s) => {
    const r = check(s);
    r.arming = Date.now() + 120000;
    return r;
  });
  const seq = run.seq + 1;
  // Enqueue first: a timeout cannot leave a confirmed job with no durable wake-up.
  // A message alone cannot authorize work. The owner CAS must also have committed.
  await enqueue(ticket(ctx, run.id, seq), 4);
  await ctx.vault.change((s) => {
    const r = check(s);
    if (r.seq !== run.seq) throw new Fault(409, 'conflict');
    if (r.state === 'pending') r.expires = Date.now() + sortLifetime;
    r.state = 'running';
    r.updated = Date.now();
    r.seq = seq;
    delete r.arming;
    delete r.dispatch;
    r.failures = 0;
    delete r.lease;
    delete r.reason;
  });
  return { message: 'updated' };
}
