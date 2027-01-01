import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { screenshots } from './screenshots.mjs';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const escape = (str) =>
  str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const roots = {
  START: 'install',
  CONNECT: 'connect',
  HOSTING: 'hosting',
  WINDOWS: 'windows',
  NPM: 'npm',
  ADVANCED: 'advanced',
  NAVER: 'naver',
  README: 'overview',
};
const repository = 'https://github.com/chaeho95/naver-mail-mcp';
function render(lang) {
  // A source checkout must be able to bootstrap before devDependencies exist.
  const { Marked } = createRequire(import.meta.url)('marked');
  const marked = new Marked({
    gfm: true,
    renderer: {
      link({ href, tokens }) {
        const label = this.parser.parseInline(tokens);
        if (href.startsWith('mailto:')) return label;
        if (href === '../VERIFICATION.md') href = repository + '/blob/main/VERIFICATION.md';
        if (/^https:\/\//u.test(href))
          return (
            '<a href="' + escape(href) + '" rel="noreferrer" target="_blank">' + label + '</a>'
          );
        const [file, fragment] = href.split('#');
        const id = fragment || roots[file.replace(/^\.\.\//u, '').split('.')[0]];
        if (!id || !/^[a-z-]+$/u.test(id)) throw Error('Unexpected guide link ' + href);
        return '<a href="#' + lang + '/' + id + '">' + label + '</a>';
      },
      image({ href, text }) {
        const name = 'docs/' + href;
        if (!screenshots.includes(name)) throw Error('Unreviewed screenshot ' + name);
        return (
          '<button type="button" class="shot" data-shot="' +
          name +
          '"><img alt="' +
          escape(text) +
          '"><span>' +
          escape(text) +
          ' ↗</span></button>'
        );
      },
      html({ text }) {
        return escape(text);
      },
    },
  });
  return (source) => marked.parse(source, { async: false });
}

function chapters(lang) {
  const ko = lang === 'ko',
    t = (a, b) => (ko ? a : b),
    md = render(lang);
  function document(name, count) {
    const suffix = name === 'NAVER' ? t('', '.en') : t('.ko', '');
    const source = read('docs/' + name + suffix + '.md').replace('<a id="local-storage"></a>', '');
    const parts = source.split(/^## /mu);
    if (parts.length !== count + 1) throw Error('Review chapter mapping for ' + name + ' ' + lang);
    return parts;
  }
  const start = document('START', 11),
    connect = document('CONNECT', 8),
    hosting = document('HOSTING', 2),
    advanced = document('ADVANCED', 7),
    windows = document('WINDOWS', 5),
    naver = document('NAVER', 10),
    npm = document('NPM', 5);
  const body = (s) => s.slice(s.indexOf('\n') + 1).trim();
  const intro = (d) => d[0].split('\n\n').slice(2).join('\n\n');
  const sections = (d, first, last) =>
    d
      .slice(first, last + 1)
      .map((s) => '## ' + s.trim())
      .join('\n\n');
  const subparts = (s, count) => {
    const parts = body(s).split(/^### /mu);
    if (parts.length !== count + 1) throw Error('Review subheadings for ' + s.split('\n')[0]);
    return parts;
  };
  const os = subparts(start[3], 4),
    web = subparts(connect[6], 3),
    practice = subparts(start[8], 4);
  const pages = [];
  let group;
  function add(id, kr, en, next, ...blocks) {
    pages.push({ id, title: t(kr, en), group, next, html: md(blocks.join('\n\n')) });
  }
  group = t('시작하기', 'Get started');
  add('overview', '내 AI로 네이버 메일 정리하기', 'Organize Naver Mail with your AI', 'connect');
  group = t('AI 연결', 'Connect your AI');
  add('connect', '내 앱 선택', 'Choose your app', 'install', intro(connect));
  add('chatgpt-desktop', 'ChatGPT Desktop', 'ChatGPT Desktop', 'verify', body(connect[5]));
  add('chatgpt-web', 'ChatGPT 웹', 'ChatGPT Web', 'verify', body(web[2]));
  add('claude-desktop', 'Claude Desktop', 'Claude Desktop', 'verify', body(connect[3]));
  add('claude-web', 'Claude 웹', 'Claude Web', 'verify', body(web[3]));
  add('gemini-web', 'Gemini 웹', 'Gemini Web', 'verify', body(web[1]));
  add('antigravity-app', 'Antigravity 앱', 'Antigravity App', 'verify', body(connect[4]));
  add('antigravity-cli', 'Antigravity CLI', 'Antigravity CLI', 'verify', body(connect[2]));
  add('windows-app', 'Windows 앱 연결', 'Windows app setup', 'verify', sections(windows, 4, 5));
  add(
    'verify',
    'AI 대화창에서 연결 확인',
    'Check the connection in AI chat',
    'practice',
    t(
      '연습용 연결을 선택하고 **새 AI 대화**에서 아래 문장을 한 번에 하나씩 보내세요. **홈 7**은 이 컴퓨터의 서버와 도구를 검사합니다. AI 앱 연결은 아래에서 확인하세요.',
      'Select your practice connection and send these prompts one at a time in **a new AI chat**. **Home 7** checks the local server and tools. Use the steps below to test your AI connection.',
    ),
    t('## 1. 연습 메일함이 맞는지 확인하기', '## 1. Check the mailbox'),
    t(
      '> 연결한 네이버 메일의 `list_folders`를 호출해서 mode와 폴더 이름만 보여 줘.',
      '> Call `list_folders` on the connected Naver Mail server and show only the mode and folder names.',
    ),
    t(
      '도구 실행 기록에서 **`demo`와 `INBOX`**를 확인하세요. `naver`가 나오면 실제 계정이므로 연습을 중단하고 [앱 설정](#connect)을 다시 확인하세요. 호출 기록이 없으면 [문제 해결](#help)을 보세요.',
      'Look for **`demo` and `INBOX`** in the tool result. If you see `naver`, stop. That is a real mailbox. Review [your app setup](#connect). If the tool did not run, see [troubleshooting](#help).',
    ),
    t('## 2. 제목만 분류해 보기', '## 2. Group messages by subject'),
    t(
      '> 연습 모드에서만 `select_messages`를 `organize: true`로 호출해 최근 10건을 제목만 보고 분류해 줘. 본문을 열거나 메일을 옮기지 마.',
      '> In practice mode only, call `select_messages` with `organize: true` to group up to 10 recent messages by subject. Do not open or move them.',
    ),
    t(
      '**`preview_only`**는 제안 목록입니다. 새 연습용 받은메일함에는 6건이 있습니다. 도구가 2개만 보인다면 조회 전용입니다. [연결 설정](#connect)에서 7개 도구를 지원하는지 확인하세요.',
      '**`preview_only`** means you have a list of suggestions. A new practice inbox has six messages. If you see only two tools, you have read-only access. Check [your connection settings](#connect) for access to all seven tools.',
    ),
    t('## 3. 이동이나 발송을 요청한 뒤에는', '## 3. After requesting a move or send'),
    t(
      '기본은 직접 승인입니다. [홈 8에서 미리 허용한 규칙](#review)에 정확히 맞고 AI가 `autoApprove: true`로 요청할 때만 자동으로 처리합니다. 이동은 출발과 도착 폴더, 읽음 상태는 대상 폴더, 발송은 받는 주소를 지정하세요. 연습과 실제 계정은 별도로 설정합니다.',
      'Review each request yourself by default. Automatic execution requires both `autoApprove: true` and an exact [rule you saved in Home 8](#review). Choose a folder pair for moves, one folder for read status, or one recipient for sending. Practice and real accounts have separate rules.',
    ),
    t(
      '- `pending_owner_approval`이면 요청 후 15분 안에 **연습 메일함 3**에서 검토하세요.\n- `requires_local_import`이면 [Vercel 코드 가져오기](#vercel) 후 직접 승인하세요. Vercel은 자동 승인을 지원하지 않으며 코드 발급부터 승인까지 총 15분입니다.\n- `auto_executed`는 이미 실행됐습니다. `duplicate_blocked`는 중복 차단, `result_unknown`은 결과 미확인입니다. 세 경우 모두 **다시 요청하지 말고 메일함을 확인하세요.**',
      '- `pending_owner_approval` means you have 15 minutes to review the request in **practice mailbox 3**.\n- `requires_local_import` means [import the Vercel code](#vercel) and review it yourself. Vercel always requires manual approval within 15 minutes of code creation.\n- `auto_executed` means the action ran. `duplicate_blocked` means a repeat was blocked. `result_unknown` means the outcome is uncertain. In all three cases, **check your mailbox and do not retry.**',
    ),
  );
  group = t('설치', 'Install');
  add(
    'install',
    '설치 파일 준비',
    'Get the installer',
    'check',
    intro(start)
      .split('\n\n')
      .filter((s, i) => i === 0 || i === 3)
      .join('\n\n'),
    sections(start, 1, 2),
    os[0],
  );
  add(
    'windows',
    'Windows에서 실행',
    'Start on Windows',
    'check',
    intro(windows),
    sections(windows, 1, 3),
  );
  add('mac', 'Mac에서 실행', 'Start on Mac', 'check', os[0], body(os[2]));
  add('linux', 'Linux에서 실행', 'Start on Linux', 'check', os[0], body(os[3]));
  add('npm', 'npm으로 설치', 'Install with npm', 'check', intro(npm), sections(npm, 1, 5));
  add(
    'check',
    '설치 확인과 연습 모드',
    'Check practice mode',
    'connect',
    body(os[4]),
    t('## 내 앱의 연결 설정 열기', '## Get your app settings'),
    t(
      '**홈 6 → 1**을 선택하고 숫자마다 Enter를 누르세요. 이미 연습 메일함을 열었다면 **메일함 5**를 누르세요. 아래에서 내 앱을 고르고 설정을 마친 뒤 [AI 대화창에서 연결을 확인](#verify)합니다.',
      'Choose **Home 6 → 1**, pressing Enter after each number. If your practice mailbox is open, choose **5**. Select your app below, finish setup, then [test in AI chat](#verify).',
    ),
  );
  group = t('메일 정리', 'Organize mail');
  add(
    'practice',
    '연습 메일 읽고 분류하기',
    'Read and group practice mail',
    'approve',
    body(start[5]),
  );
  add(
    'approve',
    '이동 승인과 발송 연습',
    'Approve a move and try sending',
    'naver',
    body(start[6]),
    body(practice[4]),
  );
  add(
    'naver',
    '네이버 계정 연결',
    'Connect Naver Mail',
    'live',
    intro(naver),
    sections(naver, 1, 5),
  );
  add(
    'live',
    '내 메일 정리와 발송',
    'Organize and send real mail',
    'review',
    sections(naver, 6, 8),
  );
  add(
    'review',
    '직접 승인과 자동 승인',
    'Manual and automatic approval',
    'local-storage',
    body(advanced[2]),
    sections(start, 10, 10),
  );
  add('manual', '직접 읽고 옮기기', 'Practice without AI', 'approve', body(start[8]));
  group = t('웹 연결 준비', 'Web setup');
  add('web', '웹에서 필요한 것', 'Web requirements', 'hosting', web[0]);
  add('hosting', '서버 선택', 'Choose a server', 'vercel', intro(hosting));
  add('vercel', 'Vercel에 배포', 'Deploy on Vercel', 'oauth', body(hosting[1]));
  add('oauth', 'OAuth와 클라이언트 ID', 'OAuth and client IDs', 'connect', body(connect[7]));
  add('bearer', '고정 키 사용', 'Use a bearer key', 'connect', body(advanced[3]));
  add(
    'ip',
    '공인 IP와 HTTPS',
    'Public IP and HTTPS',
    'bearer',
    body(hosting[2]),
    body(advanced[4]),
  );
  group = t('보관과 문제 해결', 'Privacy and help');
  add('local-storage', '암호화와 15분 보관', 'Encryption and expiry', 'help', body(advanced[7]));
  add('help', '문제 해결', 'Troubleshooting', 'connect', body(start[9]), body(naver[9]));
  add(
    'disconnect',
    '연결 해제와 삭제',
    'Disconnect and remove',
    'overview',
    body(naver[10]),
    body(start[11]),
  );
  add(
    'advanced',
    '고급 설정과 명령어',
    'Advanced commands',
    'overview',
    sections(advanced, 1, 1),
    sections(advanced, 5, 6),
  );
  return pages;
}

export function guideData() {
  const { version } = JSON.parse(read('package.json'));
  const images = Object.fromEntries(
    screenshots.map((file) => [
      file,
      'data:image/' +
        (file.endsWith('.jpg') ? 'jpeg' : 'png') +
        ';base64,' +
        readFileSync(new URL('../' + file, import.meta.url)).toString('base64'),
    ]),
  );
  return { version, ko: chapters('ko'), en: chapters('en'), images };
}

export function site() {
  const template = read('scripts/guide.template.html');
  const marker = 'const data = {};';
  if (!template.includes(marker)) throw Error('Guide template marker missing');
  const html = template.replace(
    marker,
    () => 'const data = ' + JSON.stringify(guideData()).replaceAll('<', '\\u003c') + ';',
  );
  const script = html.match(/<script>([\s\S]+?)<\/script>/u)[1];
  const hash = createHash('sha256').update(script).digest('base64');
  return html.replace('SCRIPT_HASH', hash);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = new URL('../public/', import.meta.url);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL('index.html', dir), site());
  console.log('public/index.html');
}
