import type { Checkpoint } from './checkpoint.ts';
import { stopSort } from './sort.ts';
import type { State } from './vault.ts';

const lifetime = 7 * 86400000;
export function canRead(s: State, grant: string) {
  return s.grants.active?.some(
    (g) => g.id === grant && g.access && g.expires > Date.now() && g.scopes.includes('mail:read'),
  );
}
export function validCheckpoint(s: State, c: Checkpoint) {
  return c.at + lifetime > Date.now() && canRead(s, c.grant);
}
export function savedPages(s: State, grant: string) {
  const scans = Object.values(s.scans ?? {})
    .filter((c) => c.grant === grant && validCheckpoint(s, c))
    .map(({ folder, at, before }) => ({ folder, at, before }));
  return scans.length ? { scans } : {};
}
export function clearGrant(s: State, id: string) {
  if (s.sort?.grant === id && ['pending', 'running', 'paused'].includes(s.sort.state))
    stopSort(s.sort, 'revoked');
  if (s.automation) delete s.automation.policies[id];
  for (const [key, c] of Object.entries(s.scans ?? {})) if (c.grant === id) delete s.scans![key];
}
