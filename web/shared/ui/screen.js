import { errorText } from '../api/errors.js';
import { cancelOwnerRequests } from '../api/owner.js';
import { t, guide, switchLanguage } from '../lib/locale.js';
import { byId, styled, done, tag, link, home } from './elements.js';

export const screen = byId('screen');
const language = byId('language');
let active;
let current;
let lockTimer;
export const sessionLimit = 15 * 60_000;
export const itemTimers = new Set();
export function button(text, action, kind = 'secondary') {
  const el = styled('button', kind, text);
  el.type = 'button';
  el.onclick = () => run(action);
  return el;
}

function clearTimers() {
  itemTimers.forEach(clearTimeout);
  itemTimers.clear();
}

let loginView;
let needsAuth;
function finish() {
  if (!active) return;
  if (byId('status').textContent === active.progress) done('');
  for (const button of active.buttons) button.disabled = false;
  screen.removeAttribute('aria-busy');
  active = undefined;
}

function endSession() {
  clearTimeout(lockTimer);
  lockTimer = undefined;
  clearTimers();
  cancelOwnerRequests();
  finish();
  current = null;
  done('');
  byId('error').textContent = '';
}

// Clear private details on local expiry even when a previous request is still pending.
function lockScreen() {
  endSession();
  show(loginView);
}

export function clearAfter(lifetime) {
  clearTimeout(lockTimer);
  const expire = () => {
    const pending = Boolean(active);
    lockScreen();
    if (pending) {
      byId('error').textContent = t(
        '세션이 끝났습니다. 처리 중이던 요청은 다시 실행하기 전에 결과를 확인하세요.',
        'Your session ended. Check the outcome of any pending action before repeating it.',
      );
    }
  };
  lockTimer = setTimeout(expire, Math.min(sessionLimit, Math.max(0, lifetime)));
}

export function page(title, kicker, ...children) {
  const heading = tag('h1', title);
  heading.tabIndex = -1;
  screen.className = '';
  screen.replaceChildren(...[kicker, heading, ...children].filter(Boolean));
  document.title = title + ' | Naver Mail MCP';
  heading.focus();
}

export function show(render) {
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
export function bindScreen({ login, startScreen, load, requiresLogin }) {
  loginView = login;
  needsAuth = requiresLogin;

  language.onclick = () => {
    if (active || !current) return;
    // Keep the current form in memory only. Never persist passwords or recovery codes.
    const values = [...screen.querySelectorAll('input')].map((i) => i.value);
    switchLanguage();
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

  // Do not restore a private page from the browser's back/forward cache.
  globalThis.addEventListener('pagehide', () => {
    endSession();
    screen.replaceChildren();
  });
  globalThis.addEventListener('pageshow', (event) => {
    if (event.persisted) location.reload();
  });
}
export async function run(action) {
  if (active) return;
  screen.setAttribute('aria-busy', 'true');
  const buttons = document.querySelectorAll('button:enabled');
  for (const button of buttons) button.disabled = true;
  const error = byId('error');
  error.textContent = '';
  const progress = t('확인하고 있습니다.', 'Please wait.');
  const request = { buttons, progress };
  active = request;
  done(progress);
  try {
    await action();
  } catch (e) {
    if (active !== request) return;
    const key = e.name === 'Error' ? e.message : e.name;
    if (key === 'unauthorized' && (needsAuth || lockTimer !== undefined)) {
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
    if (active === request) finish();
  }
}

export function form(text, handler, ...items) {
  const el = tag('form', ...items, tag('button', text));
  el.method = 'post';
  el.onsubmit = (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(el));
    run(() => handler(data));
  };
  return el;
}
