import { prepareScope } from './grants.ts';
import type { State } from './vault.ts';

export function hasGrant(state: State, id: string) {
  return !!state.grants.active?.some(
    (g) => g.id === id && g.access && g.expires > Date.now() && g.scopes.includes(prepareScope),
  );
}
