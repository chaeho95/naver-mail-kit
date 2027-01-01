import {
  type Context,
  type Job,
  checkedBatch,
  schema,
  checkAction,
  credentials,
  hasGrant,
  Fault,
  reserveAutomation,
  count,
  randomId,
  identical,
} from '../../entities/mailbox/index.ts';
import { live, execute } from './execute.ts';

export function createQueue(ctx: Context, grant: string, scopes: string[], services = live) {
  return async function queueMail(input: Job['action'], requested = false) {
    const action = input.type === 'batch' ? checkedBatch(input) : schema.parse(input);
    if (action.type !== 'batch') checkAction(action);
    if (requested === true) {
      const result = await ctx.vault.change((state) => {
        const account = credentials(state);
        if (!account || !scopes.includes('mail:prepare') || !hasGrant(state, grant))
          throw new Fault(403, 'unauthorized');
        const decision = reserveAutomation(state, grant, action);
        return { account, decision };
      });
      if (result.decision !== 'reserved')
        return {
          status: result.decision,
          instructions: 'No action taken. Stop and ask the owner. Do not retry automatically.',
        };
      // A timeout may follow a successful write. Never release or replay the reservation.
      try {
        await execute(result.account, action, services);
        return {
          status: 'auto_executed',
          count: count(action),
          ...(action.type === 'send' ? { delivery: 'smtp_accepted' } : {}),
        };
      } catch {
        return {
          status: 'result_unknown',
          instructions:
            'Stop. Check the mailbox for partial or completed changes before any further action. Never retry automatically.',
        };
      }
    }
    const id = randomId(),
      expires = Date.now() + 900000;
    return ctx.vault.jobs((state, items) => {
      if (!scopes.includes('mail:prepare') || !hasGrant(state, grant))
        throw new Fault(403, 'unauthorized');
      const stale = items.findIndex((item) => !hasGrant(state, item.grant));
      if (stale !== -1) items.splice(stale, 1);
      if (items.length >= 10) throw new Fault(429, 'full');
      if (items.some((entry) => entry.grant === grant && identical(entry.action, action)))
        throw new Fault(409, 'duplicate');
      items.push({ grant, id, action, expires });
      return {
        status: 'pending_owner_approval',
        count: count(action),
        id,
        expires,
        instructions:
          '아직 실행되지 않았습니다. 본인의 Vercel 웹페이지에서 15분 안에 승인 대기를 확인하세요. Nothing has executed. Review on your own Vercel page within 15 minutes. Never retry automatically.',
      };
    });
  };
}
