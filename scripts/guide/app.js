const data = {};
const $ = (selector) => document.querySelector(selector);
const main = $('main');
const nav = $('#nav');
const menu = $('#menu');
let lang, pages, page;
const t = (ko, en) => (lang === 'ko' ? ko : en);
const byId = (id) => pages.find((p) => p.id === id);
const link = (id, text) => '<a href="#' + lang + '/' + id + '">' + text + '</a>';
const repository = 'https://github.com/chaeho95/naver-mail-kit';

function make(name, text, className) {
  const el = document.createElement(name);
  if (text) el.textContent = text;
  if (className) el.className = className;
  return el;
}

// The same five steps appear on the first page and above every setup page.
const route = ['overview', 'vercel', 'naver', 'oauth', 'practice'];
function progress() {
  const current = page.id.endsWith('-web') ? 0 : route.indexOf(page.id);
  if (current < 0) return '';
  const names = [
    t('AI 확인', 'Check your AI'),
    t('서버 만들기', 'Create a server'),
    t('네이버 연결', 'Connect Naver'),
    t('AI 연결', 'Connect your AI'),
    t('사용해 보기', 'Try it'),
  ];
  return (
    '<nav class="path" aria-label="' +
    t('설치 순서', 'Setup steps') +
    '"><ol>' +
    route
      .map(
        (id, i) =>
          '<li' +
          (i < current ? ' class="past"' : '') +
          '><a href="#' +
          lang +
          '/' +
          id +
          '"' +
          (i === current ? ' aria-current="step"' : '') +
          '><b>' +
          (i + 1) +
          '</b><span>' +
          names[i] +
          '</span></a></li>',
      )
      .join('') +
    '</ol></nav>'
  );
}

