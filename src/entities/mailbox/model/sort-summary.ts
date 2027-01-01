import type { SortRun } from './sort.ts';
import type { State } from './vault.ts';

// Keep the worker and the owner's progress indicators on the same monthly limits.
export const sortLimits = Object.freeze({ commands: 300_000, ticks: 2_000, bytes: 4_000_000_000 });
export function monthlySortBudget(state: State, month: string) {
  const stored = state.sortBudget;
  return stored?.month === month ? stored : { month, bytes: 0, ticks: 0, notices: 0 };
}

export const activeSort = (run: SortRun) => ['pending', 'running', 'paused'].includes(run.state);
export const stalledSort = (run: SortRun) =>
  run.state === 'running' &&
  run.updated + 15 * 60000 <= Date.now() &&
  (!run.lease || run.lease.until <= Date.now());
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
  const expired = activeSort(r) && expires <= Date.now();
  const wake = stalledSort(r);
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
