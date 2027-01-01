import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { tokenData } from './storage/schema.ts';
import { type State, credentials } from './storage/store.ts';

const digest = (v: string) => createHash('sha256').update(v).digest();
export function access(state: State, ip: string, owner = 'demo', write = false) {
  const file = owner === 'demo' ? 'demo-token.json' : 'naver-token.json';
  function current() {
    const record = tokenData.safeParse(state.read(file)).data;
    if (
      !record ||
      record.ip !== ip ||
      record.owner !== owner ||
      record.write !== write ||
      record.expires <= Date.now()
    )
      return null;
    if (owner !== 'demo' && credentials(state).id !== owner) return null;
    return record;
  }
  return {
    current,
    rotate() {
      const key = randomBytes(32).toString('base64url');
      state.save(file, {
        ip,
        owner,
        write,
        hash: digest(key).toString('hex'),
        expires: Date.now() + 30 * 86400000,
      });
      return key;
    },
    revoke() {
      state.remove(file);
    },
    accepts(header: unknown) {
      if (typeof header !== 'string' || !/^Bearer [A-Za-z0-9_-]{43}$/i.test(header)) return false;
      try {
        const stored = current();
        return (
          !!stored && timingSafeEqual(digest(header.slice(7)), Buffer.from(stored.hash, 'hex'))
        );
      } catch {
        return false;
      }
    },
  };
}
