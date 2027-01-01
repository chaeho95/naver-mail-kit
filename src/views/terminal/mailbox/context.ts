import type { Action } from '../../../entities/mailbox/index.ts';
import { type State, approvals, credentials } from '../../../features/local-mail/index.ts';
import { Usage } from '../../../shared/lib/usage.ts';
import { type User, type Ask, type Language, translate, clean, say, choice } from '../prompts.ts';

export function mailboxContext(state: State, user: User, ask: Ask, language: Language) {
  const t = translate(language);
  const examples = new Map<string, string>([
    ['오전 회의 일정', 'Morning meeting'],
    ['주간 보고서', 'Weekly report'],
    ['배송 안내', 'Delivery update'],
    ['여행 계획', 'Travel plans'],
    ['[광고] 주말 할인 소식', '[Ad] Weekend offers'],
    ['정기 회의', 'Team meeting'],
    ['발송 연습 완료', 'Practice email sent'],
    ['합성 발송 기록입니다.', 'This is a practice record.'],
    ['내일 오전 열 시에 회의실에서 만나요.', 'See you in the meeting room at ten tomorrow.'],
    ['합성 메일 예시입니다.', 'This is a sample email.'],
    ['로그인 인증번호 123456', '[Hidden for privacy]'],
    ['업무', 'Work'],
  ]);
  const example = (s: string) =>
    clean(
      language === 'ko'
        ? s
        : s === '[민감 정보 보호]'
          ? '[Hidden for privacy]'
          : user
            ? s
            : (examples.get(s) ?? s),
    );
  const owner = user?.id ?? 'demo';
  const queue = approvals(state, owner);
  const mode = user
    ? t('실제 계정 ', 'Live account ') + clean(user.login) + '@naver.com'
    : t('연습 모드 • 실제 전송 없음', 'Practice • Nothing will be sent');
  const pick = async (
    labels: string[],
    prompt = t('번호를 입력하고 Enter > ', 'Type a number and press Enter > '),
  ) => {
    say(labels.map((l, i) => i + 1 + '. ' + l).join('\n'));
    say(t('0. 돌아가기', '0. Back'));
    for (;;) {
      const at = choice(await ask(prompt), labels.length);
      if (at !== -2) return at;
      say(t('목록에 있는 번호를 선택하세요.', 'Choose a number from the list.'));
    }
  };
  const display = (folder: string) =>
    folder === 'INBOX'
      ? t('받은메일함', 'Inbox')
      : !user && folder === '업무'
        ? t('업무', 'Work')
        : !user && folder === 'Sent'
          ? t('보낸메일함', 'Sent')
          : clean(folder);
  const title = (a: Action) =>
    a.type === 'send'
      ? t('발송 ', 'Send ') + clean(a.to) + ' / ' + clean(a.subject)
      : display(a.ref.folder) +
        ' → ' +
        (a.type === 'move'
          ? display(a.destination)
          : a.seen
            ? t('읽음', 'Read')
            : t('안 읽음', 'Unread')) +
        ' (#' +
        a.ref.uid +
        ')';
  const current = () => {
    if (user && credentials(state).id !== owner)
      throw new Usage(
        t(
          '계정이 변경됐습니다. Naver Mail MCP 첫 화면으로 돌아가세요.',
          'Account changed. Return to the Naver Mail MCP main menu.',
        ),
      );
  };
  return { state, user, ask, language, t, example, queue, mode, pick, display, title, current };
}
export type MailboxContext = ReturnType<typeof mailboxContext>;
