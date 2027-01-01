import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import type { z } from 'zod';
import { policyFields, type Action, schema, claimFields } from '../../entities/mailbox/index.ts';
import { Usage } from '../../shared/lib/usage.ts';
import { withFileLock } from './storage/files.ts';
import { type State, credentials } from './storage/store.ts';

export type Policy = z.infer<typeof policyFields>;
const name = (owner: string, kind: 'policy' | 'claims') =>
  (owner === 'demo' ? 'demo-' : 'naver-') + kind + '.json';
function verifyOwner(state: State, owner: string) {
  if (owner !== 'demo' && credentials(state).id !== owner)
    throw new Usage('계정 연결이 변경되었습니다.');
}
export function readPolicy(state: State, owner: string): Policy | undefined {
  verifyOwner(state, owner);
  const saved = state.read(name(owner, 'policy'));
  if (saved === undefined) return;
  const policy = policyFields.parse(saved);
  if (policy.owner !== owner) throw new Usage('승인 설정의 계정이 다릅니다.');
  return policy;
}
// 최종 확인 중 다른 창에서 규칙을 변경했을 수 있으므로 저장 잠금 안에서 재검사한다.
function checkCurrent(state: State, owner: string, expected?: Policy | null) {
  if (expected === undefined) return verifyOwner(state, owner);
  if (!isDeepStrictEqual(readPolicy(state, owner) ?? null, expected))
    throw new Usage(
      '다른 창에서 설정을 변경했습니다. Naver Mail MCP 첫 화면에서 ‘AI 자동 승인 범위 설정’을 다시 확인하세요.',
    );
}
export function setPolicy(state: State, policy: Policy, expected?: Policy | null) {
  const checked = policyFields.parse(policy);
  withFileLock(state.path('policy.lock'), () => {
    checkCurrent(state, checked.owner, expected);
    state.save(name(checked.owner, 'policy'), checked);
  });
}
export function clearPolicy(state: State, owner: string, expected?: Policy | null) {
  withFileLock(state.path('policy.lock'), () => {
    checkCurrent(state, owner, expected);
    state.remove(name(owner, 'policy'));
  });
}
function matches(p: Policy, a: Action) {
  if (a.type === 'send') return p.recipients.includes(a.to);
  if (a.type === 'read') return p.read.includes(a.ref.folder);
  return p.moves.some((rule) => rule.from === a.ref.folder && rule.to === a.destination);
}

// Reserve a matching request before any remote I/O, including SMTP. A failed
// connection can leave delivery uncertain. Do not replay an identical request.
export function reserve(state: State, owner: string, input: Action) {
  const action = schema.parse(input);
  return withFileLock(state.path('policy.lock'), () => {
    const p = readPolicy(state, owner);
    if (!p || !matches(p, action)) return 'manual' as const;
    const file = name(owner, 'claims');
    const claims = claimFields.parse(state.read(file) ?? { owner, entries: [] });
    if (claims.owner !== owner) throw new Usage('승인 기록의 계정이 다릅니다.');
    const now = Date.now();
    if (claims.entries.some((e) => e.created > now)) throw new Usage('컴퓨터 시각을 확인하세요.');
    const entries = claims.entries.filter((e) => now - e.created < 900000);
    const hash = createHash('sha256').update(JSON.stringify(action)).digest('hex');
    if (entries.some((e) => e.hash === hash)) return 'duplicate' as const;
    if (entries.length >= 500) return 'manual' as const;
    state.save(file, { owner, entries: [...entries, { hash, created: now }] });
    return 'allowed' as const;
  });
}
