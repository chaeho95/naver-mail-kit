import { letterFields } from '../../../entities/mailbox/index.ts';
import { say } from '../prompts.ts';
import type { MailboxContext } from './context.ts';
import type { RequestAction } from './review.ts';

export async function compose({ user, pick, t, ask }: MailboxContext, request: RequestAction) {
  if (!user) {
    const sample = await pick([
      t('예시 메일로 발송 연습', 'Try a sample email'),
      t('직접 작성', 'Write your own'),
    ]);
    if (sample < 0) return;
    if (sample === 0) {
      await request({
        type: 'send',
        to: 'friend@example.org',
        subject: t('회의 일정 확인', 'Meeting time'),
        text: t('내일 오전 10시에 만나요.', 'See you tomorrow at 10 am.'),
      });
      return;
    }
  }
  say(
    t(
      '한 명에게 보낼 메일입니다. 빈 칸에서 Enter를 누르면 작성을 취소합니다.',
      'Write to one recipient. Leave any field blank and press Enter to cancel.',
    ),
  );
  async function field(key: keyof typeof letterFields, prompt: string, hint: string) {
    for (;;) {
      const value = await ask(prompt);
      if (!value || letterFields[key].safeParse(value).success) return value;
      say(hint);
    }
  }
  const to = await field(
    'to',
    t('받는 사람 이메일 > ', 'Recipient email > '),
    t(
      '이름을 빼고 이메일 주소 하나만 다시 입력하세요. 아직 저장하지 않았습니다.',
      'Enter one email address without a name. No draft was saved.',
    ),
  );
  if (!to) return;
  const subject = await field(
    'subject',
    t('제목 (120자 이내) > ', 'Subject (up to 120 characters) > '),
    t(
      '제목을 숨김 문자 없이 120자 이내로 다시 입력하세요.',
      'Enter a subject of up to 120 characters without hidden characters.',
    ),
  );
  if (!subject) return;
  const text = await field(
    'text',
    t('본문 한 줄 (4,000자 이내) > ', 'One-line message (up to 4,000 characters) > '),
    t(
      '본문을 숨김 문자 없이 한 줄로 4,000자 이내로 다시 입력하세요.',
      'Enter one line of up to 4,000 characters without hidden characters.',
    ),
  );
  if (!text) return;
  await request({ type: 'send', to, subject, text });
}
