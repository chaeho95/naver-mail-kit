import { z } from 'zod';
import { pageMail, changeBatch, inspectRemaining, type Batch } from './imap-actions.ts';
import { sendMail } from './smtp.ts';
import { label, type Credentials } from './mail.ts';
import { subjectCategories, isNewsletter } from './organize.ts';
import {
  parseTicket,
  stopSort,
  ticket,
  type Enqueue,
  type SortRun,
  type SortCategory,
  type SortRule,
} from './sort-plan.ts';
import { randomId, type Context, type State } from './vault.ts';

const live = { pageMail, changeBatch, inspectRemaining, sendMail };
type Account = NonNullable<Credentials>;
type Services = typeof live;
const address = z.email().max(254);
export function classify(
  subject: string,
  sender: string | undefined,
  rules: SortRule[],
): SortCategory {
  if (subject === '[민감 정보 보호]') return 'review';
  const choices: Set<SortCategory> = subjectCategories(subject);
  if (isNewsletter(subject)) choices.add('newsletter');
  if (/주문|쇼핑|구매|반품|장바구니|\b(order|shopping|purchase|returns?)\b/iu.test(subject))
    choices.add('shopping');
  if (/정산서|회계|재무|\b(finance|accounting|settlement)\b/iu.test(subject))
    choices.add('finance');
  if (sender && rules.length && address.safeParse(sender).success) {
    const host = sender.slice(sender.lastIndexOf('@') + 1).toLowerCase();
    for (const rule of rules)
      if (rule.sender === sender || rule.domain?.toLowerCase() === host) choices.add(rule.category);
  }
  return choices.size === 1 ? [...choices][0]! : 'review';
}
type Page = Awaited<ReturnType<typeof pageMail>>;
function stage(r: SortRun, page: Page, account: Account) {
  const source = r.sources[r.index]!;
  const { folder, uidValidity } = source;
  let bound = source.before;
  const groups = new Map<string, number[]>();
  if (page.messages.length > Math.min(100, source.total)) throw Error('bounds');
  for (const row of page.messages) {
    if (
      row.uidValidity !== uidValidity ||
      !Number.isSafeInteger(row.uid) ||
      row.uid < 1 ||
      row.uid >= bound
    )
      throw Error('bounds');
    bound = row.uid;
    // A hidden suffix could carry a conflicting category. The short label
    // used for a preview must not turn a truncated title into an unattended move.
    const safe = label(row.subject, account);
    const category =
      Array.from(safe).length >= 120 ? 'review' : classify(safe, row.sender, r.rules);
    const to = category === 'review' ? undefined : r.destinations[category];
    if (!to || to.toLowerCase() === folder.toLowerCase()) {
      r.review++;
      continue;
    }
    if (!groups.has(to)) groups.set(to, []);
    groups.get(to)!.push(row.uid);
  }
  if (
    page.next &&
    (!page.messages.length || page.next.before !== bound || page.next.uidValidity !== uidValidity)
  )
    throw Error('cursor');
  // Persist the cursor together with all unprocessed UIDs. Nothing else from the envelope survives.
  r.groups = [...groups].map(([destination, uids]) => ({
    type: 'batch',
    folder,
    uidValidity,
    uids,
    change: { type: 'move', destination },
  }));
  r.scanned += page.messages.length;
  source.total -= page.messages.length;
  source.before = bound;
  if (!page.next || !source.total) {
    r.unconfirmed += source.total;
    r.index++;
  }
}
function charge(s: State, run: SortRun, used: number, month: string) {
  const stored = s.sortBudget;
  const meter = stored?.month === month ? stored : { month, bytes: 0, ticks: 0, notices: 0 };
  // Leave substantial headroom for the rest of the installation. This is a
  // conservative payload estimate, not visibility into other apps or a bill.
  const changes = 3 + 2 * new Set(Object.values(run.destinations)).size;
  const bytes = (Buffer.byteLength(JSON.stringify(s)) + 6000) * 5 * changes;
  if (used >= 300000 || meter.ticks >= 2000 || meter.bytes + bytes > 4000000000) return false;
  meter.bytes += bytes;
  meter.ticks++;
  s.sortBudget = meter;
  return true;
}
class Stale extends Error {}
class Busy extends Error {}
type Key = { id: string; seq: number };
function current(s: State, k: Key, nonce: string) {
  const r = s.sort;
  if (
    !r ||
    r.id !== k.id ||
    r.state !== 'running' ||
    r.seq !== k.seq ||
    r.lease?.id !== nonce ||
    r.lease.until <= Date.now() ||
    !s.owner.active
  )
    throw new Stale();
  if (r.expires <= Date.now()) throw new Stale();
  return r;
}
async function advance(
  ctx: Context,
  k: Key,
  nonce: string,
  account: Account,
  initial: SortRun,
  services: Services,
) {
  const mutate = (fn: (r: SortRun) => void) =>
    ctx.vault.change((s) => {
      const r = current(s, k, nonce);
      fn(r);
      r.updated = Date.now();
      return r;
    });
  let run = initial;
  if (!run.groups.length && run.index < run.sources.length) {
    const src = run.sources[run.index]!;
    const page = src.total
      ? await services.pageMail(account, src.folder, Math.min(100, src.total), {
          uidValidity: src.uidValidity,
          before: src.before,
        })
      : { messages: [], next: null };
    run = await mutate((r) => stage(r, page, account));
  }
  while (run.groups.length) {
    const group: Batch = run.groups[0]!;
    if (run.writing) {
      // A worker may have died *after* the remote write. Missing source UIDs
      // do not prove delivery to the target. Never replay this group.
      const remaining = await services.inspectRemaining(account, group);
      run = await mutate((r) => {
        r.review += remaining.length;
        r.unconfirmed += group.uids.length - remaining.length;
        r.groups.shift();
        delete r.writing;
      });
      continue;
    }
    let reserved = false;
    let attempted = false;
    try {
      await services.changeBatch(account, group, async () => {
        attempted = true;
        await mutate((r) => {
          if (r.writing) throw new Stale();
          r.writing = true;
        });
        reserved = true;
      });
    } catch {
      if (attempted) throw new Error('unknown');
      // Before a reservation, a separate mail client may have removed some
      // messages. Never substitute other UIDs or relax the original scope.
      const remaining = await services.inspectRemaining(account, group);
      if (remaining.length === group.uids.length) throw new Error('mailbox');
      run = await mutate((r) => {
        if (r.writing) throw new Stale();
        r.unconfirmed += group.uids.length - remaining.length;
        if (remaining.length) r.groups[0]!.uids = remaining;
        else r.groups.shift();
      });
      continue;
    }
    if (!reserved) throw new Busy();
    run = await mutate((r) => {
      if (!r.writing) throw new Stale();
      r.moved += group.uids.length;
      r.groups.shift();
      delete r.writing;
    });
  }
}
async function completeNotice(
  ctx: Context,
  r: SortRun,
  account: Account,
  send: Services['sendMail'],
) {
  let delivery: 'sent' | 'failed' = 'failed';
  try {
    await send(account, {
      to: account.login + '@naver.com',
      subject: '[Naver Agent Kit] 메일 정리 결과 / Sorting report',
      text: [
        '정리 작업이 끝났습니다. / Mail sorting finished.',
        '검토한 메일 / Scanned  ' + r.scanned,
        '이동 확인 / Moved  ' + r.moved,
        '원래 위치에 남김 / Left in place  ' + r.review,
        '확인 필요 / Unconfirmed  ' + r.unconfirmed,
        '이동을 확인할 수 없는 메일은 네이버에서 확인하세요. Check uncertain results in Naver.',
      ].join('\n'),
    });
    delivery = 'sent';
  } catch {
    /* The provider may have accepted the message. No SMTP retries. */
  }
  await ctx.vault
    .change((s) => {
      if (s.sort?.id === r.id && s.sort.alert === 'pending') s.sort.alert = delivery;
    })
    .catch(() => {});
}

