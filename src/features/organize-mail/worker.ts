import {
  pageMail,
  changeBatch,
  inspectRemaining,
  sendMail,
  type State,
  type SortRun,
  type Context,
  type Batch,
  type Enqueue,
  randomId,
  stopSort,
  monthlySortBudget,
  sortLimits,
  utcMonth,
} from '../../entities/mailbox/index.ts';
import { renderEmail } from '../../shared/ui/email.ts';
import { parseTicket, ticket } from './plan.ts';
import { type Account, stage } from './stage.ts';

const live = { pageMail, changeBatch, inspectRemaining, sendMail };
type Services = typeof live;
function charge(s: State, run: SortRun, used: number, month: string) {
  const meter = monthlySortBudget(s, month);
  // Leave substantial headroom for the rest of the installation. This is a
  // conservative payload estimate, not visibility into other apps or a bill.
  const changes = 3 + 2 * new Set(Object.values(run.destinations)).size;
  const bytes = (Buffer.byteLength(JSON.stringify(s)) + 6000) * 5 * changes;
  if (
    used >= sortLimits.commands ||
    meter.ticks >= sortLimits.ticks ||
    meter.bytes + bytes > sortLimits.bytes
  )
    return false;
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
function report({ scanned, moved, review, unconfirmed }: SortRun) {
  const count = (value: number) => value.toLocaleString('ko-KR');
  return renderEmail({
    label: '정리 결과',
    title: '메일 정리가 끝났습니다',
    lines: [
      '승인한 계획에 따라 메일 ' + count(scanned) + '통을 확인했습니다.',
      ...(review ? ["'직접 확인' 메일은 원래 폴더에 그대로 있습니다."] : []),
    ],
    counts: [
      ['이동 완료', moved],
      ['직접 확인', review],
      ['결과 미확인', unconfirmed],
    ],
    ...(unconfirmed && {
      care: {
        title: '옮겨졌는지 확인하지 못한 메일이 있습니다',
        lines: [
          '중복을 막으려고 다시 옮기지 않았습니다. 네이버에서 원래 폴더와 이동할 폴더를 확인하세요.',
        ],
      },
    }),
    english: {
      title: 'Mail sorting finished',
      lines: [
        count(scanned) +
          ' messages checked, ' +
          count(moved) +
          ' moved, ' +
          count(review) +
          ' left in place for your review, ' +
          count(unconfirmed) +
          ' unconfirmed.',
        ...(unconfirmed
          ? ['Unconfirmed moves are not retried. Check both folders in Naver Mail.']
          : []),
      ],
    },
  });
}
async function completeNotice(
  ctx: Context,
  r: SortRun,
  account: Account,
  send: Services['sendMail'],
) {
  let delivery: 'sent' | 'failed' = 'failed';
  try {
    const { text, html } = report(r);
    await send(
      account,
      {
        to: account.login + '@naver.com',
        subject: '[Naver Mail Kit] 메일 정리 결과 / Sorting report',
        text,
      },
      html,
    );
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
      // If UTC rolled over after reading the counters, retry with the new month
      // before reserving work. Never overwrite the new budget with an old one.
      if (usage.month !== utcMonth()) throw new Busy();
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
        const budget = monthlySortBudget(s, utcMonth());
        if (!s.sortBudget || budget.notices >= 30) {
          r.alert = 'limited';
          return;
        }
        budget.notices++;
        s.sortBudget = budget;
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
