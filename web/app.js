import { firstRun } from './first-run.js';

const { document, location, navigator, PublicKeyCredential } = globalThis;
const byId = (id) => document.getElementById(id);
const screen = byId('screen');
const language = byId('language');
const consentId = new URL(location.href).searchParams.get('consent');
let english = false;
let busy = false;
let current;
let lockTimer;
const sessionLimit = 15 * 60_000;
const itemTimers = new Set();
const t = (ko, en) => (english ? en : ko);
const guide = (id) => 'https://chaeho95.github.io/naver-mail-kit/#' + t('ko/', 'en/') + id;

function tag(name, ...children) {
  const el = document.createElement(name);
  el.append(...children.filter(Boolean));
  return el;
}

function styled(name, className, ...children) {
  const el = tag(name, ...children);
  el.className = className;
  return el;
}

function link(route, text) {
  const a = tag('a', text + ' ↗');
  a.href = guide(route);
  a.target = '_blank';
  a.rel = 'noreferrer';
  return a;
}

function button(text, action, kind = 'secondary') {
  const el = styled('button', kind, text);
  el.type = 'button';
  el.onclick = () => run(action);
  return el;
}

const row = (...children) => styled('div', 'row', ...children);
const notice = (text) => styled('p', 'notice', text);
const badge = (text) => styled('span', 'step', text);
const check = () => Object.assign(tag('input'), { type: 'checkbox' });
const home = () => {
  location.replace('/');
};
const done = (msg) => {
  byId('status').textContent = msg;
};

function clearTimers() {
  itemTimers.forEach(clearTimeout);
  itemTimers.clear();
}

// Clear private details both on local expiry and when another device revokes the session.
function lockScreen() {
  clearTimeout(lockTimer);
  lockTimer = undefined;
  done('');
  byId('error').textContent = '';
  show(login);
}

function clearAfter(lifetime) {
  clearTimeout(lockTimer);
  const expire = () => {
    if (busy) {
      lockTimer = setTimeout(expire, 500);
      return;
    }
    lockScreen();
  };
  lockTimer = setTimeout(expire, Math.min(sessionLimit, Math.max(0, lifetime)));
}

function page(title, kicker, ...children) {
  const heading = tag('h1', title);
  heading.tabIndex = -1;
  screen.replaceChildren(...[kicker, heading, ...children].filter(Boolean));
  document.title = title + ' | Naver Mail MCP';
  heading.focus();
}

function show(render) {
  clearTimers();
  current = render;
  document.documentElement.lang = t('ko', 'en');
  language.lang = t('en', 'ko');
  language.textContent = t('English', '한국어');
  byId('guide').href = guide('help');
  byId('guide').textContent = t('도움말 ↗', 'Help ↗');
  byId('server').textContent = location.host;
  render();
}

language.onclick = () => {
  if (busy || !current) return;
  // Keep the current form in memory only. Never persist passwords or recovery codes.
  const values = [...screen.querySelectorAll('input')].map((i) => i.value);
  english = !english;
  byId('error').textContent = '';
  done('');
  if (screen.querySelector('details') || current === startScreen) {
    show(startScreen);
    return run(load);
  }
  show(current);
  screen.querySelectorAll('input').forEach((i, n) => {
    if (i.type !== 'checkbox') i.value = values[n];
  });
};

async function api(action, fields = {}) {
  const res = await fetch('/api/owner', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    mode: 'same-origin',
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    body: JSON.stringify({ action, ...fields }),
  });
  const json = await res.json();
  if (!res.ok) throw Error(json.error);
  return json;
}

function errorText(key) {
  switch (key) {
    case 'storage':
      return t(
        '저장소에 연결하지 못했습니다. Vercel의 저장소 연결과 암호화 키를 확인하세요.',
        'Check the storage connection and encryption key in Vercel.',
      );
    case 'configuration':
    case 'unconfigured':
      return t(
        'Vercel 설정을 확인한 뒤 다시 배포하세요.',
        'Check the Vercel configuration and redeploy.',
      );
    case 'invalid_setup':
      return t('Vercel에 저장한 설치 코드를 확인하세요.', 'Check the setup code saved in Vercel.');
    case 'invalid_account':
      return t(
        '네이버 메일 주소와 앱 비밀번호를 확인하세요.',
        'Check the Naver address and app password.',
      );
    case 'imap_failed':
      return t(
        'IMAP에 연결하지 못했습니다. 네이버 메일의 IMAP 사용 설정과 앱 비밀번호를 확인하세요.',
        'Cannot connect over IMAP. Check IMAP access and the Naver app password.',
      );
    case 'mail_failed':
      return t(
        '인증 메일을 보내지 못했습니다. SMTP 사용 설정과 앱 비밀번호를 확인하세요.',
        'Could not send the code. Check SMTP access and your app password.',
      );
    case 'cooldown':
      return t(
        '1분 뒤에 다시 시도하세요. 15분에 5번, 24시간에 10번까지 요청할 수 있습니다.',
        'Wait at least a minute. Limits are 5 requests in 15 minutes and 10 in 24 hours.',
      );
    case 'busy':
    case 'rate_limit':
      return t(
        '요청이 많습니다. 잠시 기다린 뒤 다시 시도하세요.',
        'Too many requests. Wait before trying again.',
      );
    case 'invalid_code':
      return t(
        '가장 최근에 받은 인증번호를 확인하세요. 만료됐다면 다시 받으세요.',
        'Check the latest code. Request a new one if it expired.',
      );
    case 'invalid_recovery':
      return t('보관한 복구 코드를 확인하세요.', 'Check your saved recovery code.');
    case 'NotAllowedError':
    case 'AbortError':
      return t(
        '인증이 취소되었거나 시간이 지났습니다. 다시 시도하세요.',
        'The prompt was canceled or timed out. Try again.',
      );
    case 'passkey_failed':
    case 'InvalidStateError':
    case 'NotSupportedError':
    case 'SecurityError':
      return t(
        '이 주소에 등록한 패스키와 기기 화면 잠금을 확인하세요. 최신 브라우저에서 직접 열어 주세요.',
        'Check the passkey for this address and your screen lock. Open in an up-to-date browser.',
      );
    case 'consent_expired':
      return t(
        '연결 요청이 만료되었거나 처리되었습니다. AI에서 새 연결을 시작하세요.',
        'This request expired or was already handled. Start a new connection from your AI.',
      );
    case 'invalid_scope':
      return t(
        'AI에서 해당 권한을 요청하지 않았습니다. AI에서 다시 연결하세요.',
        'The AI did not request this permission. Reconnect from your AI.',
      );
    case 'connection_limit':
      return t('사용하지 않는 AI 연결을 먼저 해제하세요.', 'Disconnect an unused AI first.');
    case 'no_rules':
      return t('허용할 작업을 한 가지 이상 입력하세요.', 'Enter at least one rule.');
    case 'invalid_move':
      return t(
        '현재 폴더와 대상 폴더에 서로 다른 이름을 입력하세요.',
        'Enter two different names for the source and destination folders.',
      );
    case 'invalid_policy':
      return t(
        '폴더와 주소가 정확한지 확인하세요. 중복이나 와일드카드는 허용되지 않습니다. 목록이 길다면 항목을 줄여 보세요.',
        'Check the folder names and recipients. Remove duplicates and wildcards. Shorten long lists.',
      );
    case 'sort_rate_limit':
      return t(
        '요청이 많습니다. 1분 후 ‘진행 상황 확인’을 눌러 현재 상태부터 확인하세요.',
        'Too many requests. Wait a minute, then use Check progress to verify the current status.',
      );
    case 'sort_changed':
      return t(
        '정리 요청이 만료됐거나 상태가 달라졌습니다. ‘진행 상황 확인’을 눌러 최신 상태를 확인하세요.',
        'This request expired or changed. Use Check progress for the latest status.',
      );
    case 'sort_unknown':
      return t(
        '정리 상태를 확인하지 못했습니다. 요청을 반복하지 말고 ‘진행 상황 확인’을 눌러 주세요.',
        'Could not verify the sorting status. Use Check progress before making another request.',
      );
    case 'recent_login':
      return t(
        '자동 승인을 켜려면 패스키로 다시 로그인하세요.',
        'Sign in again with your passkey to enable automatic approval.',
      );
    case 'expired':
    case 'unauthorized':
    case 'already_setup':
      return t(
        '요청이나 세션이 끝났습니다. 새로고침해 현재 상태를 확인하세요.',
        'The request or session ended. Reload to check its status.',
      );
    case 'preview_required':
      return t(
        '작업이 실행되지 않았습니다. 새로고침 후 내용을 다시 확인하세요.',
        'Nothing ran. Refresh and review the details again.',
      );
    case 'changed':
      return t(
        '메일 목록이 달라져 전체 내용을 확인할 수 없습니다. 이 요청을 거절한 뒤 AI에 목록을 다시 확인해 달라고 하세요.',
        'The mailbox changed and the full set could not be verified. Reject this request and ask your AI to review the list again.',
      );
    case 'uncertain':
      return t(
        '결과를 확인할 수 없습니다. 다시 실행하지 말고 네이버 메일에서 직접 확인하세요.',
        'The outcome is unknown. Do not retry. Check Naver Mail directly.',
      );
    default:
      return t(
        '처리 결과를 확인하지 못했습니다. 메일 작업은 다시 실행하기 전에 네이버 메일에서 확인하세요.',
        'Could not verify the result. Check Naver Mail before repeating a mail action.',
      );
  }
}

