import {
  type Context,
  type Owner,
  validSession,
  equal,
  digest,
  Fault,
} from '../../../entities/mailbox/index.ts';

export const minute = 60_000;
export const prompt = 2 * minute;
export const lifetime = 15 * minute;
function draftFor(ctx: Context, owner: Owner, session: string) {
  const draft = owner.pending;
  if (!validSession(draft, session)) return;
  // 설치 도중 설정 코드를 변경하거나 제거하면 이전 브라우저의 등록도 막는다.
  if (owner.active) return draft.setupBinding === undefined ? draft : undefined;
  if (ctx.setup && draft.setupBinding && equal(draft.setupBinding, digest(ctx.setup))) return draft;
}
export function pending(ctx: Context, owner: Owner, session: string) {
  const draft = draftFor(ctx, owner, session);
  if (!draft) throw new Fault(401, 'expired');
  return draft;
}

export function stage(ctx: Context, owner: Owner, session: string) {
  if (owner.active && validSession(owner.session, session))
    return {
      stage: 'ready',
      email: owner.active.account.login + '@naver.com',
      sessionExpires: owner.session.end,
      setupEnabled: Boolean(ctx.setup),
    };
  const draft = draftFor(ctx, owner, session);
  if (draft) return { stage: draft.otp ? 'verify' : 'enroll' };
  return { stage: owner.active ? 'login' : 'setup' };
}
