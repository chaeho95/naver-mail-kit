import { errorText } from '../api/errors.js';
import { t, guide, switchLanguage } from '../lib/locale.js';
import { byId, styled, done, tag, link, home } from './elements.js';

export const screen = byId('screen');
const language = byId('language');
let busy = false;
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
// Clear private details both on local expiry and when another device revokes the session.
function lockScreen() {
  clearTimeout(lockTimer);
  lockTimer = undefined;
  done('');
  byId('error').textContent = '';
  show(loginView);
}

export function clearAfter(lifetime) {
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

export function page(title, kicker, ...children) {
  const heading = tag('h1', title);
  heading.tabIndex = -1;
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
    if (busy || !current) return;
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
    clearTimers();
    clearTimeout(lockTimer);
    screen.replaceChildren();
    current = null;
  });
  globalThis.addEventListener('pageshow', (event) => {
    if (event.persisted) location.reload();
  });
}
export async function run(action) {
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
    if (byId('status').textContent === progress) done('');
    for (const button of buttons) button.disabled = false;
    screen.removeAttribute('aria-busy');
    busy = false;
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