// One queue delivery advances at most one 100-message page. Only opaque signed
// tickets leave this server. Ledger updates use encrypted, optimistic CAS.
export async function runTicket(
  ctx: Context,
  value: string,
  enqueue: Enqueue,
  services: Services = live,
) {
  const k = parseTicket(ctx, value);
  if (!k) return;
  try {
    const usage = await ctx.vault.usage?.();
    if (!usage) throw Error('usage');
    const nonce = randomId();
    const claim = await ctx.vault.change((s) => {
      const r = s.sort;
      const account = s.owner.active?.account;
      if (!r || r.id !== k.id || !account || !['running', 'paused', 'pending'].includes(r.state))
        throw new Stale();
      const now = Date.now();
      if (r.expires <= now) {
        stopSort(r, 'expired');
        return;
      }
      if (k.seq === r.seq + 1 && r.arming && now < r.arming) throw new Busy();
      if (r.state !== 'running') {
        throw new Stale();
      }
      if (r.seq !== k.seq) {
        // Redelivery after the checkpoint committed but publishing the next
        // ticket failed. Wake the current page, never execute the old one.
        if (r.seq === k.seq + 1 && !r.lease && r.dispatch)
          return { wake: r.seq, delay: r.dispatch };
        throw new Stale();
      }
      if (r.lease && r.lease.until > now) throw new Busy();
      if (!charge(s, r, usage.commands, usage.month)) {
        r.state = 'paused';
        r.reason = 'budget';
        delete r.lease;
        return;
      }
      delete r.dispatch;
      r.lease = { id: nonce, until: now + 270000 };
      r.updated = now;
      return { account, run: r };
    });
    if (!claim) return;
    if (claim.wake !== undefined) {
      await enqueue(ticket(ctx, k.id, claim.wake), claim.delay);
      return;
    }
    let failed = false;
    try {
      await advance(ctx, k, nonce, claim.account, claim.run, services);
    } catch (error) {
      if (error instanceof Stale) return;
      failed = true;
    }
    const result = await ctx.vault.change((s) => {
      const r = current(s, k, nonce);
      delete r.lease;
      r.updated = Date.now();
      r.failures = failed ? r.failures + 1 : 0;
      if (r.failures >= 5) {
        r.state = 'paused';
        r.reason = 'mailbox';
        return;
      }
      if (!r.groups.length && r.index >= r.sources.length) {
        r.state = 'completed';
        // Reserve at most one notice per completed job before SMTP.
        const budget = s.sortBudget;
        if (!budget || budget.notices >= 30) {
          r.alert = 'limited';
          return;
        }
        budget.notices++;
        r.alert = 'pending';
        return { finished: r };
      }
      r.seq++;
      r.dispatch = failed ? Math.min(300, 60 * 2 ** (r.failures - 1)) : 8;
      return { next: r.seq, delay: r.dispatch };
    });
    if (!result) return;
    if ('finished' in result)
      await completeNotice(ctx, result.finished, claim.account, services.sendMail);
    else await enqueue(ticket(ctx, k.id, result.next), result.delay);
  } catch (error) {
    if (error instanceof Stale) return;
    // Throw only a fixed, non-sensitive error to request queue redelivery.
    return Promise.reject(new Error('sort_retry'));
  }
}
