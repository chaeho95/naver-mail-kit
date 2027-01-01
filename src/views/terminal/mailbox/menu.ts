import type { State } from '../../../features/local-mail/index.ts';
import { Usage } from '../../../shared/lib/usage.ts';
import { connect } from '../connect-agent.ts';
import { type User, type Ask, type Language, say } from '../prompts.ts';
import { compose } from './compose.ts';
import { mailboxContext } from './context.ts';
import { inboxMenu } from './inbox.ts';
import { reviewMenu } from './review.ts';

export async function mailbox(
  state: State,
  user: User,
  launcher: string,
  ask: Ask,
  language: Language,
  home: string,
  setupAgent = false,
) {
  const context = mailboxContext(state, user, ask, language);
  const { t, mode, pick, current } = context;
  const { waiting, request } = reviewMenu(context);
  const { inbox, selectFolder } = inboxMenu(context, request);
  if (setupAgent) await connect(context, launcher, home);
  for (;;) {
    say('\n[' + mode + ']');
    const step = await pick([
      t('받은메일함 열기', 'Open inbox'),
      t('메일 쓰기', 'Write email'),
      t('승인 대기 및 되돌리기', 'Review requests and undo'),
      t('다른 폴더 열기', 'Open another folder'),
      t('AI 에이전트 연결', 'Connect an AI agent'),
    ]);
    if (step === -1) return;
    try {
      current();
      if (step === 0) await inbox('INBOX');
      if (step === 1) await compose(context, request);
      if (step === 2) await waiting();
      if (step === 3) {
        const folder = await selectFolder();
        if (folder) await inbox(folder);
      }
      if (step === 4) await connect(context, launcher, home);
    } catch (error) {
      if (error instanceof Usage && language === 'ko') say(error.message);
      else
        say(
          t(
            '메일이나 요청을 확인하지 못했습니다. 네이버에서 결과를 확인한 뒤 다시 시도하세요.',
            'Could not finish. Check Naver Mail before retrying. Pending requests expire after 15 minutes.',
          ),
        );
    }
  }
}
