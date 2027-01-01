import { policyMenu } from './policy-menu.ts';
import { clearPolicy } from './policy.ts';
import { randomInt, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { approvals, resumeApprovals, type Action } from './approval.ts';
import { demoSummary, getMessage, inspectTarget, perform, selectMessages } from './actions.ts';
import { clientEntry, connectWorkspace } from './connect.ts';
import { readMail } from './mail.ts';
import { checkLocal } from './local-check.ts';
import { letterFields } from './smtp.ts';
import { account, credentials, store, type State, Usage } from './state.ts';

type Ask = (label: string, hidden?: boolean, preserveWhitespace?: boolean) => Promise<string>;
type Language = 'ko' | 'en';
type User = ReturnType<typeof credentials> | null;
type Say = (ko: string, en: string) => string;

const translate =
  (language: Language): Say =>
  (ko, en) =>
    language === 'ko' ? ko : en;
const clean = (s: string) => s.replace(/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/gu, ' ');
const say = (text: string) => console.log(text);
function warning(t: Say) {
  say(
    t(
      '개인 컴퓨터에서만 사용하세요. 앱 비밀번호와 승인 대기 요청은 암호화됩니다. 요청을 만든 뒤 15분 안에 Naver Agent Kit를 다시 열고 해당 메일함의 ‘승인 대기 및 되돌리기’를 선택하면 이어서 검토할 수 있습니다.',
      'Use a personal computer. Local credentials and pending requests are encrypted. Within 15 minutes of the request, reopen Naver Agent Kit and select “Review requests and undo” in the same mailbox.',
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
        '이미 연결된 계정이 있습니다. 계정을 바꾸려면 Naver Agent Kit 첫 화면에서 ‘이 컴퓨터에서 연결 해제’를 선택하세요.',
        'An account is already linked. To switch accounts, select “Disconnect on this computer” in the Naver Agent Kit main menu first.',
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
      '네이버 계정을 연결했습니다. 아직 메일을 보내지 않았습니다. Naver Agent Kit 첫 화면에서 ‘AI 에이전트 연결하기’를 선택한 다음 ‘연결한 내 계정 사용’을 선택하세요.',
      'Account linked. No mail was sent. In the Naver Agent Kit main menu, select “Connect an AI agent”, then “Use my linked account”.',
    ),
  );
}

function choice(input: string, size: number) {
  if (input === '0' || !input) return -1;
  if (!/^[1-9]\d*$/.test(input) || Number(input) > size) return -2;
  return Number(input) - 1;
}

async function mailbox(
  state: State,
  user: User,
  launcher: string,
  ask: Ask,
  language: Language,
  home: string,
  setupAgent = false,
) {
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
          '계정이 변경됐습니다. Naver Agent Kit 첫 화면으로 돌아가세요.',
          'Account changed. Return to the Naver Agent Kit main menu.',
        ),
      );
  };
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
          '실행하지 않았습니다. 요청을 만든 뒤 15분 안에 이 메일함에서 ‘승인 대기 및 되돌리기’를 선택하세요.',
          'No action taken. Select “Review requests and undo” in this mailbox within 15 minutes of creation.',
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
          '이 메일함에서 ‘다른 폴더 열기’를 선택한 다음 ‘' +
            display(a.destination) +
            '’ 폴더를 확인하세요.',
          'Select “Open another folder” in this mailbox and check “' +
            display(a.destination) +
            '”.',
        ),
      );
    if (result.undoId)
      say(
        t(
          '되돌리려면 15분 안에 이 메일함에서 ‘승인 대기 및 되돌리기’를 선택하고 반대 작업을 검토하세요.',
          'To undo, select “Review requests and undo” in this mailbox and review the reverse action within 15 minutes.',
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
  async function compose() {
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
        '‘돌아가기’를 선택하면 이 메일함 메뉴로 돌아갑니다.',
        'Select “Back” to return to the mailbox menu.',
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
  async function connect() {
    say('\n[' + mode + '] ' + t('AI 에이전트 연결', 'Connect an AI agent'));
    say(
      t(
        '연결한 AI에 폴더명과 메일 내용이 전달될 수 있습니다. 비밀번호와 인증 코드는 채팅에 입력하지 마세요.',
        'Your AI may receive folder names and messages. Keep passwords and verification codes out of chat.',
      ),
    );
    const type = await pick([
      t('Antigravity CLI 전용 설정 만들기', 'Set up an Antigravity CLI workspace'),
      t(
        'Antigravity 앱, Claude Desktop 등 로컬 MCP 설정 보기',
        'Show local MCP settings for Antigravity app, Claude Desktop and others',
      ),
      t('ChatGPT Desktop 플러그인 연결 방법', 'How to install the ChatGPT Desktop plugin'),
      t(
        'Gemini, ChatGPT, Claude, Antigravity 원격 커넥터 추가',
        'Add a remote connector for Gemini, ChatGPT, Claude or Antigravity',
      ),
      ...(process.platform === 'linux' && process.env.WSL_DISTRO_NAME !== undefined
        ? [t('Windows 앱에서 WSL로 연결할 설정 보기', 'Connect a Windows app to WSL')]
        : []),
    ]);
    if (type < 0) return;
    if (type === 3) {
      say(
        t(
          'Gemini 웹에서 맞춤설정 → 커넥터 → + 맞춤(영어 화면은 Customize → Connectors → + Custom)이 보이면 선택하세요. Antigravity 앱은 Plugins → Installed → MCP Servers → Add MCP Server → + Custom입니다. 자신의 HTTPS 서버 주소를 입력하세요. ChatGPT와 Gemini는 사전 등록한 OAuth, Claude와 Antigravity는 지원되는 경우 개인용 Bearer 키도 쓸 수 있습니다.',
          'In Gemini web, use Customize → Connectors → + Custom if shown. In the Antigravity app use Plugins → Installed → MCP Servers → Add MCP Server → + Custom. Enter your own HTTPS endpoint. Use pre-registered OAuth for ChatGPT and Gemini. Claude and Antigravity can also use a personal Bearer key where supported.',
        ),
      );

      say(
        'https://github.com/chaeho95/naver-agent-kit/blob/main/docs/' +
          t('CONNECT.ko.md', 'CONNECT.md'),
      );
      const receive =
        (process.platform === 'win32' ? 'nmail-mcp.cmd' : 'nmail-mcp') +
        ' receive' +
        (user ? ' --naver' : '');
      say(
        t(
          'Vercel에서 requires_local_import가 나오면 15분 안에 키를 만든 컴퓨터에서 직접 승인하세요. 터미널에서 ' +
            receive +
            '를 실행해 전달 코드를 가져오세요. Vercel은 자동 승인을 지원하지 않습니다.',
          'For requires_local_import on Vercel, open a terminal on the computer that generated the key. Run ' +
            receive +
            ' to import the code. Review and approve within 15 minutes of issue. Vercel always requires manual approval.',
        ),
      );
    }
    if (type === 2 && process.platform === 'win32') {
      say(
        t(
          'Windows에서는 이 플러그인을 지원하지 않습니다. 이 메일함의 ‘AI 에이전트 연결’을 다시 열어 ‘Antigravity 앱, Claude Desktop 등 로컬 MCP 설정 보기’ 또는 ‘Gemini, ChatGPT, Claude, Antigravity 원격 커넥터 추가’를 선택하세요.',
          'This plugin is unavailable on Windows. Reopen “Connect an AI agent” in this mailbox. Choose “Show local MCP settings for Antigravity app, Claude Desktop and others” or “Add a remote connector for Gemini, ChatGPT, Claude or Antigravity”.',
        ),
      );
      return;
    }
    if (type === 2) {
      const filename = user ? 'NaverMail-Personal.zip' : 'NaverMail-Practice.zip';
      const plugin = join(dirname(launcher), '..', 'plugins', filename);
      const brew = ['/opt/homebrew', '/usr/local'].some(
        (prefix) => launcher === join(prefix, 'opt/naver-mail-mcp/libexec/dist/cli.js'),
      );
      if (brew) {
        say(
          t(
            'Homebrew가 플러그인 파일도 설치했습니다. Finder에서 Cmd+Shift+G를 누르고 아래 경로를 붙여 넣으세요. ChatGPT 웹의 플러그인에서 ‘ZIP 파일 추가’를 선택하고 이 파일만 올리세요. 이 Mac의 ChatGPT Desktop에서 사용하세요.',
            'Homebrew installed the plugin files. In Finder, press Cmd+Shift+G and paste the path below. In ChatGPT web Plugins, choose “Add ZIP file” and upload only this file. Use it in ChatGPT Desktop on this Mac.',
          ),
        );
        say(plugin);
      } else if (!launcher.startsWith(join(home, '.nmail-mcp-app') + '/') && existsSync(plugin)) {
        say(
          t(
            'ChatGPT 웹의 플러그인에서 ‘ZIP 파일 추가’를 누르고 아래 파일만 선택하세요. 이 컴퓨터의 ChatGPT Desktop에서 사용하세요. 앱은 PATH(명령을 찾는 폴더 목록)에서 nmail-mcp를 찾습니다. 연결이 안 되면 터미널에서 command -v nmail-mcp로 설치 경로를 확인하고 앱을 다시 여세요.',
            'In ChatGPT web Plugins, choose “Add ZIP file” and select only the file below. Use ChatGPT Desktop on this computer. The app looks for nmail-mcp on PATH, the list of command folders. If it cannot connect, check the installation path with command -v nmail-mcp in a terminal and reopen the app.',
          ),
        );
        say(clean(plugin));
      } else {
        say(
          t(
            '설치한 폴더의 plugins 폴더에서 아래 파일을 선택하세요. ChatGPT 웹의 플러그인에서 ZIP을 추가한 뒤 이 컴퓨터의 ChatGPT Desktop에서 사용하세요. 설치 폴더 전체를 올리지 마세요.',
            'After running the launcher, select the file below in its plugins folder. Use Add ZIP file in ChatGPT web Plugins, then run in ChatGPT Desktop on this computer. Never upload the entire installation folder.',
          ),
        );
        say(filename);
      }
    }
    if (type === 1 || type === 4) {
      let { command, args } = clientEntry(launcher, !!user, true);
      if (type === 4) {
        const distro = process.env.WSL_DISTRO_NAME;
        if (
          process.platform !== 'linux' ||
          !distro ||
          !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(distro)
        ) {
          say(
            t(
              'Windows에서는 ‘AI 에이전트 연결’을 다시 열어 ‘Antigravity 앱, Claude Desktop 등 로컬 MCP 설정 보기’를 선택하세요. WSL을 사용 중이면 Ubuntu에서 nmail-mcp start를 실행하고 배포판 이름을 확인하세요.',
              'On Windows reopen “Connect an AI agent” and choose “Show local MCP settings for Antigravity app, Claude Desktop and others”. For WSL, run nmail-mcp start in Ubuntu and check the distribution name.',
            ),
          );
          return;
        }
        args = ['--distribution', distro, '--exec', command, ...args];
        command = 'wsl.exe';
      }
      say(
        t(
          'Antigravity 앱은 Plugins → Installed → MCP Servers → Copy Config File Path에서 가리키는 파일을 여세요. Claude Desktop은 Settings → Developer → Edit Config를 여세요. 기존 mcpServers가 있으면 naver-mail만 추가하세요. 저장 후 앱을 완전히 종료하고 다시 여세요.',
          'In the Antigravity app open the file from Plugins → Installed → MCP Servers → Copy Config File Path. In Claude Desktop open Settings → Developer → Edit Config. If mcpServers already exists, add only naver-mail. Save, quit and reopen the app.',
        ),
      );
      say(JSON.stringify({ mcpServers: { 'naver-mail': { command, args } } }, null, 2));
    }
    if (type === 0) {
      try {
        connectWorkspace(launcher, !!user, home);
      } catch {
        say(
          t(
            '기존 폴더나 설정을 바꾸지 않았습니다. 전용 폴더의 다른 파일이나 권한을 확인하세요.',
            'Existing settings were left intact. Check the workspace for other files or permission issues.',
          ),
        );
        return;
      }
      say(
        t(
          '새 터미널에서 다음 줄을 실행하세요. 열린 뒤 /mcp를 입력하면 도구 9개를 확인할 수 있습니다.',
          'Run this line in a new terminal. Then enter /mcp to check for nine tools.',
        ),
      );
      const workspace = user ? 'NaverMailPersonal' : 'NaverMailPractice';
      say(
        process.platform === 'win32'
          ? 'cd /d "%USERPROFILE%\\' + workspace + '" && agy'
          : 'cd "$HOME/' + workspace + '" && agy',
      );
    }
    say(
      t(
        '연결한 AI 대화창에 “list_folders를 호출해 mode와 폴더 이름만 보여 줘”라고 입력하세요. INBOX와 ' +
          (user ? 'naver' : 'demo') +
          '가 보일 때만 진행하세요.',
        'In your AI chat, ask “Call list_folders and show only the mode and folder names.” Continue only if you see INBOX and ' +
          (user ? 'naver' : 'demo') +
          '.',
      ),
    );
    say(
      t(
        'AI에게 이렇게 요청해 보세요. “받은메일함 최근 10건을 제목만 보고 분류해 줘. 옮기지 말고 먼저 목록을 보여 줘.”',
        'Ask your AI “Group my 10 latest inbox messages by subject. Show me the list without moving anything.”',
      ),
    );
    say(
      t(
        'pending_owner_approval은 승인 대기입니다. 요청 후 15분 안에 서버를 실행한 컴퓨터의 Naver Agent Kit 창에서 해당 메일함의 ‘승인 대기 및 되돌리기’를 선택하세요.',
        'For pending_owner_approval, open Naver Agent Kit on the server computer. Select “Review requests and undo” in the same mailbox within 15 minutes of the request.',
      ),
    );
    say(
      t(
        '자동 승인을 쓰려면 Naver Agent Kit 첫 화면의 ‘AI 자동 승인 범위 설정’에서 규칙을 저장하세요. AI가 autoApprove: true로 요청한 작업 중 규칙에 맞는 것만 실행됩니다.',
        'To opt in, select “Set AI auto-approval rules” in the Naver Agent Kit main menu. Only matching actions requested with autoApprove: true run automatically.',
      ),
    );
    say(
      t(
        'auto_executed는 이미 실행됐습니다. duplicate_blocked 또는 result_unknown이면 재시도하지 말고 메일함을 확인하세요.',
        'auto_executed means the action already ran. For duplicate_blocked or result_unknown, check your mailbox and do not retry.',
      ),
    );
  }
  if (setupAgent) await connect();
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
      if (step === 1) await compose();
      if (step === 2) await waiting();
      if (step === 3) {
        const folder = await selectFolder();
        if (folder) await inbox(folder);
      }
      if (step === 4) await connect();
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

export async function startMenu(
  launcher: string,
  ask: Ask,
  language?: Language,
  home = homedir(),
): Promise<void> {
  let lang = language;

  for (;;) {
    if (!lang) {
      const answer = await ask(
        '\nNaver Agent Kit\n1. 한국어    2. English    0. Exit\n언어 선택 / Language > ',
      );
      if (answer === '0') return;
      if (answer !== '1' && answer !== '2') continue;
      lang = answer === '1' ? 'ko' : 'en';
    }
    const t = translate(lang);
    say(
      t(
        '\nNaver Agent Kit • 첫 화면(홈)\n처음이라면 ‘이 컴퓨터에서 연결 검사’를 선택하세요. 검사에 성공하면 ‘AI 에이전트 연결하기’를 선택하세요.\n이 프로젝트는 공용 MCP 서버나 접속 주소를 제공하지 않습니다.',
        '\nNaver Agent Kit • Main menu (Home)\nStart with “Test the local MCP server”. Once it passes, select “Connect an AI agent”.\nThis project does not provide a hosted MCP server or a shared endpoint.',
      ),
    );
    say(
      t(
        '6. AI 에이전트 연결하기\n7. 이 컴퓨터에서 연결 검사\n8. AI 자동 승인 범위 설정\n1. 연습 메일함 열기\n2. 네이버 메일 연결\n3. 내 네이버 메일 열기\n4. 이 컴퓨터에서 연결 해제\n5. 언어 변경 / Language\n0. 종료',
        '6. Connect an AI agent\n7. Test the local MCP server\n8. Set AI auto-approval rules\n1. Open practice mailbox\n2. Connect Naver Mail\n3. Open my Naver Mail\n4. Disconnect on this computer\n5. Language / 언어 변경\n0. Exit',
      ),
    );
    const action = await ask(t('번호를 입력하고 Enter > ', 'Type a number and press Enter > '));
    if (action === '0') return;
    if (action === '5') {
      lang = undefined;
      continue;
    }
    if (action === '7') {
      say(t('연습용 메일 서버를 검사하고 있습니다.', 'Testing the local server with sample mail.'));
      const ok = await checkLocal(launcher);
      say(
        ok
          ? t(
              '이 컴퓨터에서 연결 검사 성공. 도구 9개와 연습용 받은메일함을 확인했습니다. 이 창에서 ‘AI 에이전트 연결하기’를 선택한 다음 ‘연습 메일로 연결’을 선택하세요.',
              'Local check passed. Found 9 tools and the practice inbox. In this window, choose “Connect an AI agent”, then “Try sample mail”.',
            )
          : t(
              '연결 검사를 마치지 못했습니다. Naver Agent Kit를 다시 열고 ‘이 컴퓨터에서 연결 검사’를 선택하세요. 계속 실패하면 설치 가이드에서 운영체제에 맞는 설치 방법과 Node.js 버전을 확인하세요.',
              'Local check failed. Reopen Naver Agent Kit and choose “Test the local MCP server”. If it still fails, check the installation steps and Node.js version for your operating system in the guide.',
            ),
      );
      continue;
    }
    if (!['1', '2', '3', '4', '6', '8'].includes(action)) {
      say(t('0부터 8까지 숫자를 입력하세요.', 'Enter a number from 0 to 8.'));
      continue;
    }
    try {
      const state = store(home + '/.nmail-ip');
      if (action === '8') {
        await policyMenu(state, (label, hidden) => ask(label, hidden, true), lang);
        continue;
      }
      resumeApprovals(state);
      if (action === '6') {
        const source = await ask(
          t(
            'Naver Agent Kit • AI에 연결할 메일함 선택\n1. 연습 메일로 연결   2. 연결한 내 계정 사용   0. 돌아가기\n번호를 입력하고 Enter > ',
            'Naver Agent Kit • Choose the mailbox for your AI\n1. Try sample mail   2. Use my linked account   0. Back\nType a number and press Enter > ',
          ),
        );
        if (source === '2' && state.read('account.json') === undefined) {
          say(
            t(
              '실제 메일을 쓰려면 Naver Agent Kit 첫 화면에서 ‘네이버 메일 연결’을 선택해 계정을 등록하세요.',
              'First select “Connect Naver Mail” in the Naver Agent Kit main menu to link your Naver account.',
            ),
          );
          continue;
        }
        if (source === '1' || source === '2')
          await mailbox(
            state,
            source === '1' ? null : credentials(state),
            launcher,
            ask,
            lang,
            home,
            true,
          );
        else if (source && source !== '0')
          say(
            t(
              '‘연습 메일로 연결’ 또는 ‘연결한 내 계정 사용’ 앞의 번호를 입력하세요.',
              'Enter the number beside “Try sample mail” or “Use my linked account”.',
            ),
          );
        continue;
      }
      if (action === '1') await mailbox(state, null, launcher, ask, lang, home);
      if (action === '2') await linkAccount(state, ask, lang);
      if (action === '3' || action === '4') {
        if (state.read('account.json') === undefined) {
          say(
            t(
              '연결된 계정이 없습니다. Naver Agent Kit 첫 화면에서 ‘네이버 메일 연결’을 선택하세요.',
              'No account linked. Select “Connect Naver Mail” in the Naver Agent Kit main menu first.',
            ),
          );
          continue;
        }
        const user = credentials(state);
        if (action === '3') await mailbox(state, user, launcher, ask, lang, home);
        else {
          say(
            t(
              '메일 앱과 AI 연결을 먼저 종료하세요. 이 컴퓨터의 실계정 정보, 원격 키, 자동 승인 규칙과 대기 요청이 삭제됩니다. 네이버 메일은 그대로 남습니다.',
              'Close mail tools and AI connections first. This removes local credentials, remote keys, auto-approval rules and pending requests for the live account. Your mailbox stays intact.',
            ),
          );
          if (
            (await ask(
              t(
                '연결 해제는 1, 돌아가려면 Enter > ',
                'Press 1 to disconnect or Enter to go back > ',
              ),
            )) !== '1'
          )
            continue;
          if (credentials(state).id !== user.id) throw Error('STALE');
          clearPolicy(state, user.id);
          state.remove('naver-claims.json');
          const queue = approvals(state, user.id);
          for (const row of queue.pending()) queue.cancel(row.id);
          for (const file of ['naver-token.json', 'naver-review.json', 'account.json'])
            state.remove(file);
          say(
            t(
              '이 컴퓨터에서 연결 해제 완료. 네이버에서 앱 비밀번호도 삭제하세요. Vercel에 등록했다면 해당 환경 변수도 삭제하고 다시 배포하세요.',
              'Disconnected locally. Revoke the app password on Naver. If you used Vercel, remove its credentials and redeploy.',
            ),
          );
        }
      }
    } catch (e) {
      say(
        e instanceof Usage && (lang === 'ko' || !/[가-힣]/u.test(e.message))
          ? e.message
          : t(
              '이 컴퓨터의 폴더 접근 권한과 계정 설정을 확인하세요.',
              'Check your account and home folder permissions.',
            ),
      );
    }
  }
}
