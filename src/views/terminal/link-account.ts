import { randomUUID } from 'node:crypto';
import { readMail } from '../../entities/mailbox/index.ts';
import { type State, account } from '../../features/local-mail/index.ts';
import { Usage } from '../../shared/lib/usage.ts';
import { type Say, say, type Ask, type Language, translate } from './prompts.ts';

function warning(t: Say) {
  say(
    t(
      "개인 컴퓨터에서만 사용하세요. 앱 비밀번호와 승인 대기 요청은 암호화됩니다. 요청을 만든 뒤 15분 안에 Naver Mail Kit을 다시 열고 해당 메일함의 '승인 대기 및 되돌리기'를 선택하면 이어서 검토할 수 있습니다.",
      'Use a personal computer. Local credentials and pending requests are encrypted. Within 15 minutes of the request, reopen Naver Mail Kit and select "Review requests and undo" in the same mailbox.',
    ),
  );
}
export async function linkAccount(
  state: State,
  ask: Ask,
  language: Language,
  check = readMail,
): Promise<void> {
  const t = translate(language);
  say(
    t(
      '네이버 메일 연결 • 1/3  네이버에서 2단계 인증을 켜고 앱 비밀번호를 만드세요. 메일 설정에서 IMAP/SMTP도 허용하세요.',
      'Connect Naver Mail • 1/3  Enable two-step verification, create an app password and allow IMAP/SMTP in mail settings.',
    ),
  );
  say('https://help.naver.com/service/30029/contents/21344');
  warning(t);
  if (state.read('account.json') !== undefined) {
    say(
      t(
        "이미 연결된 계정이 있습니다. 계정을 바꾸려면 Naver Mail Kit 첫 화면에서 '이 컴퓨터에서 연결 해제'를 선택하세요.",
        'An account is already linked. To switch accounts, select "Disconnect on this computer" in the Naver Mail Kit main menu first.',
      ),
    );
    return;
  }
  if (
    (await ask(
      t('준비됐으면 1, 돌아가려면 Enter > ', 'Press 1 when ready or Enter to go back > '),
    )) !== '1'
  )
    return;
  const login = (
    await ask(
      t('2/3  네이버 아이디 또는 @naver.com 주소 > ', '2/3  Naver ID or @naver.com address > '),
    )
  )
    .trim()
    .replace(/@naver\.com$/i, '');
  if (!/^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/.test(login) || login.length > 64)
    throw new Usage(
      t(
        '네이버 아이디를 확인하세요. 이메일이라면 @naver.com으로 끝나야 합니다.',
        'Check your Naver ID. A full email address must end with @naver.com.',
      ),
    );
  const password = await ask(
    t(
      '앱 비밀번호 입력 (화면에 보이지 않습니다. 평소 로그인 비밀번호는 입력하지 마세요) > ',
      'App password (hidden, never enter your regular password) > ',
    ),
    true,
  );
  const parsed = account.safeParse({ id: randomUUID(), login, password });
  if (!parsed.success)
    throw new Usage(
      t('입력값을 확인하세요. 저장하지 않았습니다.', 'Check your entries. Nothing was saved.'),
    );
  say(
    t(
      '3/3  네이버에서 폴더를 열 수 있는지 확인하고 있습니다.',
      '3/3  Checking access to your folders with Naver.',
    ),
  );
  try {
    await check(parsed.data, 'list_folders');
  } catch {
    throw new Usage(
      t(
        '연결 실패. 저장하지 않았습니다. 인터넷 연결, IMAP 사용 설정, 앱 비밀번호를 확인하고 다시 시도하세요.',
        'Connection failed. Nothing was saved. Check your network, IMAP setting and app password before retrying.',
      ),
    );
  }
  if (state.read('account.json') !== undefined)
    throw new Usage(
      t(
        '다른 창에서 계정을 연결했습니다. 기존 설정을 유지합니다.',
        'Another window linked an account. Existing settings have been kept.',
      ),
    );
  state.save('account.json', parsed.data);
  say(
    t(
      "네이버 계정을 연결했습니다. 아직 메일을 보내지 않았습니다. Naver Mail Kit 첫 화면에서 'AI 에이전트 연결하기'를 선택한 다음 '연결한 내 계정 사용'을 선택하세요.",
      'Account linked. No mail was sent. In the Naver Mail Kit main menu, select "Connect an AI agent", then "Use my linked account".',
    ),
  );
}
