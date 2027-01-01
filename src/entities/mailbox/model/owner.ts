import type { Credentials } from '../api/read.ts';
import type { Session } from './owner-record.ts';
import { equal, digest, type State, Fault } from './vault.ts';

export const tokenPattern = /^[\w-]{43}$/;
export function validSession(s: Session | undefined, cookie: string): s is Session {
  return !!s && s.end > Date.now() && tokenPattern.test(cookie) && equal(s.token, digest(cookie));
}

export function requireOwner({ owner }: State, session: string): void {
  if (!owner.active || !validSession(owner.session, session)) throw new Fault(401, 'unauthorized');
}

export function credentials({ owner }: State): Credentials {
  return owner.active?.account ?? null;
}
