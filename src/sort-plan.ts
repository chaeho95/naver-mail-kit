import { z } from 'zod';
import { snapshotMail, type Batch } from './imap-actions.ts';
import { requireOwner } from './owner.ts';
import { equal, Fault, randomId, type State, type Context } from './vault.ts';

const folder = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*?\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]+$/u)
  .refine((v) => v.trim() === v);
const categories = ['work', 'delivery', 'promotion', 'newsletter', 'shopping', 'finance'] as const;
export type SortCategory = (typeof categories)[number] | 'review';
const matches = z
  .strictObject({
    category: z.enum([...categories, 'review']),
    sender: z.email().max(254).optional(),
    domain: z
      .string()
      .max(253)
      .regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i)
      .optional(),
  })
  .refine((r) => Boolean(r.sender) !== Boolean(r.domain));
export const sortFields = {
  folders: z
    .array(folder)
    .min(1)
    .max(100)
    .optional()
    .describe(
      'Exact existing source folders. Omit for the inbox and all eligible ordinary folders at request time.',
    ),
  destinations: z
    .strictObject({
      work: folder.optional(),
      delivery: folder.optional(),
      promotion: folder.optional(),
      newsletter: folder.optional(),
      shopping: folder.optional(),
      finance: folder.optional(),
    })
    .refine((x) => Object.values(x).some(Boolean))
    .describe(
      'Only categories to move, mapped to exact existing mailbox names. Leave others for review.',
    ),
  rules: z
    .array(matches)
    .max(30)
    .optional()
    .describe('Exact sender or domain hints. Conflicts and sensitive subjects stay in place.'),
};
const inputSchema = z.strictObject(sortFields);
type Input = z.infer<typeof inputSchema>;
export type SortRule = z.infer<typeof matches>;
export type Enqueue = (ticket: string, delaySeconds: number) => Promise<void>;
export type SortRun = {
  id: string;
  grant: string;
  client: string;
  clientHash: string;
  state: 'pending' | 'running' | 'paused' | 'completed' | 'cancelled' | 'expired';
  reason?: 'expired' | 'revoked' | 'interrupted' | 'budget' | 'queue' | 'mailbox' | 'limit';
  expires: number;
  updated: number;
  seq: number;
  arming?: number;
  dispatch?: number;
  sources: Awaited<ReturnType<typeof snapshotMail>>;
  destinations: Input['destinations'];
  rules: SortRule[];
  total: number;
  scanned: number;
  moved: number;
  review: number;
  unconfirmed: number;
  index: number;
  failures: number;
  groups: Batch[];
  writing?: boolean;
  lease?: { id: string; until: number };
  alert?: 'pending' | 'sent' | 'failed' | 'limited';
};
const active = (run: SortRun) => ['pending', 'running', 'paused'].includes(run.state);
const stalled = (run: SortRun) =>
  run.state === 'running' &&
  run.updated + 15 * 60000 <= Date.now() &&
  (!run.lease || run.lease.until <= Date.now());
const lifetime = 7 * 86400000;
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
export function sortSummary(state: State) {
  const r = state.sort;
  if (!r) return {};
  const {
    id,
    client,
    expires,
    total,
    scanned,
    moved,
    review,
    unconfirmed,
    destinations,
    rules,
    alert,
  } = r;
  const expired = active(r) && expires <= Date.now();
  const wake = stalled(r);
  return {
    sort: {
      id,
      client,
      expires,
      total,
      scanned,
      moved,
      review,
      unconfirmed,
      destinations,
      rules,
      alert: alert === 'pending' && r.updated + 120000 < Date.now() ? 'failed' : alert,
      folders: r.sources.map((f) => f.folder),
      state: expired ? 'expired' : wake ? 'paused' : r.state,
      reason: expired ? 'expired' : wake ? 'queue' : r.reason,
    },
  };
}
export async function prepareSort(
  ctx: Context,
  grantId: string,
  input: Input,
  snapshot = snapshotMail,
) {
  const args = inputSchema.parse(input);
  const before = await ctx.vault.read();
  grant(before, grantId);
  const busy = (s: State) => s.sort && active(s.sort) && s.sort.expires > Date.now();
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
export function stopSort(r: SortRun, reason?: 'revoked' | 'expired') {
  r.state = reason === 'expired' ? 'expired' : 'cancelled';
  if (reason) r.reason = reason;
  else delete r.reason;
  if (r.writing) r.unconfirmed += r.groups[0]?.uids.length ?? 0;
  r.groups = [];
  delete r.lease;
  delete r.writing;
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
    if (!r || r.id !== data.id || !active(r) || r.expires <= Date.now())
      throw new Fault(410, 'expired');
    if (action === 'sortCancel') return r;
    if (!s.owner.session || s.owner.session.end <= Date.now() + 600000)
      throw new Fault(403, 'recent_login');
    if (action === 'sortApprove' && r.state === 'pending') grant(s, r.grant);
    else if (action !== 'sortResume' || (r.state !== 'paused' && !stalled(r)))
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
    if (r.state === 'pending') r.expires = Date.now() + lifetime;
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