function overview() {
  const cards = ['chatgpt-web', 'claude-web', 'gemini-web']
    .map((id) =>
      link(
        id,
        '<b>' + byId(id).title + '</b><em>' + t('연결 방법 보기', 'How to connect') + '</em>',
      ),
    )
    .join('');
  const steps = [
    [
      t('내 AI에서 쓸 수 있는지 확인하세요', 'Check that your AI supports it'),
      t(
        '연결 메뉴가 없으면 서버를 만들어도 쓸 수 없습니다. 사용할 AI를 눌러 메뉴부터 확인하세요.',
        "Without the connection menu, you can't use the server you create. Click your AI and look for the menu first.",
      ),
      '<div class="cards">' + cards + '</div>',
    ],
    [
      link('vercel', t('Vercel에 내 서버를 만드세요', 'Create your server on Vercel')),
      t(
        '내 GitHub 계정에 비공개 저장소를 만들고 무료 데이터베이스를 연결합니다. 암호화 키와 설치 코드도 이때 저장합니다.',
        "You'll make a private repository in your GitHub account and connect a free database. You'll also save an encryption key and a setup code.",
      ),
      t(
        '준비물: GitHub 계정, Vercel 계정, 비밀번호 관리 앱',
        'You need: a GitHub account, a Vercel account and a password manager',
      ),
    ],
    [
      link('naver', t('네이버 메일을 연결하세요', 'Connect Naver Mail')),
      t(
        '네이버에서 앱 비밀번호를 만들고 내 서버에서 이메일을 확인합니다. 패스키를 등록하고 복구 코드를 보관하세요.',
        "You'll create an app password in Naver and verify your email on your server. Then register a passkey and save the recovery code.",
      ),
      t(
        '준비물: 네이버 앱에 본인 아이디로 로그인한 스마트폰',
        'You need: a smartphone with the Naver app signed in to your own ID',
      ),
    ],
    [
      link('oauth', t('AI에 내 서버를 연결하세요', 'Connect your AI to your server')),
      t(
        "내 서버의 '내 AI 연결'에서 MCP 주소를 복사해 AI에 붙여 넣고 허용할 권한을 고릅니다. 한 번 등록하면 같은 계정의 웹과 앱에서 모두 쓸 수 있습니다. 키나 비밀번호는 AI에 보내지 마세요.",
        'Copy the MCP URL from "My AI connections" on your server, paste it into your AI and choose permissions. Once added, it works on the web and in the apps signed in to the same account. Keep keys and passwords out of AI chats.',
      ),
    ],
    [
      link('practice', t('어떤 메일이 왔는지 물어보세요', 'Ask what mail has arrived')),
      t(
        '내 폴더 이름과 최근 메일이 보이면 연결된 것입니다. 그다음 작은 폴더 하나를 먼저 정리해 보세요.',
        "You're connected if you see your own folders and recent mail. Then try sorting one small folder.",
      ),
    ],
  ];
  const words = [
    [
      'MCP',
      t(
        'AI가 다른 서비스의 기능을 쓸 수 있게 하는 연결 규격입니다.',
        'A standard that lets an AI use features from other services.',
      ),
    ],
    [
      'Vercel',
      t(
        '내 서버 프로그램을 인터넷에서 실행해 주는 서비스입니다.',
        'A service that runs your server program on the internet.',
      ),
    ],
    [
      t('배포', 'Deploy'),
      t(
        '프로그램을 인터넷에서 실행되게 올리는 일입니다. 설정을 바꾸면 다시 배포해야 적용됩니다.',
        'To put a program online so that it runs. After you change a setting, you deploy again to apply it.',
      ),
    ],
    [
      'Redis',
      t(
        '로그인 정보와 진행 상태를 암호화해 보관하는 데이터베이스입니다.',
        'The database that keeps your sign-in details and progress encrypted.',
      ),
    ],
    [
      t('환경 변수', 'Environment variable'),
      t('서버가 켜질 때 읽는 설정값입니다.', 'A setting your server reads when it starts.'),
    ],
    [
      t('패스키', 'Passkey'),
      t(
        '비밀번호 대신 지문, 얼굴, 화면 잠금 PIN으로 로그인하는 방식입니다.',
        'A way to sign in with a fingerprint, your face or a screen lock PIN in place of a password.',
      ),
    ],
    [
      'OAuth',
      t(
        '네이버 비밀번호를 AI에 알려 주지 않고 내가 고른 권한만 허용하는 연결 방식입니다.',
        'A way to connect that gives your AI only the permissions you choose, without your Naver password.',
      ),
    ],
  ];
  return (
    '<div class="hero"><div><h1>' +
    page.title +
    '</h1><p>' +
    t(
      'ChatGPT, Claude, Gemini에 말로 부탁해 네이버 메일을 찾고 나눕니다. 기본 설정에서는 내가 승인해야 메일을 옮기거나 보냅니다.',
      'Ask ChatGPT, Claude or Gemini to find and group your Naver mail. By default, it moves or sends mail only after you approve.',
    ) +
    '</p><p>' +
    link('automate', t('매일 하는 메일 확인 자동으로 맡기기', 'Automate your daily mail check')) +
    '</p></div><figure><figcaption>' +
    t('예시 대화', 'Example chat') +
    '</figcaption><p class="ask">' +
    t(
      '최근 10통을 업무, 배송, 광고로 나눠 줘.',
      'Group my last 10 emails into work, deliveries and promotions.',
    ) +
    '</p><p class="reply">' +
    t(
      '업무 4통, 배송 3통, 광고 3통입니다. 아직 옮기지 않았습니다.',
      '4 work, 3 deliveries, 3 promotions. Nothing has been moved yet.',
    ) +
    '</p></figure></div><h2>' +
    t('설치 순서', 'Setup steps') +
    '</h2><ol class="steps">' +
    steps
      .map(
        ([title, text, extra]) =>
          '<li><h3>' +
          title +
          '</h3><p>' +
          text +
          '</p>' +
          (!extra || extra.startsWith('<') ? (extra ?? '') : '<p class="need">' + extra + '</p>') +
          '</li>',
      )
      .join('') +
    '</ol><h2>' +
    t('매일 하는 메일 확인은 자동으로', 'Automate your daily mail check') +
    '</h2><p>' +
    t(
      'ChatGPT의 dot, Claude Duet, Gemini의 태스크는 정해 둔 시간에 스스로 일을 시작합니다. 내 서버를 함께 쓰면 매일 아침 메일을 확인하고 답장이 필요한 메일만 알려 달라고 맡겨 둘 수 있습니다. 기본 설정에서는 예약한 일이라도 내가 승인해야 메일을 옮기거나 보냅니다.',
      'Dots in ChatGPT, Claude Duet and tasks in Gemini start work on their own at a time you set. Use them with your server to have your mail checked every morning and hear only about messages that need a reply. By default, scheduled moves and sends still run only after you approve.',
    ) +
    '</p><p>' +
    link('automate', t('메일 관리 자동화하기', 'Automate your mail')) +
    '</p><h2>' +
    t('비용은 얼마나 드나요?', 'What does it cost?') +
    '</h2><p>' +
    t(
      '무료 플랜인 Vercel Hobby와 Upstash Redis Free만 쓰고 결제 수단을 등록하지 않았다면, 한도를 넘었을 때 요금이 청구되는 대신 서버가 멈추거나 요청이 거부됩니다. 유료 플랜이나 추가 기능을 고르거나 결제 수단을 등록하면 요금이 생길 수 있습니다. AI 구독료는 별도입니다.',
      "If you use only the free Vercel Hobby and Upstash Redis Free plans and haven't added a payment method, going over a limit stops the server or rejects requests instead of creating a bill. You can be charged if you choose a paid plan or add-on or add a payment method. AI subscriptions are separate.",
    ) +
    '</p><p>' +
    link('security', t('비용과 예상 사용량 확인하기', 'Check costs and estimated usage')) +
    '</p><h2>' +
    t('처음 보는 말', 'New terms') +
    '</h2><dl class="words">' +
    words.map(([word, text]) => '<div><dt>' + word + '</dt><dd>' + text + '</dd></div>').join('') +
    '</dl><aside class="note"><p>' +
    t(
      '이 프로젝트는 공용 MCP 서버나 접속 주소를 제공하지 않습니다. 이 사이트에는 사용 방법만 있습니다. 메일을 옮기거나 읽음 상태를 바꾸거나 발송하는 요청은 15분 안에 ',
      'This project does not provide a hosted MCP server. This site only hosts the guide. Requests to move mail, change read status or send need ',
    ) +
    link('approval', t('내 서버에서 승인', 'your approval on your server')) +
    t(
      '해야 실행됩니다. 자동 승인은 연결마다 따로 켜야 합니다.',
      ' within 15 minutes. Automatic approval is off until you turn it on for each connection.',
    ) +
    '</p></aside>'
  );
}