async function run(action) {
  if (busy) return;
  busy = true;
  screen.setAttribute('aria-busy', 'true');
  const buttons = document.querySelectorAll('button:enabled');
  for (const button of buttons) button.disabled = true;
  const error = byId('error');
  error.textContent = '';
  const progress = t('확인하고 있습니다…', 'Working…');
  done(progress);
  try {
    await action();
  } catch (e) {
    const key = e.name === 'Error' ? e.message : e.name;
    if (key === 'unauthorized' && (consentId || lockTimer !== undefined)) {
      lockScreen();
      error.textContent = t('패스키로 다시 본인을 확인하세요.', 'Sign in with your passkey again.');
      error.focus();
      return;
    }
    error.replaceChildren(errorText(key));
    if (['configuration', 'storage'].includes(key))
      error.append(' ', link('vercel', t('배포 가이드', 'Deployment guide')));
    if (['expired', 'unauthorized', 'connection_limit', 'consent_expired'].includes(key))
      error.append(' ', button(t('홈으로', 'Home'), home));
    error.focus();
  } finally {
    if (byId('status').textContent === progress) done('');
    for (const button of buttons) button.disabled = false;
    screen.removeAttribute('aria-busy');
    busy = false;
  }
}

function field(label, name, type, attrs = {}) {
  const input = Object.assign(tag('input'), {
    name,
    type,
    required: true,
    autocomplete: 'off',
    maxLength: 256,
    spellcheck: false,
    autocapitalize: 'none',
    ...attrs,
  });
  return tag('label', label, input);
}

function form(text, handler, ...items) {
  const el = tag('form', ...items, tag('button', text));
  el.method = 'post';
  el.onsubmit = (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(el));
    run(() => handler(data));
  };
  return el;
}

// Browsers with WebAuthn JSON support perform base64url conversion natively.
async function passkey(enroll, afterSignIn = load) {
  const type = enroll ? 'enroll' : 'login';
  if (
    !PublicKeyCredential?.parseCreationOptionsFromJSON ||
    !PublicKeyCredential.parseRequestOptionsFromJSON
  )
    throw Error('passkey_failed');
  const options = await api(type + 'Options');
  const result = enroll
    ? await navigator.credentials.create({
        publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(options),
      })
    : await navigator.credentials.get({
        publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(options),
      });
  if (!result?.toJSON) throw Error('passkey_failed');
  const response = await api(type, { response: result.toJSON() });
  if (enroll) {
    clearAfter(sessionLimit);
    show(() => recovery(response.recovery, response.notice));
  } else await afterSignIn();
}

async function logout() {
  await api('logout');
  home();
}

function setup() {
  page(
    t('네이버 메일 연결하기', 'Connect Naver Mail'),
    badge(t('1 / 3  계정 등록', '1 / 3  Account')),
    tag(
      'p',
      t(
        '내가 배포한 주소인지 주소창에서 확인하세요. 본인 메일로 인증번호를 보냅니다.',
        'Check that the address bar shows your own deployment. A code will go to your inbox.',
      ),
    ),
    form(
      t('인증번호 받기', 'Send code'),
      async (data) => {
        await api('setup', data);
        show(verify);
      },
      field(
        t('설치 코드 (NMAIL_SETUP_CODE)', 'Setup code (NMAIL_SETUP_CODE)'),
        'setup',
        'password',
        {
          pattern: '[0-9a-f]{64}',
          title: t('숫자와 영문 소문자 a~f로 된 64자', '64 lowercase hex characters'),
        },
      ),
      field(
        t('네이버 이메일 주소 (@naver.com)', 'Naver email address (@naver.com)'),
        'email',
        'email',
      ),
      field(t('네이버 애플리케이션 비밀번호', 'Naver app password'), 'password', 'password'),
      link('naver', t('네이버 앱 비밀번호 만드는 법', 'How to create an app password')),
    ),
    link('vercel', t('설치 코드는 어디서 찾나요?', 'Where is my setup code?')),
  );
}

function verify() {
  page(
    t('이메일을 확인하세요', 'Check your inbox'),
    badge(t('2 / 3  이메일 확인', '2 / 3  Email verification')),
    tag(
      'p',
      t(
        '네이버 메일로 받은 숫자 6자리를 5분 안에 입력하세요. 5번까지 시도할 수 있습니다.',
        'Enter the six digits from your Naver inbox within 5 minutes. You have 5 attempts.',
      ),
    ),
    form(
      t('인증번호 확인', 'Verify code'),
      async (data) => {
        await api('verify', data);
        show(enroll);
      },
      field(t('인증번호', 'Verification code'), 'code', 'text', {
        maxLength: 6,
        inputMode: 'numeric',
        pattern: '[0-9]{6}',
        autocomplete: 'one-time-code',
      }),
    ),
    row(
      button(t('1분 뒤 다시 받기', 'Resend after 1 minute'), async () => {
        await api('resend');
        show(verify);
        done(t('새 인증번호를 보냈습니다.', 'A new code was sent.'));
      }),
      button(t('처음부터 다시 설정', 'Start over'), logout),
    ),
  );
}

