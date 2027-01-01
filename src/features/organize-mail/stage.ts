import type { pageMail } from '../../entities/mailbox/index.ts';
import { type Credentials, type SortRun, label } from '../../entities/mailbox/index.ts';
import { classify } from './classify.ts';

export type Account = NonNullable<Credentials>;
type Page = Awaited<ReturnType<typeof pageMail>>;
export function stage(r: SortRun, page: Page, account: Account) {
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
