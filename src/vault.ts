import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import type { SecurityLog } from './notices.ts';
import type { Owner } from './owner.ts';
import type { Grants } from './grants.ts';
import type { Action } from './approval.ts';
import type { Automation } from './automation.ts';
import type { Checkpoint } from './organize.ts';
import type { SortRun } from './sort-plan.ts';
import type { Batch } from './imap-actions.ts';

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
const capacity = 10;
const utcMonth = () => new Date(Date.now()).toISOString().slice(0, 7);
const failure = () => new Fault(503, 'storage');
const fresh = (): State => ({ owner: {}, grants: {} });

// Only the latest counters remain for the owner. Expiry is enforced at read
// time even if no worker runs, and the next successful update removes the
// obsolete plan from the encrypted state.
function compactSort(s: State) {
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

// Upstash bills EVAL plus every executed redis.call. The final key lives in
// the same hash slot and holds only a per-origin UTC month total. Include the
// INCRBY itself, plus two commands to attach and account for the initial TTL.
// The meter is informational, never a substitute for an authorization check.
const meter = `
local function account(cost)
  local key=KEYS[#KEYS]
  local total=redis.call('INCRBY',key,cost)
  if total==cost then
    redis.call('EXPIRE',key,3974400)
    total=redis.call('INCRBY',key,2)
  end
  return total
end`;

// MGET returns false for both absent keys and keys of a different type. A
// corrupt primary must not look like an unclaimed installation. Empty strings
// are also invalid because every stored payload includes an AEAD tag.
const readRows = `${meter}
local function rows(first)
  local last=#KEYS-1
  local count=last-first+1
  if count~=2 and count~=11 then return nil,0 end
  local data=redis.call('MGET',unpack(KEYS,first,last))
  if #data~=count then return nil,0 end
  local extra=0
  if not data[1] then
    extra=1
    if redis.call('EXISTS',KEYS[first])~=0 then return nil,extra end
  end
  for i=1,count do
    if data[i]=='' then return nil,extra end
    data[i]=data[i] or ''
  end
  return data,extra
end`;

// The 60-second quota is shared by all instances, independent of month changes.
// The write also makes every read hit the primary. Count rejected requests too.
const snapshot = `${readRows}
local n=redis.call('INCR',KEYS[1])
local cost=3
if n==1 then redis.call('EXPIRE',KEYS[1],60) cost=cost+1 end
if n>tonumber(ARGV[1]) then account(cost) return 0 end
local data,extra=rows(2)
account(cost+1+extra)
if not data then return -1 end
return data`;
const swap = `${readRows}
local last=#KEYS-1
local data,extra=rows(1)
local cost=3+extra
if not data then account(cost) return -1 end
for j=1,last do
  if data[j]~=ARGV[j] then account(cost) return 0 end
end
local i=tonumber(ARGV[last+1])
local value=ARGV[last+2]
local expiry=ARGV[last+3]
local pending=ARGV[last+4]
if i==1 and (pending~='' or ARGV[2]~='') then cost=cost+1 end
account(cost+1)
if i==1 then
  redis.call('SET',KEYS[1],value)
  if pending~='' then redis.call('SET',KEYS[2],pending,'PXAT',expiry)
  elseif ARGV[2]~='' then redis.call('DEL',KEYS[2]) end
elseif value=='' then redis.call('DEL',KEYS[i])
else redis.call('SET',KEYS[i],value,'PXAT',expiry) end
return 1`;
const report = `${meter}
return account(2)`;

type Execute = (command: (string | number)[]) => Promise<unknown>;
function rest(url: string, token: string): Execute {
  return async (command) => {
    try {
      const r = await fetch(url, {
        method: 'POST',
        redirect: 'error',
        cache: 'no-store',
        headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
        body: JSON.stringify(command),
        signal: AbortSignal.timeout(5000),
      });
      if (!r.ok) throw failure();
      const data = await r.json();
      if (data.error || !('result' in data)) throw failure();
      return data.result;
    } catch {
      throw failure();
    }
  };
}

export function redisVault(origin: string, key: Buffer, execute: Execute): Vault {
  // A different key must fail decryption, never silently start a new installation.
  const prefix = 'nmail:{' + digest(origin) + '}:';
  const stateKey = prefix + 'v1';
  const pendingKey = prefix + 'enrollment';
  const usageKey = (month = utcMonth()) => prefix + 'usage:' + month;
  const authKeys = [stateKey, pendingKey];
  const slots = Array.from({ length: capacity }, (_, i) => prefix + 'job:' + i);
  function seal(name: string, value: unknown) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(Buffer.from(name));
    const bytes = Buffer.from(JSON.stringify(value));
    if (bytes.length > 256 * 1024) throw failure();
    return Buffer.concat([iv, cipher.update(bytes), cipher.final(), cipher.getAuthTag()]).toString(
      'base64url',
    );
  }
  function open<T>(name: string, value: string): T {
    try {
      if (value.length > 360000) throw failure();
      const bytes = Buffer.from(value, 'base64url');
      if (bytes.length < 30 || bytes.toString('base64url') !== value) throw failure();
      const cipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
      cipher.setAAD(Buffer.from(name));
      cipher.setAuthTag(bytes.subarray(-16));
      return JSON.parse(
        Buffer.concat([cipher.update(bytes.subarray(12, -16)), cipher.final()]).toString(),
      );
    } catch {
      throw failure();
    }
  }
  async function get(keys: string[]) {
    const r = await execute([
      'EVAL',
      snapshot,
      keys.length + 2,
      prefix + 'budget',
      ...keys,
      usageKey(),
      180,
    ]);
    if (r === 0) throw new Fault(429, 'rate_limit');
    if (!Array.isArray(r) || r.length !== keys.length || r.some((v) => typeof v !== 'string'))
      throw failure();
    const state: State & { pendingHash?: string } = r[0] ? open(stateKey, r[0]) : fresh();
    if (!state?.owner || !state.grants || state.owner.pending) throw failure();
    if (keys[1] === pendingKey && r[1]) {
      // A stale or substituted enrollment must not be paired with another state version.
      if (state.pendingHash !== digest(r[1])) throw failure();
      const pending = open<NonNullable<Owner['pending']>>(pendingKey, r[1]);
      if (pending.end > Date.now()) state.owner.pending = pending;
    }
    delete state.pendingHash;
    compactSort(state);
    return { state, raw: r as string[] };
  }
  async function transact<T>(fn: (s: State, j: Job[]) => T, review: boolean) {
    const keys = review ? [stateKey, ...slots] : authKeys;
    for (let attempt = 0; attempt < 5; attempt++) {
      const { state, raw } = await get(keys);
      let index = 0;
      let value: string;
      let enrollment = '';
      let expires = 0;
      let result: T;
      if (review) {
        // One fixed TTL slot per draft. A later request cannot extend an older deadline.
        const now = Date.now();
        const before = slots.map((key, i) =>
          raw[i + 1] ? open<Job>(key, raw[i + 1]!) : undefined,
        );
        const items = before.filter((j): j is Job => !!j && j.expires > now);
        const original = [...items];
        result = fn(state, items);
        const removed = original.find((j) => !items.includes(j));
        const added = items.find((j) => !original.includes(j));
        if (added) {
          index = removed
            ? before.indexOf(removed) + 1
            : before.findIndex((j) => !j || j.expires <= now) + 1;
          if (!index) throw new Fault(429, 'full');
          value = seal(keys[index]!, added);
          expires = added.expires;
          if (!Number.isSafeInteger(expires) || expires > now + 900000) throw failure();
          if (expires <= now) throw new Fault(410, 'expired');
        } else if (removed) {
          index = before.indexOf(removed) + 1;
          value = '';
        } else return result;
      } else {
        result = fn(state, []);
        compactSort(state);
        // Keep quota timestamps on the primary. Only the expiring key may contain
        // credentials for an incomplete setup. Resends never renew its deadline.
        const { pending, ...owner } = state.owner;
        if (pending) {
          expires = pending.end;
          if (!Number.isSafeInteger(expires) || expires > Date.now() + 900000) throw failure();
          if (expires <= Date.now()) throw new Fault(401, 'expired');
          enrollment = seal(pendingKey, pending);
        }
        value = seal(stateKey, {
          ...state,
          owner,
          ...(enrollment ? { pendingHash: digest(enrollment) } : {}),
        });
      }
      const changed = await execute([
        'EVAL',
        swap,
        keys.length + 1,
        ...keys,
        usageKey(),
        ...raw,
        index + 1,
        value,
        expires,
        enrollment,
      ]);
      if (changed === 1) return result;
      if (changed !== 0) throw failure();
    }
    throw new Fault(409, 'conflict');
  }
  return {
    async usage() {
      const month = utcMonth();
      const commands = await execute(['EVAL', report, 1, usageKey(month)]);
      if (typeof commands !== 'number' || !Number.isSafeInteger(commands) || commands < 2)
        throw failure();
      return { month, commands };
    },
    read: async () => (await get(authKeys)).state,
    change: (fn) => transact(fn, false),
    jobs: (fn) => transact(fn, true),
  };
}