function enroll() {
  page(
    t('패스키 등록하기', 'Create your passkey'),
    badge(t('마지막 단계', 'Last step')),
    tag(
      'p',
      t(
        '다음부터는 지문, 얼굴 또는 기기 PIN으로 로그인합니다. 기기의 안내에 따라 패스키를 보관하세요.',
        'Sign in next time with your fingerprint, face or device PIN. Follow the prompt to save your passkey.',
      ),
    ),
    button(t('패스키 만들기', 'Create passkey'), () => passkey(true), 'primary'),
  );
}

function confirmation(delivery) {
  if (delivery === 'sent')
    return tag(
      'p',
      t(
        '네이버 발송 서버가 확인 메일을 접수했습니다. 받은메일함을 확인하세요.',
        'Naver’s mail server accepted the confirmation email. Check your inbox.',
      ),
    );
  if (delivery === 'limited')
    return tag(
      'p',
      t(
        '발송 한도에 도달해 확인 메일을 보내지 않았습니다. 등록은 완료되어 계속할 수 있습니다.',
        'The email limit was reached. No confirmation was sent. Registration is complete and you can continue.',
      ),
    );
  return tag(
    'p',
    t(
      '확인 메일 발송 여부를 확인할 수 없습니다. 등록은 완료되어 계속할 수 있습니다.',
      'We could not confirm the email was sent. Registration is complete and you can continue.',
    ),
  );
}

function recovery(secret, delivery) {
  const saved = check();
  saved.required = true;
  page(
    t('복구 코드를 보관하세요', 'Save your recovery code'),
    badge(t('패스키 등록 완료', 'Passkey created')),
    confirmation(delivery),
    notice(
      t(
        '한 번만 표시됩니다. 패스키를 잃어버리면 이 코드가 필요합니다. AI나 메일에 보내지 말고 안전한 곳에 따로 보관하세요.',
        'Shown only once. Keep it offline in case you lose your passkey. Never share it with an AI or by email.',
      ),
    ),
    tag('code', secret),
    form(
      t('계속하기', 'Continue'),
      load,
      tag(
        'label',
        saved,
        t('복구 코드를 따로 보관했습니다.', 'I saved the recovery code separately.'),
      ),
    ),
  );
}

function login() {
  page(
    t('패스키로 로그인하세요', 'Sign in with a passkey'),
    badge(t('내 서버', 'Personal server')),
    tag(
      'p',
      consentId
        ? t(
            '직접 AI에서 시작한 연결인지 확인하세요. 로그인한 후 요청 권한을 검토할 수 있습니다.',
            'Only continue if you started the connection in your AI. Review permissions after sign-in.',
          )
        : t(
            'AI 연결과 대기 중인 메일 작업을 확인합니다.',
            'Manage AI connections and review mail requests.',
          ),
    ),
    button(t('패스키로 로그인', 'Sign in with passkey'), () => passkey(false), 'primary'),
    button(t('패스키를 잃어버렸어요', 'I lost my passkey'), () => show(recover)),
  );
}

function recover() {
  page(
    t('패스키 다시 등록하기', 'Replace your passkey'),
    badge(t('계정 복구', 'Account recovery')),
    notice(
      t(
        '복구하면 기존 연결과 세션이 해제됩니다. 새 패스키를 등록한 뒤 AI를 다시 연결하세요.',
        'Recovery revokes existing connections and sessions. Create a new passkey and reconnect your AI.',
      ),
    ),
    form(
      t('복구 코드 확인', 'Verify recovery code'),
      async (data) => {
        await api('recover', data);
        show(enroll);
      },
      field(t('저장한 복구 코드', 'Saved recovery code'), 'code', 'password'),
    ),
    button(t('로그인으로 돌아가기', 'Back to sign in'), () => show(login)),
  );
}

const readAccess = () =>
  t(
    '메일함 이름과 건수, 제목, 본문 일부를 AI에 전달합니다.',
    'Your AI can receive folder names, counts, subjects and message excerpts.',
  );
const prepareAccess = () =>
  t('이동, 읽음 변경, 발송 요청', 'Request moves, read status changes and sends');

function consent(email, { client, redirect, scopes }) {
  const prepare = check();
  const optional = scopes.includes('mail:prepare');
  async function decision(allow) {
    const result = await api(
      allow ? 'allow' : 'deny',
      allow ? { id: consentId, prepare: optional && prepare.checked } : { id: consentId },
    );
    const target = new URL(result.redirect);
    const expected = new URL(redirect);
    if (
      target.protocol !== 'https:' ||
      target.origin !== expected.origin ||
      target.pathname !== expected.pathname ||
      target.username ||
      target.password ||
      target.hash
    )
      throw Error('consent_expired');
    location.replace(target.href);
  }
  page(
    t(client + '에 메일을 연결할까요?', 'Connect your mail to ' + client + '?'),
    badge(email),
    notice(
      t(
        '직접 이 AI에서 연결을 시작한 경우에만 허용하세요. 모르는 요청은 거절하세요.',
        'Only allow a connection you started in this AI. Deny unexpected requests.',
      ),
    ),
    tag(
      'section',
      tag('h2', t('메일 조회 (필수)', 'Mail access (required)')),
      tag('p', readAccess()),
      optional && tag('label', prepare, prepareAccess() + t(' (선택)', ' (optional)')),
      optional &&
        tag(
          'p',
          t(
            '처음에는 이 서버에서 직접 승인합니다. 연결한 뒤 원하는 작업에만 자동 승인을 켤 수 있습니다.',
            'You review requests here by default. After connecting, you can enable automatic approval for specific actions.',
          ),
        ),
      tag('p', t('연결 후 돌아갈 주소', 'Return address')),
      tag('code', redirect),
    ),
    row(
      button(t('거절', 'Deny'), () => decision(false)),
      button(t('연결 허용', 'Allow connection'), () => decision(true), 'primary'),
    ),
  );
}

