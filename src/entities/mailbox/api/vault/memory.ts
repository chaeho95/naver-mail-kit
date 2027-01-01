import {
  type Vault,
  fresh,
  type Job,
  utcMonth,
  compactSort,
  capacity,
  Fault,
} from '../../model/vault.ts';

// Side effects such as SMTP happen only after successful compare-and-swap.
// The in-memory implementation is injected by tests, never used as a fallback.
export function memoryVault(): Vault {
  let state = fresh(),
    jobs: Job[] = [];
  // Mirror the successful Redis path so tests can run without a provider.
  let month = '',
    commands = 0,
    nextWindow = 0,
    stored = false;
  function count(n: number) {
    if (utcMonth() !== month) {
      month = utcMonth();
      commands = 2; // Establish the TTL on the first monthly increment.
    }
    commands += n;
  }
  function snapshotState() {
    count(4);
    if (nextWindow <= Date.now()) {
      count(1);
      nextWindow = Date.now() + 60000;
    }
    if (!stored) count(1);

    if (state.owner.pending && state.owner.pending.end <= Date.now()) delete state.owner.pending;
    compactSort(state);
    return structuredClone(state);
  }
  return {
    async usage() {
      count(2);
      return { month, commands };
    },
    async read() {
      return snapshotState();
    },
    async change(fn) {
      const next = snapshotState();
      const result = fn(next);
      count((next.owner.pending || state.owner.pending ? 5 : 4) + (stored ? 0 : 1));
      stored = true;
      compactSort(next);
      state = structuredClone(next);
      return result;
    },
    async jobs(fn) {
      jobs = jobs.filter((job) => job.expires > Date.now());
      const next = structuredClone(jobs);
      const result = fn(snapshotState(), next);
      if (next.length > capacity) throw new Fault(429, 'full');
      if (next.length !== jobs.length || next.some((job, i) => job.id !== jobs[i]?.id))
        count(stored ? 4 : 5);
      jobs = structuredClone(next);
      return result;
    },
  };
}
