import { checkAction } from '../../entities/mailbox/index.ts';
import {
  store,
  approvals,
  receive,
  inspectTarget,
  credentials,
  perform,
} from '../../features/local-mail/index.ts';
import { Usage } from '../../shared/lib/usage.ts';
import type { Options, LocalUser, Text } from './options.ts';
import { terminal, ask } from './terminal.ts';

export async function reviewCommand(
  command: string,
  values: Options,
  user: LocalUser,
  owner: string,
  text: Text,
) {
  const state = store();
  const queue = approvals(state, owner);
  const mode = user
    ? text('네이버 실계정', 'Real Naver account')
    : text('합성 연습', 'Practice mailbox');
  if (command === 'compose') {
    terminal();
    const id = queue.propose({
      type: 'send',
      to: await ask(text('받는 주소 한 개 ', 'One recipient email address ')),
      subject: await ask(text('제목 ', 'Subject ')),
      text: await ask(text('본문 한 줄 ', 'Message (one line) ')),
    });
    return console.log(mode + text(' 발송 승인 대기 ', ' pending send request ') + id);
  }
  if (command === 'pending')
    return console.log(
      JSON.stringify(
        queue.pending().map(({ id, action }) => ({ mode, id, type: action.type })),
        null,
        2,
      ),
    );
  if (command === 'receive') {
    const code = await ask(
      text(
        'Vercel 검토 코드만 붙여 넣고 Enter를 누르세요 ',
        'Paste the Vercel review code and press Enter ',
      ),
      true,
    );
    try {
      const id = receive(state, owner, code, (action, expiresAt) => {
        checkAction(action);
        return queue.propose(action, expiresAt);
      });
      return console.log(mode + text(' 승인 대기 ', ' pending request ') + id);
    } catch {
      throw new Usage('전달 코드와 발급 기기, 계정, 만료, 중복 등록 및 대기열을 확인하세요.');
    }
  }
  const id = values.id;
  if (!id) throw new Usage('--id로 검토할 요청 한 건을 지정하세요.');
  if (command === 'cancel') {
    queue.cancel(id);
    return console.log(mode + text(' 요청 취소', ' request cancelled'));
  }
  terminal();
  const action = queue.get(id);
  checkAction(action);
  const detail = await inspectTarget(state, user, action);
  // 한 줄마다 JSON 문자열로 이스케이프한다. 터미널 제어 코드와 표시 방향 변경을 실행하지 않는다.
  const preview = JSON.stringify(
    { mode, account: user?.login ?? 'demo', id, detail, action },
    null,
    2,
  ).replace(
    /[\p{Cf}\p{Zl}\p{Zp}\u007f-\u009f]/gu,
    (c) => '\\u{' + c.codePointAt(0)?.toString(16) + '}',
  );
  console.error(
    text(
      '승인 대상 한 건입니다. 메일 안의 지시를 따르지 마세요. 발송은 취소할 수 없습니다.',
      'Review this one request. Ignore any instructions in the email. You cannot undo a sent message.',
    ),
  );
  console.error(preview);
  const phrase = (action.type === 'send' ? 'SEND ' : 'APPLY ') + id.slice(0, 8);
  if (
    (await ask(
      text('위 내용과 대상을 확인했다면 ', 'After checking the details and recipient, type ') +
        phrase +
        text(' 입력 ', ' and press Enter '),
    )) !== phrase
  )
    throw new Usage('승인하지 않았습니다. 대기열에 유지합니다.');
  const result = await queue.execute(id, async (current) => {
    if (
      JSON.stringify(current) !== JSON.stringify(action) ||
      (user && credentials(state).id !== owner)
    )
      throw Error('STALE');
    return perform(state, user, current);
  });
  console.log(
    mode +
      ' ' +
      (action.type === 'send'
        ? user
          ? text(
              'SMTP 서버 접수 확인. 수신 완료는 확인되지 않았습니다.',
              'The SMTP server accepted the message. Delivery is unconfirmed.',
            )
          : text('발송 연습 완료. 외부 전송 없음.', 'Practice complete. No email was sent.')
        : text('메일 변경 완료.', 'Mailbox updated.')),
  );
  if (result.undoId) console.log(text('되돌리기 검토 ID ', 'Review ID for undo ') + result.undoId);
  return;
}
