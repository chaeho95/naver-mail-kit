import { readMail } from '../../../entities/mailbox/index.ts';
import { demoSummary, selectMessages, getMessage } from '../../../features/local-mail/index.ts';
import { say } from '../prompts.ts';
import type { MailboxContext } from './context.ts';
import type { RequestAction } from './review.ts';

export function inboxMenu(
  { state, user, t, example, pick, display }: MailboxContext,
  request: RequestAction,
) {
  async function folders() {
    if (!user) return demoSummary(state, 'list_folders').folders?.map((f) => f.name) ?? [];
    const result = await readMail(user, 'list_folders', {}, 'selection');
    if (!('folders' in result)) return [];
    const names = result.folders
      .map((f) => f.name)
      .filter(
        (n) =>
          n !== '[민감 정보 보호]' &&
          n !== '(이름 없음)' &&
          (n === 'INBOX' || n !== display('INBOX')),
      );
    if (result.truncated || names.length < result.folders.length)
      say(
        t(
          '일부 폴더는 표시할 수 없습니다. 원하는 폴더가 없으면 0을 눌러 네이버 메일에서 확인하세요.',
          'Some folders are hidden. If your folder is missing, choose 0 and check Naver Mail.',
        ),
      );
    return names;
  }
  async function selectFolder(skip?: string) {
    const names = (await folders()).filter((n) => n.toLowerCase() !== skip?.toLowerCase());
    if (!names.length) {
      say(
        user
          ? t(
              '선택할 수 있는 폴더가 없습니다. 네이버 메일에서 폴더를 확인하거나 새로 만든 뒤 다시 여세요.',
              'No folders available. Check or create a folder in Naver Mail and reopen this list.',
            )
          : t('선택할 수 있는 폴더가 없습니다.', 'No folders available.'),
      );
      return;
    }
    say(
      skip
        ? t('어느 폴더로 이동할까요?', 'Move to which folder?')
        : t('열어 볼 폴더를 선택하세요.', 'Choose a folder to open.'),
    );
    return names[await pick(names.map(display))];
  }
  async function inbox(folder: string) {
    const { messages } = await selectMessages(user, state, folder, 10);
    if (!messages.length) {
      say(t('이 폴더는 비어 있습니다.', 'This folder is empty.'));
      return;
    }
    say('\n' + display(folder) + t(' • 최근 메일', ' • Recent mail'));
    say(
      t(
        '● 안 읽은 메일입니다. 열어도 읽음 상태는 바뀌지 않습니다.',
        '● means unread. Opening a message keeps its current status.',
      ),
    );
    const selected =
      messages[
        await pick(
          messages.map(
            (m) => (m.seen ? '' : '● ') + (example(m.subject) || t('(제목 없음)', '(No subject)')),
          ),
        )
      ];
    if (!selected) return;
    const { ref, seen } = selected;
    const body = await getMessage(user, state, ref);
    say(
      '\n' +
        (example(selected.subject) || t('(제목 없음)', '(No subject)')) +
        '\n' +
        body.text
          .split('\n')
          .map((l) => '  │ ' + example(l))
          .join('\n'),
    );
    if (!body.text.trim() || body.truncated)
      say(
        t(
          '표시할 수 없는 내용은 네이버 메일에서 확인하세요.',
          'Open Naver Mail to see any missing content.',
        ),
      );
    say(
      t(
        "'돌아가기'를 선택하면 이 메일함 메뉴로 돌아갑니다.",
        'Select "Back" to return to the mailbox menu.',
      ),
    );
    const operation = await pick([
      seen ? t('안 읽음으로 표시', 'Mark unread') : t('읽음으로 표시', 'Mark read'),
      t('다른 폴더로 이동', 'Move to another folder'),
    ]);
    if (operation === 0) await request({ type: 'read', ref, seen: !seen });
    if (operation === 1) {
      const destination = await selectFolder(folder);
      if (destination) await request({ type: 'move', ref, destination });
    }
  }
  return { inbox, selectFolder };
}
