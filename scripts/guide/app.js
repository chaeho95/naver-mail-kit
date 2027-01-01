const data = {};
const $ = (s) => document.querySelector(s),
  main = $('main'),
  nav = $('nav'),
  menu = $('#menu');
let lang, pages, page;
const t = (ko, en) => (lang === 'ko' ? ko : en);
const link = (id, text, label) =>
  '<a href="#' +
  lang +
  '/' +
  id +
  '"' +
  (label ? ' aria-label="' + label + '"' : '') +
  '>' +
  text +
  '</a>';
const byId = (id) => pages.find((p) => p.id === id);
function jump(ids) {
  return (
    '<div class="jump">' + ids.map((id) => link(id, byId(id).title + ' →')).join('') + '</div>'
  );
}
function overview() {
  const apps = pages.filter((p) => p.id.endsWith('-web'));
  return (
    '<div class="hero"><h1>' +
    page.title +
    '</h1><p>' +
    t(
      '“최근 메일을 업무, 배송, 광고로 나눠 줘.” 평소 쓰는 AI에 이렇게 요청해 보세요.',
      '“Group recent emails into work, deliveries and promotions.” Try asking the AI you already use.',
    ) +
    '</p></div><h2>' +
    t('어떤 AI를 쓰시나요?', 'Which AI do you use?') +
    '</h2>' +
    '<div class="systems">' +
    apps
      .map(({ id, title }) =>
        link(
          id,
          '<b>' + title + '</b><span>' + t('연결 방법 보기', 'How to connect') + '</span>',
          title,
        ),
      )
      .join('') +
    '</div>' +
    '<h2>' +
    t('처음 연결할 때', 'First steps') +
    '</h2><ol><li>' +
    t(
      '위에서 내 AI를 선택해 계정에 연결 메뉴가 있는지 확인하세요.',
      'Choose your AI above and check that your account can add a connector.',
    ) +
    '</li><li>' +
    link('security', t('요금제와 추가 비용', 'Check plans and possible charges')) +
    t(
      '을 확인하세요. 예상보다 적게 사용해도 요금이 발생할 수 있습니다.',
      '. Even a smaller job than estimated can cost money.',
    ) +
    '</li><li>' +
    link(
      'vercel',
      t(
        'Vercel에서 비공개 저장소와 서버를 만드세요',
        'Create a private repository and deploy on Vercel',
      ),
    ) +
    t(
      '. ‘설치용 값 만들기’는 내 Vercel 프로젝트의 Domains에 표시된 Production 주소에서 찾을 수 있습니다.',
      '. Find Generate setup values at the Production URL under Domains in your Vercel project.',
    ) +
    '</li><li>' +
    link(
      'naver',
      t('네이버 메일을 연결하고 패스키를 만드세요', 'Connect Naver Mail and create a passkey'),
    ) +
    '.</li><li>' +
    link(
      'oauth',
      t('AI에 서버 주소를 등록하고 권한을 선택', 'Connect your AI and choose permissions'),
    ) +
    t('한 뒤 ', ', then ') +
    link('practice', t('메일함 목록을 확인', 'check your folders')) +
    t('하세요.', '.') +
    '</li></ol><h2>' +
    t('대화를 닫아도 계속 정리하기', 'Keep sorting after closing the chat') +
    '</h2><p>' +
    link('practice', t('AI에 전체 정리를 한 번 요청', 'Ask your AI for one plan')) +
    t(
      '하세요. 처음에는 받은메일함만 원본으로 지정하고, 옮길 폴더와 범위를 내 서버에서 확인한 뒤 승인하세요. ‘정리 중’이 보이면 창을 닫아도 됩니다. ',
      '. Start with the inbox only. Check the source and destination on your server before approving. Once you see “Running”, you can close the window. ',
    ) +
    link('security', t('비용과 예상 사용량 확인', 'Check costs and usage estimates')) +
    '</p><div class="notice"><span>' +
    t(
      '이 프로젝트는 공용 MCP 서버나 접속 주소를 제공하지 않습니다. GitHub Pages에는 사용 방법만 안내합니다. 기본 설정에서는 이동, 읽음 변경, 발송 요청을 15분 안에 ',
      'This project does not provide a hosted MCP server. GitHub Pages only hosts this guide. By default, moves, read status changes and sending need ',
    ) +
    link('approval', t('내 서버에서 승인', 'your approval on your own site')) +
    t(
      '해야 실행됩니다. 자동 승인은 연결마다 허용 범위를 따로 정하세요.',
      ' within 15 minutes. Set optional automatic approval rules for each connection.',
    ) +
    '</span></div>'
  );
}
function article() {
  return '<h1>' + page.title + '</h1><article>' + page.html + '</article>';
}
function valueRow(label, value) {
  const row = document.createElement('div');
  row.className = 'value-row';
  const title = document.createElement('b'),
    code = document.createElement('code'),
    button = document.createElement('button');
  title.textContent = label;
  code.textContent = value;
  button.textContent = t('복사', 'Copy');
  button.setAttribute('aria-label', label + t(' 복사', ' copy'));
  button.onclick = () => copy(button, value);
  row.append(title, code, button);
  return row;
}
function setupTools() {
  const article = main.querySelector('article');
  if (!article) return;
  if (
    data.host &&
    location.origin === 'https://' + data.host &&
    (page.id === 'vercel' || page.id === 'oauth' || page.id.endsWith('-web'))
  ) {
    const target = page.id === 'vercel' ? article.querySelectorAll('h2')[1] : null;
    const rows = [
      valueRow(t('내 MCP 주소', 'My MCP URL'), location.origin + '/api/agent-mcp'),
      valueRow('NMAIL_HOST', data.host),
    ];
    if (target) target.after(...rows);
    else article.prepend(...rows);
  }
}