function valueRow(label, value) {
  const row = make('div', '', 'value-row');
  const button = make('button', t('복사', 'Copy'));
  button.setAttribute('aria-label', label + t(' 복사', ' copy'));
  button.onclick = () => copy(button, value);
  row.append(make('b', label), make('code', value), button);
  return row;
}
function setupTools() {
  if (
    data.host &&
    location.origin === 'https://' + data.host &&
    (page.id === 'vercel' || page.id === 'oauth' || page.id.endsWith('-web'))
  )
    main
      .querySelector('article')
      .prepend(
        valueRow(t('내 MCP 주소', 'My MCP URL'), location.origin + '/api/agent-mcp'),
        valueRow('NMAIL_HOST', data.host),
      );
}

// Hashes select a page, so headings are reached by scrolling.
function sections() {
  const headings = [...main.querySelectorAll('article > h2')];
  if (headings.length < 3) return;
  const list = () => {
    const ul = make('ul', '', 'sections');
    for (const heading of headings) {
      const item = make('li');
      const button = make('button', heading.textContent);
      button.onclick = () => {
        expandMenu(false);
        heading.scrollIntoView();
        heading.focus({ preventScroll: true });
      };
      item.append(button);
      ul.append(item);
    }
    return ul;
  };
  for (const heading of headings) heading.tabIndex = -1;
  nav.querySelector('[aria-current]').after(list());
  const details = make('details', '', 'toc');
  details.append(make('summary', t('이 페이지의 내용', 'On this page')), list());
  main.querySelector('article').prepend(details);
}

// Narrow screens show each row as a card. Explicit roles keep the table readable to assistive tools.
const roles = { table: 'table', thead: 'rowgroup', tbody: 'rowgroup', tr: 'row', td: 'cell' };
function tables() {
  for (const [name, role] of Object.entries(roles))
    for (const el of main.querySelectorAll(name)) el.setAttribute('role', role);
  for (const table of main.querySelectorAll('table')) {
    const heads = [...table.querySelectorAll('th')];
    for (const th of heads) th.setAttribute('role', 'columnheader');
    for (const row of table.querySelectorAll('tbody tr'))
      [...row.cells].forEach((cell, i) => (cell.dataset.label = heads[i].textContent));
  }
}

function copyButtons() {
  if (['practice', 'naver', 'approval', 'automate'].includes(page.id))
    for (const prompt of main.querySelectorAll('blockquote p:only-child')) {
      const str = prompt.textContent.trim();
      const button = make('button', t('요청 문장 복사', 'Copy prompt'));
      button.onclick = () => copy(button, str);
      prompt.after(button);
    }
  for (const code of main.querySelectorAll('pre code')) {
    const str = code.textContent.trim();
    if (!code.matches('.language-sh,.language-bash,.language-powershell,.language-cmd')) continue;
    const button = make('button', t('명령 복사', 'Copy command'));
    button.onclick = () => copy(button, str);
    code.before(button);
  }
}

