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
const guide = (id) => 'https://chaeho95.github.io/naver-mail-mcp/#' + t('ko/', 'en/') + id;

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

// The server checks every request. Clear already-rendered private details too.
function clearAfter(lifetime) {
  clearTimeout(lockTimer);
  const expire = () => {
    if (busy) {
      lockTimer = setTimeout(expire, 500);
      return;
    }
    done('');
    byId('error').textContent = '';
    show(login);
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
  document.querySelectorAll('button').forEach((el) => {
    el.disabled = true;
  });
  const error = byId('error');
  error.textContent = '';
  done(t('확인하고 있습니다…', 'Working…'));
  try {
    await action();
  } catch (e) {
    const key = e.name === 'Error' ? e.message : e.name;
    if (consentId && key === 'unauthorized') {
      show(login);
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
    if (byId('status').textContent === t('확인하고 있습니다…', 'Working…')) done('');
    document.querySelectorAll('button').forEach((el) => {
      el.disabled = false;
    });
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
async function passkey(enroll) {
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
  } else await load();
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
            '요청한 메일 작업은 이 서버에서 직접 승인해야 실행됩니다.',
            'You must approve each requested action on this server.',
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

function connection({ id, client, scopes }) {
  return tag(
    'div',
    row(
      tag('strong', client),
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
    tag('p', t('조회', 'Read') + (scopes.includes('mail:prepare') ? ' / ' + prepareAccess() : '')),
  );
}

function pendingItem({ id, summary, expires }) {
  const item = tag('details');
  async function review(approve, receipt) {
    if (
      approve &&
      !globalThis.confirm(
        t(
          '요청 내용을 확인하셨나요? 승인하면 즉시 실행됩니다.',
          'Did you review this request? Approval runs it immediately.',
        ),
      )
    )
      return;
    // Drop the controls before sending. Never offer an automatic retry for mail actions.
    item.remove();
    current = startScreen;
    try {
      await api(approve ? 'approve' : 'reject', approve ? { id, receipt } : { id });
    } catch (e) {
      if (approve && !['expired', 'unauthorized', 'preview_required'].includes(e.message))
        throw Error('uncertain', { cause: e });
      throw e;
    }
    await load();
    done(
      approve
        ? t('승인한 요청을 처리했습니다.', 'Approved request processed.')
        : t('요청을 거절했습니다.', 'Request rejected.'),
    );
  }
  const lang = t('ko', 'en');
  const time = new Date(expires).toLocaleTimeString(t('ko-KR', 'en-US'));
  const details = tag('code', summary);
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
            t('승인하고 실행', 'Approve and run'),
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
    tag('summary', t(time + '까지 요청 검토', 'Review request before ' + time)),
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
  itemTimers.add(
    setTimeout(
      () => {
        if (item.isConnected)
          item.replaceChildren(
            tag(
              'summary',
              t('만료된 요청입니다. 새로고침하세요.', 'Expired request. Refresh the list.'),
            ),
          );
      },
      Math.max(0, expires - Date.now()),
    ),
  );
  return item;
}

function securityPanel(notices) {
  const labels = {
    installed: t('설치 완료', 'Installation complete'),
    recovered: t('패스키 복구 완료', 'Passkey recovery complete'),
    connected: t('새 AI 연결 허용', 'New AI connection allowed'),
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

function dashboard(email, connections, items, notices) {
  const url = location.origin + '/api/agent-mcp';
  page(
    t('내 AI 연결', 'My AI connections'),
    row(badge(email), button(t('로그아웃', 'Sign out'), logout)),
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
    tag(
      'section',
      row(
        tag('h2', t('승인 대기', 'Pending requests') + ' (' + items.length + ')'),
        button(t('새로고침', 'Refresh'), load),
      ),
      tag(
        'p',
        t(
          '요청한 시점부터 15분 동안만 승인할 수 있습니다.',
          'You can approve each request for 15 minutes after it was created.',
        ),
      ),
      ...items.map(pendingItem),
    ),
    tag(
      'section',
      tag('h2', t('연결된 AI', 'Connected AI')),
      connections.length
        ? tag('p', readAccess())
        : tag('p', t('아직 연결된 AI가 없습니다.', 'No AI connected yet.')),
      ...connections.map(connection),
    ),
    Array.isArray(notices) && securityPanel(notices),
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
      const [{ connections, notices }, { items }] = await Promise.all([
        api('connections'),
        api('pending', { lang: t('ko', 'en') }),
      ]);
      show(() => dashboard(email, connections, items, notices));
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
