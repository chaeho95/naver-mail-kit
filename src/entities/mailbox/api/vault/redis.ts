import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';
import type { Owner } from '../../model/owner-record.ts';
import {
  failure,
  type Vault,
  digest,
  utcMonth,
  capacity,
  Fault,
  type State,
  fresh,
  compactSort,
  type Job,
} from '../../model/vault.ts';
import { snapshot, swap, report } from './commands.ts';

type Execute = (command: (string | number)[]) => Promise<unknown>;
export function rest(url: string, token: string): Execute {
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