export function builtIn(env: NodeJS.ProcessEnv) {
  return (
    env.NMAIL_AUTH === 'builtin' ||
    env.NMAIL_VAULT_KEY !== undefined ||
    env.NMAIL_SETUP_CODE !== undefined
  );
}
export function configuration(env: NodeJS.ProcessEnv): Context | undefined {
  const host = env.NMAIL_HOST ?? env.VERCEL_PROJECT_PRODUCTION_URL;
  const master = env.NMAIL_VAULT_KEY,
    setup = env.NMAIL_SETUP_CODE ?? '';
  const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN;
  if (
    env.VERCEL_ENV !== 'production' ||
    (env.KV_REST_API_URL === undefined) !== (env.KV_REST_API_TOKEN === undefined) ||
    (env.UPSTASH_REDIS_REST_URL === undefined) !== (env.UPSTASH_REDIS_REST_TOKEN === undefined) ||
    (env.UPSTASH_REDIS_REST_URL !== undefined &&
      (env.UPSTASH_REDIS_REST_URL !== url || env.UPSTASH_REDIS_REST_TOKEN !== token)) ||
    env.NODE_TLS_REJECT_UNAUTHORIZED === '0' ||
    (env.NMAIL_AUTH !== undefined && env.NMAIL_AUTH !== 'builtin') ||
    [
      'NMAIL_KEY_SHA256',
      'NMAIL_REVIEW_SECRET',
      'NMAIL_OAUTH_ISSUER',
      'NMAIL_OAUTH_SUBJECT',
      'NMAIL_OAUTH_CLIENT_ID',
      'NMAIL_LOGIN',
      'NMAIL_APP_PASSWORD',
      'NMAIL_MODE',
      'NMAIL_EXPIRES',
    ].some((k) => env[k] !== undefined) ||
    !host ||
    !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.vercel\.app$/.test(host) ||
    !url ||
    !/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.upstash\.io\/?$/.test(url) ||
    !token ||
    !/^[!-~]{16,4096}$/.test(token) ||
    !master ||
    !/^[a-f0-9]{64}$/.test(master) ||
    new Set(master).size < 8 ||
    (setup && (!/^[a-f0-9]{64}$/.test(setup) || new Set(setup).size < 8 || equal(master, setup)))
  )
    return;
  const origin = 'https://' + host;
  const derive = (purpose: string) =>
    createHmac('sha256', Buffer.from(master, 'hex'))
      .update(JSON.stringify(['nmail-v1', origin, purpose]))
      .digest();
  const signing = derive('sign');
  return {
    origin,
    setup,
    sign: (input) => createHmac('sha256', signing).update(input).digest('base64url'),
    vault: redisVault(origin, derive('store'), rest(url, token)),
  };
}