function expandMenu(show) {
  nav.classList.toggle('open', show);
  menu.setAttribute('aria-expanded', String(show));
  menu.textContent = show ? t('닫기', 'Close') : t('목차', 'Menu');
  if (show) nav.querySelector('[aria-current]').focus();
}

function contents() {
  nav.setAttribute('aria-label', t('목차', 'Contents'));
  nav.innerHTML = pages
    .map(
      (p, i) =>
        (p.group === pages[i - 1]?.group ? '' : '<h2>' + p.group + '</h2>') + link(p.id, p.title),
    )
    .join('');
  nav.querySelectorAll('a')[pages.indexOf(page)].setAttribute('aria-current', 'page');
}

function trails() {
  return (
    '<div class="trails">' +
    link(page.back, '<small>' + t('이전', 'Back') + '</small>' + byId(page.back).title) +
    link(page.next, '<small>' + t('다음', 'Next') + '</small>' + byId(page.next).title) +
    '</div>'
  );
}

function render() {
  const [, language, id] = location.hash.match(/^#(ko|en)\/([a-z-]+)$/) || [];
  lang = language || 'ko';
  pages = data[lang];
  page = byId(id) || pages[0];
  document.documentElement.lang = lang;
  const title =
    page.id === 'overview'
      ? t(
          '네이버 메일을 ChatGPT, Claude, Gemini에 연결하기',
          'Connect Naver Mail to ChatGPT, Claude and Gemini',
        )
      : page.title;
  document.title = title + ' | Naver Mail Kit';
  $('.brand').href = '#' + lang + '/overview';
  $('#setup-link').href = '#' + lang + '/vercel';
  $('#setup-link').textContent = t('서버 만들기', 'Create a server');
  $('.lang').href = '#' + t('en', 'ko') + '/' + page.id;
  $('.lang').textContent = t('English', '한국어');
  $('.lang').lang = t('en', 'ko');
  contents();
  expandMenu(false);
  main.innerHTML =
    '<div class="crumb"><span>' +
    page.group +
    '</span><button id="share">' +
    t('링크 복사', 'Copy link') +
    '</button></div>' +
    (page.id === 'overview'
      ? overview()
      : '<h1>' +
        page.title +
        '</h1>' +
        progress() +
        '<article>' +
        page.html +
        '</article>' +
        trails()) +
    '<footer><p>' +
    t(
      '안내 전용 페이지입니다. 비밀번호나 인증 키를 공유하지 마세요.',
      'Guide only. Never share passwords or keys.',
    ) +
    '</p><p>' +
    t('버전 ', 'Version ') +
    data.version +
    '<a href="' +
    repository +
    '">GitHub</a><a href="' +
    repository +
    '/blob/main/LICENSE">' +
    t('MIT 라이선스', 'MIT license') +
    '</a>' +
    link('help', t('문제 해결', 'Troubleshooting')) +
    '</p></footer>';
  if (page.id !== 'overview') {
    setupTools();
    sections();
  }
  tables();
  copyButtons();
  const current = nav.querySelector('[aria-current]');
  if (current.offsetTop + 48 > nav.scrollTop + nav.clientHeight) nav.scrollTop = current.offsetTop;
  $('#share').onclick = () =>
    copy(
      $('#share'),
      location.protocol === 'file:'
        ? 'https://chaeho95.github.io/naver-mail-kit/#' + lang + '/' + page.id
        : location.origin + location.pathname + '#' + lang + '/' + page.id,
    );
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
}

async function copy(button, str) {
  const label = button.textContent;
  button.setAttribute('aria-live', 'polite');
  try {
    await navigator.clipboard.writeText(str);
    button.textContent = t('복사됨', 'Copied');
  } catch {
    button.textContent = t('직접 선택해 복사하세요', 'Select and copy manually');
  }
  setTimeout(() => (button.textContent = label), 2000);
}
menu.onclick = () => expandMenu(!nav.classList.contains('open'));
nav.onclick = (e) => {
  if (e.target.closest('a')) expandMenu(false);
};
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {
    expandMenu(false);
    menu.focus();
  }
});
$('.skip').onclick = (e) => {
  e.preventDefault();
  expandMenu(false);
  main.focus();
};
window.addEventListener('hashchange', render);
render();
