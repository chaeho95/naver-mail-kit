import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import type { Batch } from '../api/imap/batch.ts';
import type { Action } from './action.ts';
import type { Automation } from './automation.ts';
import type { Checkpoint } from './checkpoint.ts';
import type { Grants } from './grants.ts';
import type { Owner } from './owner-record.ts';
import type { SecurityLog } from './security-log.ts';
import type { SortRun } from './sort.ts';

export class Fault extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}
export const randomId = () => randomBytes(32).toString('base64url');
export const digest = (value: string) => createHash('sha256').update(value).digest('base64url');
export const equal = (a: string, b: string) =>
  timingSafeEqual(Buffer.from(digest(a)), Buffer.from(digest(b)));
export type State = {
  sort?: SortRun;
  sortBudget?: { month: string; bytes: number; ticks: number; notices: number };
  owner: Owner;
  grants: Grants;
  security?: SecurityLog;
  automation?: Automation;
  scans?: Record<string, Checkpoint>;
};
export type Job = { id: string; grant: string; action: Action | Batch; expires: number };
export type Vault = {
  usage?(): Promise<{ month: string; commands: number }>;
  read(): Promise<State>;
  change<T>(fn: (state: State) => T): Promise<T>;
  jobs<T>(fn: (state: State, items: Job[]) => T): Promise<T>;
};
export type Context = { origin: string; setup: string; sign(input: string): string; vault: Vault };
export const capacity = 10;
export const utcMonth = () => new Date(Date.now()).toISOString().slice(0, 7);
export const failure = () => new Fault(503, 'storage');
export const fresh = (): State => ({ owner: {}, grants: {} });

// Only the latest counters remain for the owner. Expiry is enforced at read
// time even if no worker runs, and the next successful update removes the
// obsolete plan from the encrypted state.
export function compactSort(s: State) {
  const r = s.sort;
  if (!r) return;
  if (['pending', 'running', 'paused'].includes(r.state)) {
    if (r.expires > Date.now()) return;
    if (r.writing) r.unconfirmed += r.groups[0]?.uids.length ?? 0;
    r.state = 'expired';
    r.reason = 'expired';
  }
  r.sources = [];
  r.rules = [];
  r.destinations = {};
  r.groups = [];
  delete r.writing;
  delete r.arming;
  delete r.lease;
  delete r.dispatch;
}
