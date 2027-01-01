import { z } from 'zod';
import { policyFields } from './policy-fields.ts';
import { digest, Fault, type State, type Job } from './vault.ts';

const rules = policyFields;
const inputs = z.strictObject({
  moves: rules.shape.moves.max(10),
  read: rules.shape.read.max(10),
  send: rules.shape.recipients.max(10),
  max: z.int().min(1).max(10000),
  hours: z.int().min(1).max(24),
});
type Policy = Omit<z.infer<typeof inputs>, 'hours'> & { expires: number; remaining: number };
type Claim = { hash: string; at: number; send: boolean };
export type Automation = { policies: Record<string, Policy>; claims: Claim[] };
const hour = 3600000;
const count = (a: Job['action']) => (a.type === 'batch' ? a.uids.length : 1);
export { count };

function clean(state: State, now: number) {
  const saved = (state.automation ??= { policies: {}, claims: [] });
  for (const [id, p] of Object.entries(saved.policies)) {
    if (p.expires <= now || !state.grants.active?.some((g) => g.id === id && g.expires > now))
      delete saved.policies[id];
  }
  saved.claims = saved.claims.filter((c) => c.at > now - (c.send ? 24 * hour : 900000));
  return saved;
}
export function policyFor(state: State, id: string) {
  const p = state.automation?.policies[id];
  return p && p.expires > Date.now() ? { policy: p } : {};
}
// Only called by the same-origin, owner-session endpoint, inside a CAS.
export function setAutomation(state: State, id: unknown, input: unknown) {
  const now = Date.now();
  const grant = state.grants.active?.find(
    (g) => g.id === id && g.access && g.expires > now && g.scopes.includes('mail:prepare'),
  );
  if (!grant) throw new Fault(403, 'unauthorized');
  const store = clean(state, now);
  if (input === null) {
    delete store.policies[grant.id];
    return;
  }
  if (!state.owner.session || state.owner.session.end <= now + 10 * 60000)
    throw new Fault(403, 'recent_login');
  const result = inputs.safeParse(input);
  if (!result.success || Buffer.byteLength(JSON.stringify(result.data)) > 4096)
    throw new Fault(400, 'invalid_policy');
  const { moves, read, send, max, hours } = result.data;
  if (!moves.length && !read.length && !send.length) throw new Fault(400, 'invalid_policy');
  store.policies[grant.id] = {
    moves,
    read,
    send,
    max,
    remaining: max,
    expires: Math.min(grant.expires, now + hours * hour),
  };
}

function matches(p: Policy, a: Job['action']) {
  if (a.type === 'send') return p.send.includes(a.to);
  const from = a.type === 'batch' ? a.folder : a.ref.folder;
  const change = a.type === 'batch' ? a.change : a;
  return change.type === 'move'
    ? p.moves.some((rule) => rule.from === from && rule.to === change.destination)
    : p.read.includes(from);
}
// Keep a bounded, non-reversible fingerprint rather than a copy of a message.
// Canonicalize singles and batches so reordering a request cannot replay it.
function fingerprint(a: Job['action']) {
  if (a.type === 'send')
    return digest(
      JSON.stringify(['send', a.to.toLowerCase(), a.subject, a.text.replaceAll('\r\n', '\n')]),
    );
  const ref = a.type === 'batch' ? a : a.ref;
  const uids = a.type === 'batch' ? [...a.uids].sort((a, b) => a - b) : [a.ref.uid];
  const op = a.type === 'batch' ? a.change : a;
  return digest(
    JSON.stringify([
      ref.folder,
      ref.uidValidity,
      uids,
      op.type,
      op.type === 'move' ? op.destination : op.seen,
    ]),
  );
}
export function identical(a: Job['action'], b: Job['action']) {
  return fingerprint(a) === fingerprint(b);
}
export function reserveAutomation(state: State, id: string, a: Job['action']) {
  const now = Date.now();
  const store = clean(state, now);
  const p = store.policies[id];
  if (!p || p.remaining < count(a) || !matches(p, a)) return 'not_allowed';
  const hash = fingerprint(a);
  if (store.claims.some((c) => c.hash === hash)) return 'duplicate_blocked';
  const send = a.type === 'send';
  if (store.claims.length >= 500 || (send && store.claims.filter((c) => c.send).length >= 10))
    return 'limit_reached';
  store.claims.push({ hash, at: now, send });
  p.remaining -= count(a);
  return 'reserved';
}