function expandMenu(show) {
  nav.classList.toggle('open', show);
  menu.setAttribute('aria-expanded', String(show));
  menu.textContent = show ? t('닫기', 'Close') : t('목차', 'Menu');
  if (show) nav.querySelector('[aria-current]').focus();
}
function render() {
  const [, language, id] = location.hash.match(/^#(ko|en)\/([a-z-]+)$/) || [];
  lang = language || 'ko';
  pages = data[lang];
  page = byId(id) || pages[0];
  document.documentElement.lang = lang;
  document.title = page.title + ' | Naver Mail MCP';
  $('.brand').href = '#' + lang + '/overview';
  $('#setup-link').href = '#' + lang + '/vercel';
  $('.lang').href = '#' + t('en', 'ko') + '/' + page.id;
  $('.lang').textContent = t('English', '한국어');
  nav.setAttribute('aria-label', t('목차', 'Contents'));
  expandMenu(false);
  nav.innerHTML = pages
    .map(
      (p, i) =>
        (p.group === pages[i - 1]?.group ? '' : '<h2>' + p.group + '</h2>') + link(p.id, p.title),
    )
    .join('');
  const current = nav.querySelectorAll('a')[pages.indexOf(page)];
  current.setAttribute('aria-current', 'page');
  if (
    current.offsetTop < nav.scrollTop ||
    current.offsetTop + 48 > nav.scrollTop + nav.clientHeight
  )
    nav.scrollTop = Math.max(0, current.offsetTop - 95);
  const back = page.back;
  const crumb =
    '<div class="crumb"><span>' +
    page.group +
    ' &nbsp; / &nbsp; ' +
    data.version +
    '</span><button id="share">' +
    t('링크 복사', 'Copy link') +
    '</button></div>';
  const trails =
    page.id === 'vercel'
      ? jump(['naver', 'security'])
      : '<div class="trails">' +
        link(back, '<small>← ' + t('돌아가기', 'Back to') + '</small>' + byId(back).title) +
        link(page.next, '<small>' + t('다음', 'Next') + ' →</small>' + byId(page.next).title) +
        '</div>';
  main.innerHTML =
    crumb +
    (page.id === 'overview' ? overview() : article() + trails) +
    '<footer>' +
    t(
      '안내 전용 페이지입니다. 비밀번호나 인증 키를 공유하지 마세요.',
      'Guide only. Never share passwords or keys.',
    ) +
    ' &nbsp; <a href="https://github.com/chaeho95/naver-mail-kit">GitHub ↗</a> &nbsp; ' +
    '<a href="https://github.com/chaeho95/naver-mail-kit/blob/main/LICENSE">' +
    t('MIT 라이선스', 'MIT license') +
    '</a> &nbsp; ' +
    link('help', t('도움말', 'Help')) +
    '</footer>';
  setupTools();

  for (const table of main.querySelectorAll('table')) {
    const div = document.createElement('div');
    div.className = 'table';
    div.tabIndex = 0;
    table.replaceWith(div);
    div.append(table);
  }
  if (['practice', 'naver', 'approval'].includes(page.id)) {
    for (const prompt of main.querySelectorAll('blockquote p:only-child')) {
      const str = prompt.textContent.trim();
      const btn = document.createElement('button');
      btn.textContent = t('요청 문장 복사', 'Copy prompt');
      btn.onclick = () => copy(btn, str);
      prompt.after(btn);
    }
  }
  for (const code of main.querySelectorAll('pre code')) {
    const str = code.textContent.trim();
    if (
      !code.matches('.language-sh,.language-bash,.language-powershell,.language-cmd') ||
      str.startsWith('# npm ') ||
      str.includes('VERSION')
    )
      continue;
    const btn = document.createElement('button');
    btn.textContent = t('명령 복사', 'Copy command');
    btn.onclick = () => copy(btn, str);
    code.before(btn);
  }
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
async function copy(btn, str) {
  const label = btn.textContent;
  btn.setAttribute('aria-live', 'polite');
  try {
    await navigator.clipboard.writeText(str);
    btn.textContent = t('복사됨', 'Copied');
  } catch {
    btn.textContent = t('직접 선택해 복사하세요', 'Select and copy manually');
  }
  setTimeout(() => (btn.textContent = label), 2000);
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
