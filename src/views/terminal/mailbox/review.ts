import { randomInt } from 'node:crypto';
import type { Action } from '../../../entities/mailbox/index.ts';
import { inspectTarget, perform } from '../../../features/local-mail/index.ts';
import { say, clean } from '../prompts.ts';
import type { MailboxContext } from './context.ts';

export function reviewMenu({
  state,
  user,
  ask,
  language,
  t,
  example,
  queue,
  mode,
  pick,
  display,
  title,
  current,
}: MailboxContext) {
  async function review(id: string) {
    const a = queue.get(id);
    current();
    say('\n[' + mode + '] ' + t('마지막 확인', 'Final review'));
    if (a.type === 'send') {
      say(t('받는 사람  ', 'To       ') + clean(a.to));
      say(t('제목       ', 'Subject  ') + clean(a.subject));
      say(
        t('본문', 'Message') +
          '\n' +
          a.text
            .split(/\r?\n/u)
            .map((l) => '  │ ' + clean(l))
            .join('\n'),
      );
      say(
        user
          ? t(
              '실제로 발송되며 이 프로그램에서는 발송을 취소할 수 없습니다.',
              'This sends a real email. You cannot undo it in this app.',
            )
          : t(
              '연습용 보낸메일함에만 기록합니다.',
              'This only adds a record to your practice Sent folder.',
            ),
      );
    } else {
      const detail = await inspectTarget(state, user, a);
      if (!('subject' in detail)) throw Error('TARGET');
      say(title(a));
      say(t('대상 메일  ', 'Message  ') + example(detail.subject));
      if ('from' in detail) say(t('보낸 사람  ', 'From     ') + clean(detail.from));
      say(
        (detail.receivedAt ?? '') +
          ' / ' +
          (detail.seen ? t('현재 읽음', 'Currently read') : t('현재 안 읽음', 'Currently unread')),
      );
    }
    const code = String(randomInt(1000, 10000));
    const typed = await ask(
      t(
        '실행하려면 ' + code + ' 입력, 취소는 0, 보류는 Enter > ',
        'Type ' + code + ' to confirm, 0 to discard, or Enter to keep pending > ',
      ),
    );
    if (typed === '0') {
      queue.cancel(id);
      say(t('취소했습니다.', 'Discarded.'));
      return;
    }
    if (typed !== code) {
      say(
        t(
          "실행하지 않았습니다. 요청을 만든 뒤 15분 안에 이 메일함에서 '승인 대기 및 되돌리기'를 선택하세요.",
          'No action taken. Select "Review requests and undo" in this mailbox within 15 minutes of creation.',
        ),
      );
      return;
    }
    let result;
    try {
      result = await queue.execute(id, async (fresh) => {
        current();
        if (JSON.stringify(a) !== JSON.stringify(fresh)) throw Error('STALE');
        return perform(state, user, fresh);
      });
    } catch (error) {
      if (a.type !== 'send' || !user) throw error;
      say(
        t(
          '발송 접수 여부를 확인하지 못했습니다. 자동 재발송하지 않습니다. 다시 보내기 전에 네이버 메일에서 결과를 확인하세요.',
          'Send status unknown. No automatic retry. Check Naver Mail before sending again.',
        ),
      );
      return;
    }
    say(
      a.type === 'send'
        ? user
          ? t(
              '네이버가 발송을 접수했습니다. 수신 여부는 별도 확인하세요.',
              'Naver accepted the message. Delivery is not confirmed.',
            )
          : t(
              '발송 연습 완료. 실제로 보낸 메일은 없습니다.',
              'Practice complete. No email was sent.',
            )
        : t('변경했습니다.', 'Change applied.'),
    );
    if (a.type === 'move')
      say(
        t(
          "이 메일함에서 '다른 폴더 열기'를 선택한 다음 '" +
            display(a.destination) +
            "' 폴더를 확인하세요.",
          'Select "Open another folder" in this mailbox and check "' +
            display(a.destination) +
            '".',
        ),
      );
    if (result.undoId)
      say(
        t(
          "되돌리려면 15분 안에 이 메일함에서 '승인 대기 및 되돌리기'를 선택하고 반대 작업을 검토하세요.",
          'To undo, select "Review requests and undo" in this mailbox and review the reverse action within 15 minutes.',
        ),
      );
    else if (a.type === 'move')
      say(
        t(
          '이동한 메일의 새 번호를 받지 못했습니다. 대상 폴더에서 확인하세요.',
          'No new message ID was returned. Check the destination folder.',
        ),
      );
  }
  async function request(a: Action) {
    await review(queue.propose(a));
  }
  async function waiting() {
    const list = queue.pending();
    if (!list.length) {
      say(
        t(
          '기다리는 요청이 없습니다. 요청은 15분 뒤 만료됩니다.',
          'Nothing pending. Requests expire after 15 minutes.',
        ),
      );
      return;
    }
    say(
      t(
        '검토할 요청을 선택하세요. 되돌리려면 반대 방향을 확인하세요.',
        'Choose a request. To undo a move, look for the reverse direction.',
      ),
    );
    const item =
      list[
        await pick(
          list.map(
            (v) =>
              title(v.action) +
              t(' │ 만료 ', ' │ Expires ') +
              new Date(v.expiresAt).toLocaleTimeString(language === 'ko' ? 'ko-KR' : 'en-US'),
          ),
        )
      ];
    if (!item) return;
    const op = await pick([t('내용 검토', 'Review details'), t('요청 취소', 'Discard request')]);
    if (op === 0) await review(item.id);
    if (op === 1) {
      queue.cancel(item.id);
      say(t('취소했습니다.', 'Discarded.'));
    }
  }
  return { request, waiting };
}
export type RequestAction = ReturnType<typeof reviewMenu>['request'];
