import type { Action, Credentials } from '../../entities/mailbox/index.ts';
import { approvals } from './approvals.ts';
import { ticketFor } from './handoff.ts';
import { perform } from './messages.ts';
import { reserve } from './policy.ts';
import type { State } from './storage/store.ts';

export type LocalFlow = { state: State; owner: string } | { secret: string };

export async function proposeLocal(
  flow: LocalFlow,
  user: Credentials,
  action: Action,
  requested?: boolean,
) {
  if (requested && 'state' in flow) {
    if ((flow.owner === 'demo') !== !user) throw Error('Account mismatch');
    const decision = reserve(flow.state, flow.owner, action);
    if (decision === 'duplicate')
      return {
        status: 'duplicate_blocked',
        instructions:
          '이미 처리 시도한 요청입니다. 결과를 확인하고 재시도하지 마세요. Check the mailbox. Do not retry.',
      };
    if (decision === 'allowed') {
      let reverse: Action | undefined;
      try {
        reverse = await perform(flow.state, user, action);
      } catch {
        return {
          status: 'result_unknown',
          instructions:
            '결과를 확인할 수 없습니다. 재시도하지 말고 메일함을 확인하세요. Check the mailbox. Never retry automatically.',
        };
      }
      let undoId: string | undefined;
      if (reverse) {
        try {
          undoId = approvals(flow.state, flow.owner).propose(reverse);
        } catch {
          /* The requested operation has already succeeded. */
        }
      }
      return {
        status: 'auto_executed',
        type: action.type,
        ...(undoId ? { undoId } : {}),
        ...(action.type === 'send' ? { delivery: user ? 'smtp_accepted' : 'simulated' } : {}),
      };
    }
  }
  return 'secret' in flow
    ? {
        status: 'requires_local_import',
        code: ticketFor(flow.secret, action),
        instructions:
          '15분 이내에 소유자 기기의 nmail-mcp receive로 전달합니다. 전달 코드는 기밀입니다. 아직 실행되지 않았습니다. Pending owner review. Nothing has been executed.',
      }
    : {
        status: 'pending_owner_approval',
        id: approvals(flow.state, flow.owner).propose(action),
        instructions:
          '아직 실행되지 않았습니다. 15분 안에 서버 컴퓨터의 Naver Mail MCP 창에서 해당 메일함을 열고 \'승인 대기 및 되돌리기\'를 선택하세요. Nothing has been executed. Within 15 minutes, open the same mailbox in Naver Mail MCP on the server computer and select "Review requests and undo".',
      };
}