const formatNumber = (n) => n.toLocaleString(t('ko-KR', 'en-US'));
const timestamp = (ms) =>
  new Date(ms).toLocaleString(t('ko-KR', 'en-US'), {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
const clientName = ({ client, id }) => client + ' #' + id.slice(-6);
const limitText = (n) =>
  t(formatNumber(n) + '건', formatNumber(n) + (n === 1 ? ' action' : ' actions'));

function usagePanel(usage) {
  const panel = tag('section', tag('h2', t('이달의 저장소 사용량', 'Monthly storage usage')));
  if (!Number.isSafeInteger(usage?.commands) || usage.commands < 0) {
    panel.append(
      tag(
        'p',
        t(
          '지금은 사용량을 확인할 수 없습니다. Upstash에서 확인하세요.',
          'Usage is unavailable. Check Upstash.',
        ),
      ),
    );
    return panel;
  }
  const free = 500000;
  const count = usage.commands;
  const meter = tag('progress');
  meter.max = free;
  meter.value = Math.min(count, free);
  meter.setAttribute(
    'aria-label',
    t('Redis Free 기준 예상 사용률', 'Estimated usage relative to Redis Free'),
  );
  panel.append(
    row(
      tag(
        'strong',
        t(
          '약 ' + formatNumber(count) + ' / 500,000회',
          'About ' + formatNumber(count) + ' of 500,000 commands',
        ),
      ),
      badge(usage.month + ' UTC'),
    ),
    meter,
    tag(
      'p',
      t(
        '이 서버가 추정한 Redis 명령 수입니다. 50만 회는 Free 플랜의 비교 기준입니다. 다른 앱의 사용량은 빠져 있습니다. 실제 요금제와 청구액은 서비스에서 확인하세요.',
        'Estimated Redis commands for this server only. The 500,000 reference is for the Free plan. Check your actual plan and charges with the provider.',
      ),
    ),
    count >= free * 0.8
      ? notice(
          t(
            '이 서버의 추정치가 Free 기준의 80% 이상입니다. 한도를 넘으면 메일 작업과 보안 알림이 중단될 수 있습니다. 대량 작업 전에 Upstash에서 실제 사용량을 확인하세요.',
            'Estimated usage has reached at least 80% of the Free plan reference. Mail actions and security alerts may stop at the limit. Check usage in Upstash before a large job.',
          ),
        )
      : '',
    link('security', t('비용과 한도 확인', 'Check costs and limits')),
  );
  return panel;
}

function ruleFields(title, columns, entries, addText) {
  const group = tag('fieldset', tag('legend', title));
  const list = styled('div', 'rules');
  const add = button(addText, () => {
    if (entries.length >= 10) return;
    entries.push({});
    draw();
    list.lastChild.querySelector('input').focus();
  });
  function draw() {
    list.replaceChildren(
      ...entries.map((entry, index) => {
        const controls = columns.map(([key, label, type]) =>
          field(label, key + index, type, {
            required: false,
            value: entry[key] ?? '',
            autocapitalize: 'off',
            oninput(event) {
              entry[key] = event.target.value;
            },
          }),
        );
        const remove = button(t('삭제', 'Remove'), () => {
          entries.splice(index, 1);
          draw();
          list.children[Math.min(index, entries.length - 1)].querySelector('input').focus();
        });
        remove.setAttribute(
          'aria-label',
          t(title + ' ' + (index + 1) + '번 삭제', 'Remove ' + title + ' ' + (index + 1)),
        );
        return styled('div', 'rule', ...controls, entries.length > 1 && remove);
      }),
    );
    add.hidden = entries.length >= 10;
  }
  draw();
  group.append(list, add);
  return group;
}

function policyEditor(connection) {
  const { id, policy } = connection;
  const present = (values) => (values?.length ? values : [{}]);
  const moves = present(policy?.moves.map(({ from, to }) => ({ from, to })));
  const read = present(policy?.read.map((folder) => ({ folder })));
  const send = present(policy?.send.map((email) => ({ email })));
  const name = clientName(connection);
  async function save(values) {
    const { max, hours } = values;
    const config = {
      moves: moves
        .map((_, i) => ({ from: values['from' + i].trim(), to: values['to' + i].trim() }))
        .filter((m) => m.from || m.to),
      read: read.map((_, i) => values['folder' + i].trim()).filter(Boolean),
      send: send.map((_, i) => values['email' + i].trim()).filter(Boolean),
      max: Number(max),
      hours: Number(hours),
    };
    if (!config.moves.length && !config.read.length && !config.send.length) throw Error('no_rules');
    if (config.moves.some((m) => !m.from || !m.to || m.from.toLowerCase() === m.to.toLowerCase()))
      throw Error('invalid_move');
    if (
      [...config.moves.flatMap((m) => [m.from, m.to]), ...config.read, ...config.send].some(
        (value) => /[*?]/u.test(value),
      ) ||
      new TextEncoder().encode(JSON.stringify(config)).length > 4096
    )
      throw Error('invalid_policy');
    const warning = t(
      name +
        '에 ' +
        hours +
        '시간 동안 최대 ' +
        limitText(config.max) +
        '의 자동 실행을 허용할까요? 메일 속 지시로도 AI가 잘못 요청할 수 있습니다.',
      'Allow ' +
        name +
        ' to run up to ' +
        limitText(config.max) +
        ' over ' +
        hours +
        ' h? Instructions in mail can mislead your AI.',
    );
    const destinations = t(
      '자동 발송을 허용할 주소',
      'Recipients who can receive mail automatically',
    );
    if (
      !globalThis.confirm(
        warning + (config.send.length ? '\n\n' + destinations + '\n' + config.send.join('\n') : ''),
      )
    )
      return;
    try {
      await api('policy', { id, policy: config });
    } catch (e) {
      if (e.message !== 'recent_login') throw e;
      const prompt = byId('error');
      prompt.replaceChildren(
        errorText(e.message),
        ' ',
        button(t('패스키로 다시 로그인', 'Sign in again with passkey'), async () => {
          await passkey(false, () => {
            clearAfter(sessionLimit);
            done(
              t(
                '로그인했습니다. 승인 범위를 다시 확인한 뒤 설정을 저장하세요.',
                'Signed in. Review and submit your settings again.',
              ),
            );
          });
        }),
      );
      prompt.focus();
      return;
    }
    await load();
    done(t('자동 승인을 켰습니다.', 'Automatic approval is on.'));
  }
  show(() =>
    page(
      t('자동 승인 설정', 'Set up automatic approval'),
      badge(name),
      notice(
        t(
          'AI가 메일 내용에 속아 잘못된 요청을 할 수 있습니다. 허용한 작업은 추가 확인 없이 실행됩니다. 신뢰하는 폴더와 받는 사람만 입력하세요.',
          'Messages can mislead an AI. Allowed actions can run without further confirmation. Enter only trusted folders and recipients.',
        ),
      ),
      policy &&
        tag(
          'p',
          t(
            '다시 저장하면 기존 범위가 교체되고 허용 시간과 처리 건수가 새로 시작됩니다.',
            'Saving replaces the previous rules and starts a new time and action allowance.',
          ),
        ),
      tag(
        'p',
        t(
          '허용할 항목만 채우세요. 폴더 이름과 이메일 주소는 정확히 입력하세요. 항목별로 10개까지 등록할 수 있습니다.',
          'Leave permissions blank to keep them off. Use exact folder names and addresses. Add up to ten rules per action.',
        ),
      ),
      form(
        t('자동 승인 켜기', 'Enable automatic approval'),
        save,
        ruleFields(
          t('이동할 폴더', 'Move mail'),
          [
            ['from', t('현재 폴더', 'From folder'), 'text'],
            ['to', t('대상 폴더', 'To folder'), 'text'],
          ],
          moves,
          t('이동 경로 추가', 'Add a move rule'),
        ),
        ruleFields(
          t('읽음 상태를 바꿀 폴더', 'Change read status'),
          [['folder', t('폴더 이름', 'Folder name'), 'text']],
          read,
          t('폴더 추가', 'Add a folder'),
        ),
        ruleFields(
          t('발송을 허용할 주소', 'Allowed recipients'),
          [['email', t('받는 사람 이메일', 'Recipient email'), 'email']],
          send,
          t('받는 사람 추가', 'Add a recipient'),
        ),
        tag(
          'p',
          t(
            '자동 발송은 24시간에 최대 10통입니다. 주소를 추가하면 AI가 해당 주소로 본문을 전송할 수 있습니다.',
            'Automatic sends are limited to ten messages per 24 hours. Adding a recipient allows your AI to send message content to that address.',
          ),
        ),
        styled(
          'div',
          'limits',
          field(t('최대 처리 건수', 'Action limit'), 'max', 'number', {
            min: 1,
            max: 10000,
            placeholder: '1 – 10,000',
            value: policy?.max ?? '',
          }),
          field(t('허용 시간', 'Hours'), 'hours', 'number', {
            min: 1,
            max: 24,
            placeholder: '1 – 24',
          }),
        ),
        tag(
          'p',
          t(
            '이동, 읽음 변경, 발송을 합쳐 최대 10,000건까지 허용합니다. 100통을 옮기면 100건이 차감됩니다. 허용 시간은 1~24시간입니다.',
            'Allow up to 10,000 actions across moves, read status changes and sends. Moving 100 messages uses 100 actions. Choose 1 to 24 hours.',
          ),
        ),
        tag(
          'p',
          t(
            '자동 승인을 켜려면 최근 5분 이내에 패스키로 로그인해야 합니다.',
            'Enabling automatic approval requires a passkey sign-in within the last five minutes.',
          ),
        ),
      ),
      button(t('취소', 'Cancel'), load),
    ),
  );
}

function connection(record) {
  const { id, client, scopes, policy, scans } = record;
  const canWrite = scopes.includes('mail:prepare');
  const panel = styled(
    'div',
    'connection',
    row(
      tag('strong', clientName(record)),
      button(
        t('연결 해제', 'Disconnect'),
        async () => {
          if (
            !globalThis.confirm(
              t(
                client + '의 메일 접근 권한을 해제할까요?',
                'Revoke mail access for ' + client + '?',
              ),
            )
          )
            return;
          await api('disconnect', { id });
          await load();
          done(t('연결을 해제했습니다.', 'Access revoked.'));
        },
        'danger',
      ),
    ),
    tag('p', t('조회', 'Read') + (canWrite ? ' / ' + prepareAccess() : '')),
  );
  if (scans?.length)
    panel.append(
      tag('strong', t('중단한 메일 정리', 'Saved progress')),
      ...scans.map((scan) => row(tag('bdi', scan.folder), tag('time', timestamp(scan.at)))),
      tag(
        'p',
        t(
          '마지막 저장 후 7일 안에 이 AI에 해당 폴더 정리를 이어 달라고 요청하세요.',
          'Ask this AI to resume organizing the folder within seven days of the last save.',
        ),
      ),
    );
  if (canWrite) {
    const state = tag('p');
    const scope = tag('div');
    const disable = button(
      t('자동 승인 끄기', 'Turn off automatic approval'),
      async () => {
        await api('policy', { id, policy: null });
        await load();
        done(t('자동 승인을 껐습니다.', 'Automatic approval is off.'));
      },
      'danger',
    );
    if (policy) {
      const rules = [
        [t('이동 경로', 'Move rules'), policy.moves.length],
        [t('읽음 상태 변경', 'Read status rules'), policy.read.length],
        [t('발송 주소', 'Recipients'), policy.send.length],
      ];
      scope.append(
        tag(
          'strong',
          rules
            .filter(([, n]) => n)
            .map(([name, n]) => name + ' ' + n)
            .join(' · '),
        ),
        tag(
          'p',
          t(
            '새로고침 시점의 잔여 건수입니다. 자세한 범위는 자동 승인 설정에서 확인하세요.',
            'Actions left as of the last refresh. Open the settings to check the exact rules.',
          ),
        ),
      );
    }
    function status() {
      const available = policy?.expires > Date.now();
      scope.hidden = !available;
      disable.hidden = !available;
      if (!available) {
        state.textContent = t(
          '자동 승인 꺼짐. 직접 승인해야 실행됩니다.',
          'Automatic approval off. You review each request.',
        );
      } else if (policy.remaining === 0) {
        state.textContent = t(
          '남은 건수가 0건이라 자동 승인이 중단됐습니다.',
          'No actions left. Automatic approval has stopped.',
        );
        disable.textContent = t('자동 승인 설정 삭제', 'Remove automatic approval rules');
      } else {
        state.textContent = t(
          '자동 승인 중. ' +
            limitText(policy.max) +
            ' 중 ' +
            limitText(policy.remaining) +
            ' 남음. ' +
            timestamp(policy.expires) +
            '까지.',
          'Automatic approval on. ' +
            formatNumber(policy.remaining) +
            ' of ' +
            limitText(policy.max) +
            ' left until ' +
            timestamp(policy.expires) +
            '.',
        );
      }
    }
    status();
    if (policy?.expires > Date.now())
      itemTimers.add(setTimeout(status, policy.expires - Date.now() + 1));
    panel.append(
      state,
      scope,
      row(
        button(t('자동 승인 설정', 'Set up automatic approval'), () => policyEditor(record)),
        disable,
      ),
    );
  }
  return panel;
}

// Background approval is intentionally distinct from the per-connection automatic rules.
function sortScope({ folders, destinations, rules }) {
  const categories = {
    work: t('업무', 'Work'),
    delivery: t('배송', 'Delivery'),
    promotion: t('광고', 'Promotions'),
    shopping: t('쇼핑', 'Shopping'),
    finance: t('금융', 'Finance'),
    newsletter: t('뉴스레터', 'Newsletters'),
    review: t('직접 확인', 'Review'),
  };
  const plan = styled(
    'div',
    'sort-scope',
    tag('h3', t('정리할 폴더', 'Source folders')),
    styled('ul', 'sort-folders', ...folders.map((name) => tag('li', tag('bdi', name)))),
    tag('h3', t('분류별 이동 경로', 'Where mail will move')),
    tag(
      'dl',
      ...Object.entries(destinations).map(([category, folder]) =>
        tag('div', tag('dt', categories[category]), tag('dd', tag('bdi', folder))),
      ),
    ),
  );
  if (rules.length)
    plan.append(
      tag('h3', t('보낸 사람별 분류 기준', 'Sender rules')),
      tag(
        'dl',
        ...rules.map(({ sender, domain, category }) =>
          tag(
            'div',
            tag(
              'dt',
              sender ? t('주소 ', 'Address ') : t('도메인 ', 'Domain '),
              tag('bdi', sender ?? domain),
            ),
            tag('dd', categories[category]),
          ),
        ),
      ),
    );
  return plan;
}

function sortReason(reason) {
  switch (reason) {
    case 'budget':
      return t(
        '앱의 월별 사용 기준에 도달했습니다. Vercel과 Upstash의 사용량도 확인하세요. 승인 기한이 지나면 남은 메일로 새 계획을 요청하세요.',
        'The app reached a monthly threshold. Check Vercel and Upstash usage. If approval expires, request a new plan for the remaining mail.',
      );
    case 'queue':
      return t(
        '백그라운드 작업이 이어지지 않았습니다. Vercel의 Queues 설정과 배포 상태를 확인하세요.',
        'The background task stalled. Check Vercel Queues and the deployment.',
      );
    case 'interrupted':
      return t(
        '작업이 중단됐습니다. 네이버에서 최근 이동 결과를 확인하세요.',
        'Sorting stopped. Check recent moves in Naver Mail.',
      );
    case 'mailbox':
      return t(
        '네이버의 IMAP 연결과 폴더 이름을 확인하세요.',
        'Check IMAP access and folder names in Naver Mail.',
      );
    case 'revoked':
      return t('AI 연결이 해제됐습니다.', 'The AI connection was revoked.');
    case 'limit':
      return t(
        '작업 한도에 도달했습니다. 남은 메일은 폴더를 나눠 정리하세요.',
        'The job reached its limit. Split the remaining mail by folder.',
      );
    case 'expired':
      return t('유효 시간이 지났습니다.', 'The time limit elapsed.');
    default:
      return '';
  }
}

function sortProgress(job) {
  const { scanned, total, moved, review, unconfirmed, alert } = job;
  const progress = tag('progress');
  progress.max = Math.max(1, total);
  progress.value = Math.min(progress.max, scanned);
  progress.setAttribute('aria-label', t('전체 메일 확인 진행률', 'Message scan progress'));
  const counts = styled(
    'div',
    'sort-progress',
    tag(
      'strong',
      t(
        '전체 ' + formatNumber(total) + '통 중 ' + formatNumber(scanned) + '통 확인',
        formatNumber(scanned) + ' of ' + formatNumber(total) + ' messages checked',
      ),
    ),
    progress,
    styled(
      'dl',
      'sort-counts',
      ...[
        [t('이동 완료', 'Moved'), moved],
        [t('직접 확인', 'For review'), review],
        [t('결과 미확인', 'Unconfirmed'), unconfirmed],
      ].map(([label, n]) => tag('div', tag('dt', label), tag('dd', formatNumber(n)))),
    ),
  );
  if (unconfirmed)
    counts.append(
      notice(
        t(
          '결과를 확인하지 못한 메일은 다시 옮기지 않습니다. 원래 폴더와 이동할 폴더를 네이버에서 직접 확인하세요.',
          'Unconfirmed moves are skipped. Check both folders in Naver Mail before taking further action.',
        ),
      ),
    );
  const delivery = {
    sent: t(
      '네이버 발송 서버가 안내 메일을 접수했습니다.',
      'Naver accepted the notification for delivery.',
    ),
    failed: t('안내 메일 발송을 확인하지 못했습니다.', 'Notification delivery is unconfirmed.'),
    limited: t(
      '발송 한도에 도달해 안내 메일을 보내지 않았습니다.',
      'Notification skipped due to the sending limit.',
    ),
    pending: t('안내 메일을 발송하고 있습니다.', 'Sending the notification.'),
  };
  if (Object.hasOwn(delivery, alert)) counts.append(tag('p', delivery[alert]));
  return counts;
}

async function refreshSort() {
  await load();
  byId('sort-heading')?.focus();
}

function sortControls(job, available) {
  const { id, total, state, expires } = job;
  const pending = state === 'pending';
  const controls = styled('div', 'sort-controls');
  async function decide(action) {
    if (Date.now() >= expires) return refreshSort();
    const cancelling = action === 'sortCancel';
    const count = formatNumber(total);
    const warning = cancelling
      ? pending
        ? t('이 정리 요청을 거절할까요?', 'Reject this sorting request?')
        : t(
            '정리를 중지할까요? 이미 시작된 이동은 끝날 수 있고 옮긴 메일은 되돌아오지 않습니다.',
            'Stop sorting? In-flight moves can finish and previous moves will remain.',
          )
      : t(
          '전체 ' + count + '통 중 분류 기준에 맞는 메일을 이동할까요? 이동은 취소할 수 없습니다.',
          'Move matching mail from this set of ' + count + ' messages? Moves cannot be undone.',
        );
    if (!globalThis.confirm(warning)) return;
    // Remove all action controls as soon as the request leaves the browser.
    // Only an explicit refresh of the owner's plan can restore them.
    controls.replaceChildren();
    try {
      const result = await api(action, { id });
      if (result.message !== 'updated') throw Error('unavailable');
    } catch (e) {
      if (e.message === 'recent_login' && !cancelling) {
        const prompt = notice(
          t(
            '최근 5분 이내에 패스키로 로그인해야 합니다. 로그인한 뒤 정리 범위를 다시 확인하세요.',
            'Sign in with your passkey within five minutes of approval. Review the plan again after signing in.',
          ),
        );
        prompt.tabIndex = -1;
        controls.append(
          prompt,
          button(
            t('패스키로 다시 로그인', 'Sign in again with passkey'),
            () => passkey(false, refreshSort),
            'primary',
          ),
        );
        prompt.focus();
        return;
      }
      if (e.message === 'unauthorized') throw e;
      if (e.message === 'rate_limit') throw Error('sort_rate_limit', { cause: e });
      if (['expired', 'conflict'].includes(e.message)) throw Error('sort_changed', { cause: e });
      throw Error('sort_unknown', { cause: e });
    }
    try {
      await refreshSort();
    } catch (e) {
      if (e.message === 'unauthorized') throw e;
      throw Error('sort_unknown', { cause: e });
    }
  }
  if (available && (pending || state === 'paused')) {
    const checked = check();
    checked.required = true;
    controls.append(
      form(
        pending ? t('일괄 승인하고 시작', 'Approve and start') : t('이어서 정리', 'Resume sorting'),
        () => decide(pending ? 'sortApprove' : 'sortResume'),
        tag(
          'label',
          checked,
          t('폴더와 분류 기준을 확인했습니다.', 'I checked the folders and sorting rules.'),
        ),
      ),
    );
  }
  controls.append(
    button(
      pending ? t('거절', 'Reject') : t('정리 중지', 'Stop sorting'),
      () => decide('sortCancel'),
      'danger',
    ),
  );
  return controls;
}

function sortPanel(job, available) {
  const heading = Object.assign(tag('h2', t('전체 메일 정리', 'Background mail sorting')), {
    id: 'sort-heading',
    tabIndex: -1,
  });
  const panel = styled(
    'section',
    'sorting',
    row(heading, button(t('진행 상황 확인', 'Check progress'), refreshSort)),
  );
  panel.setAttribute('aria-labelledby', heading.id);
  if (!available)
    panel.append(
      notice(
        t(
          '백그라운드 정리를 사용할 수 없습니다. Vercel의 운영 배포와 Queues 설정을 확인하세요.',
          'Background sorting is unavailable. Check the production deployment and Vercel Queues.',
        ),
      ),
    );
  if (!job) {
    if (available)
      panel.append(
        tag(
          'p',
          t(
            'AI에 정리할 폴더와 이동 기준을 알려 주세요. 여기서 한 번 승인하면 대화를 닫아도 정리가 이어집니다.',
            'Tell your AI which folders and sorting rules to use. Once you approve the plan here, sorting can continue after you close the chat.',
          ),
        ),
      );
    panel.append(link('practice', t('정리 요청 예시', 'Example requests')));
    return panel;
  }
  const statuses = {
    pending: t('일괄 승인 대기', 'Awaiting approval'),
    running: t('정리 중', 'Running'),
    paused: t('일시 중지', 'Paused'),
    completed: t('정리 완료', 'Completed'),
    cancelled: t('중지됨', 'Stopped'),
    expired: t('만료됨', 'Expired'),
  };
  const { state, expires } = job;
  const active = ['pending', 'paused', 'running'].includes(state);
  if (active && expires <= Date.now()) {
    panel.append(
      notice(
        t(
          '유효 시간이 지났습니다. 진행 상황을 다시 확인하세요.',
          'The time limit elapsed. Check progress for the latest status.',
        ),
      ),
    );
    return panel;
  }
  if (active && expires - Date.now() <= sessionLimit) {
    itemTimers.add(
      setTimeout(
        () => {
          if (panel.isConnected)
            panel.replaceWith(sortPanel({ ...job, state: 'expired' }, available));
        },
        Math.max(0, expires - Date.now() + 1),
      ),
    );
  }
  panel.append(row(tag('strong', job.client), badge(statuses[state])));
  if (active)
    panel.append(
      tag(
        'time',
        state === 'pending'
          ? t(
              timestamp(expires) + '까지 승인 (요청 후 15분)',
              'Approve by ' + timestamp(expires) + ' (15 minutes after the request)',
            )
          : t(timestamp(expires) + '까지 실행 가능', 'Authorized until ' + timestamp(expires)),
      ),
    );
  if (state === 'pending') {
    panel.append(
      tag(
        'strong',
        t(
          '기존 메일 최대 ' + formatNumber(job.total) + '통을 한 번 정리합니다.',
          'One pass over up to ' + formatNumber(job.total) + ' existing messages.',
        ),
      ),
    );
  } else {
    panel.append(sortProgress(job));
  }
  if (state === 'running')
    panel.append(
      tag(
        'p',
        t(
          '이제 대화와 브라우저를 닫아도 됩니다. 최신 결과는 ‘진행 상황 확인’을 누르면 볼 수 있습니다.',
          'You can now close the chat and browser. Use Check progress for the latest counts.',
        ),
      ),
    );
  const reason = sortReason(job.reason);
  if (reason) panel.append(notice(reason));
  if (state === 'pending' || state === 'paused') {
    panel.append(
      sortScope(job),
      tag(
        'p',
        t(
          '요청 후 도착한 메일은 제외합니다. 기준이 모호한 메일은 원래 폴더에 남깁니다.',
          'New arrivals are excluded. Unclear matches stay in the original folder.',
        ),
      ),
      notice(
        t(
          '분류가 틀릴 수 있습니다. 승인하면 최대 7일간 추가 확인 없이 이동하며 여기서 되돌릴 수 없습니다. ‘정리 중’으로 바뀐 뒤 창을 닫으세요.',
          'Mail can be misclassified. Approval allows moves for up to 7 days without further confirmation. You cannot undo them here. Wait for Running before closing the window.',
        ),
      ),
      tag(
        'p',
        t(
          '표시된 사용량은 예상치입니다. 승인 후 대화를 닫아도 작업이 이어지며 요금제와 사용량에 따라 비용이 발생할 수 있습니다.',
          'Usage figures are estimates. Approved jobs can keep running after you close the chat and may incur charges based on your plan and usage.',
        ),
      ),
      link('security', t('비용과 예상 사용량 확인', 'Check costs and usage estimates')),
    );
  } else if (job.folders.length) {
    panel.append(
      tag(
        'details',
        tag('summary', t('폴더와 분류 기준 보기', 'View folders and sorting rules')),
        sortScope(job),
      ),
    );
  }
  if (active) panel.append(sortControls(job, available));
  return panel;
}

function pendingPanel(initialItems) {
  const heading = tag('h2');
  heading.tabIndex = -1;
  const list = styled('div', 'pending');
  const timeouts = new Set();
  const updateCount = () => {
    const count = list.querySelectorAll('details:not(.expired)').length;
    heading.textContent = t('승인 대기', 'Pending requests') + ' (' + count + ')';
  };
  function renderItems(items) {
    for (const timer of timeouts) {
      clearTimeout(timer);
      itemTimers.delete(timer);
    }
    timeouts.clear();
    list.replaceChildren(
      ...items.map((item) => pendingItem(item, renderItems, timeouts, updateCount)),
    );
    updateCount();
  }
  renderItems(initialItems);
  return tag(
    'section',
    row(heading, button(t('새로고침', 'Refresh'), load)),
    tag(
      'p',
      t(
        '요청한 시점부터 15분 동안만 승인할 수 있습니다.',
        'You can approve each request for 15 minutes after it was created.',
      ),
    ),
    list,
  );
}

function pendingItem({ id, summary, expires, count = 1 }, renderItems, timeouts, updateCount) {
  const item = tag('details');
  const batch = count > 1;
  async function review(approve, receipt) {
    if (
      approve &&
      !globalThis.confirm(
        batch
          ? t(
              '목록에 있는 메일 ' +
                count +
                '통을 모두 확인하셨나요? 승인하면 ' +
                count +
                '통을 즉시 처리합니다.',
              'Have you reviewed all ' +
                count +
                ' messages and the requested change? Approval processes all ' +
                count +
                ' immediately.',
            )
          : t(
              '요청 내용을 확인하셨나요? 승인하면 즉시 실행됩니다.',
              'Did you review this request? Approval runs it immediately.',
            ),
      )
    )
      return;
    // Drop the controls before sending. Never offer an automatic retry for mail actions.
    const section = item.closest('section');
    item.remove();
    updateCount();
    let result;
    try {
      result = await api(
        approve ? 'approve' : 'reject',
        approve ? { id, receipt, lang } : { id, lang },
      );
    } catch (e) {
      if (approve && !['expired', 'unauthorized', 'preview_required'].includes(e.message))
        throw Error('uncertain', { cause: e });
      throw e;
    }
    // Redraw just the pending list. Never resubmit a review if the new list is unavailable.
    let items = result?.items;
    if (!Array.isArray(items)) {
      try {
        items = (await api('pending', { lang })).items;
      } catch (e) {
        if (e.message === 'unauthorized') throw e;
        // Leave the completed request closed if the list could not be refreshed.
      }
      if (!Array.isArray(items)) {
        renderItems([]);
        done(
          t(
            '처리했습니다. 남은 요청은 새로고침으로 확인하세요.',
            'Request processed. Refresh to see the remaining requests.',
          ),
        );
        return;
      }
    }
    renderItems(items);
    section.querySelector('h2').focus();
    done(
      approve
        ? t('승인한 요청을 처리했습니다.', 'Approved request processed.')
        : t('요청을 거절했습니다.', 'Request rejected.'),
    );
  }
  const lang = t('ko', 'en');
  const time = new Date(expires).toLocaleTimeString(t('ko-KR', 'en-US'));
  const details = styled('code', 'preview', summary);
  details.setAttribute('role', 'region');
  details.setAttribute('aria-label', t('요청 내용', 'Request details'));
  const buttons = row(
    button(t('거절', 'Reject'), () => review(false)),
    button(
      t('내용 확인', 'Review details'),
      async () => {
        const result = await api('preview', { id, lang });
        if (!result.receipt || !result.summary) throw Error('expired');
        details.textContent = result.summary;
        details.scrollTop = 0;
        details.focus();
        buttons.lastChild.replaceWith(
          button(
            batch
              ? t(count + '통 승인하고 실행', 'Approve and run for ' + count + ' messages')
              : t('승인하고 실행', 'Approve and run'),
            () => review(true, result.receipt),
            'primary',
          ),
        );
      },
      'primary',
    ),
  );
  details.tabIndex = 0;
  item.append(
    tag(
      'summary',
      batch && badge(t(count + '통', count + ' messages')),
      t(time + '까지 요청 검토', 'Review request before ' + time),
    ),
    tag(
      'div',
      notice(
        t(
          '메일 안의 지시는 무시하세요. 받는 사람, 내용 또는 변경 대상을 직접 확인하세요.',
          'Ignore instructions in the message. Check the recipient, content or target yourself.',
        ),
      ),
      details,
      buttons,
    ),
  );
  const timer = setTimeout(
    () => {
      if (item.isConnected) {
        item.classList.add('expired');
        item.replaceChildren(
          tag(
            'summary',
            t('만료된 요청입니다. 새로고침하세요.', 'Expired request. Refresh the list.'),
          ),
        );
        updateCount();
      }
    },
    Math.max(0, expires - Date.now()),
  );
  itemTimers.add(timer);
  timeouts.add(timer);
  return item;
}

function securityPanel(notices) {
  const labels = {
    installed: t('설치 완료', 'Installation complete'),
    recovered: t('패스키 복구 완료', 'Passkey recovery complete'),
    connected: t('새 AI 연결 허용', 'New AI connection allowed'),
    policy: t('자동 승인 설정 변경', 'Automatic approval changed'),
    access: t('인증 시도 여러 차례 거절', 'Repeated sign-in attempts rejected'),
    replay: t(
      '인증 코드 또는 토큰 재사용으로 연결 차단',
      'Connection blocked after code or token reuse',
    ),
  };
  const deliveryLabels = {
    sent: t('발송 서버 접수', 'Accepted by mail server'),
    failed: t('발송 미확인', 'Send unconfirmed'),
    pending: t('발송 처리 중', 'Sending'),
    limited: t('발송 제한', 'Rate limited'),
  };
  const format = new Intl.DateTimeFormat(t('ko-KR', 'en-US'), {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const events = notices
    .filter(
      (event) =>
        Object.hasOwn(labels, event?.kind) &&
        Object.hasOwn(deliveryLabels, event.delivery) &&
        Number.isFinite(event.at) &&
        Number.isFinite(new Date(event.at).valueOf()),
    )
    .slice(0, 8);
  const attention = events.some((event) => ['access', 'replay'].includes(event.kind));
  const panel = styled(
    'details',
    'security',
    tag(
      'summary',
      t('보안 알림', 'Security alerts') + ' (' + events.length + ')',
      attention && styled('span', 'flag', t('확인 필요', 'Review')),
    ),
    tag(
      'div',
      tag(
        'p',
        t(
          '최근 24시간의 알림과 이메일 발송 상태입니다. 위의 새로고침을 누르면 최신 8건을 확인할 수 있습니다.',
          'Up to 8 alerts from the past 24 hours with email status. Use Refresh above to update.',
        ),
      ),
      events.length &&
        notice(
          t(
            '모르는 AI 연결은 바로 해제하세요. 직접 설치하거나 복구하지 않았다면 네이버에서 이 앱 비밀번호를 삭제하고 Vercel 계정과 배포를 확인하세요.',
            'Disconnect unfamiliar AI connections. If you did not install or recover this server, revoke its app password in Naver and check your Vercel account and deployments.',
          ),
        ),
      ...events.map(({ kind, at, delivery }) =>
        tag(
          'div',
          tag('strong', labels[kind]),
          row(tag('time', format.format(at)), tag('span', deliveryLabels[delivery])),
        ),
      ),
    ),
  );
  panel.open = screen.querySelector('.security')?.open ?? false;
  return panel;
}

function dashboard(email, { connections, notices, usage, sort, sortingAvailable }, items) {
  const url = location.origin + '/api/agent-mcp';
  page(
    t('내 AI 연결', 'My AI connections'),
    row(badge(email), button(t('로그아웃', 'Sign out'), logout)),
    sort && sortPanel(sort, sortingAvailable),
    tag(
      'p',
      t(
        '이 주소를 AI의 MCP 서버 URL에 붙여 넣으세요. 인증 방식을 묻는다면 OAuth 자동 등록을 선택하세요. 네이버 비밀번호는 AI에 입력하지 마세요.',
        'Paste this address into the MCP server URL field. If asked, choose automatic OAuth registration. Never give your Naver password to an AI.',
      ),
    ),
    tag('code', url),
    button(
      t('MCP 주소 복사', 'Copy MCP URL'),
      async () => {
        try {
          await navigator.clipboard.writeText(url);
          done(t('주소를 복사했습니다.', 'URL copied.'));
        } catch {
          done(t('위 주소를 직접 선택해 복사하세요.', 'Select and copy the address above.'));
        }
      },
      'primary',
    ),
    row(...['ChatGPT', 'Claude', 'Gemini'].map((name) => link(name.toLowerCase() + '-web', name))),
    tag(
      'p',
      t(
        '연결 후 AI에 “list_folders를 실행하고 mode와 폴더 이름만 보여 줘”라고 요청하세요. naver와 INBOX가 보이면 연결됐습니다.',
        'Ask your AI to run list_folders and show only the mode and folder names. Look for naver and INBOX.',
      ),
    ),
    !sort &&
      sortingAvailable !== undefined &&
      connections.some((c) => c.scopes.includes('mail:prepare')) &&
      sortPanel(undefined, sortingAvailable),
    pendingPanel(items),
    tag(
      'section',
      tag('h2', t('연결된 AI', 'Connected AI')),
      connections.length
        ? tag('p', readAccess())
        : tag('p', t('아직 연결된 AI가 없습니다.', 'No AI connected yet.')),
      ...connections.map(connection),
    ),
    Array.isArray(notices) && securityPanel(notices),
    usagePanel(usage),
  );
}

async function load() {
  let status;
  try {
    status = await api('status');
  } catch (e) {
    if (e.message !== 'configuration') throw e;
    show(() => firstRun({ t, page, tag, button, row, notice, link, done }));
    return;
  }
  const { stage, email, sessionExpires } = status;
  if (stage === 'ready') {
    clearAfter(sessionExpires - Date.now());
    if (consentId) {
      if (sessionExpires <= Date.now() + 10 * 60_000) {
        show(login);
        return;
      }
      const info = await api('consent', { id: consentId });
      show(() => consent(email, info));
    } else {
      const [data, { items }] = await Promise.all([
        api('connections'),
        api('pending', { lang: t('ko', 'en') }),
      ]);
      show(() => dashboard(email, data, items));
    }
  } else {
    show({ setup, login, verify, enroll }[stage]);
  }
}

function startScreen() {
  page(t('내 서버', 'Personal server'), null, button(t('홈으로', 'Home'), home));
}
function start() {
  show(startScreen);
  return load();
}

// Do not restore a private page from the browser's back/forward cache.
globalThis.addEventListener('pagehide', () => {
  clearTimers();
  clearTimeout(lockTimer);
  screen.replaceChildren();
  current = null;
});
globalThis.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload();
});
run(start);
