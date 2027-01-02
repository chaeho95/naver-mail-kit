import { errorText } from '../api/errors.js';
import { cancelOwnerRequests, ownerSignal } from '../api/owner.js';
import { t, guide, switchLanguage } from '../lib/locale.js';
import { clearTimers, later } from './clock.js';
import { ask, dismiss } from './dialog.js';
import { announce, byId, styled, done, tag, link, home } from './elements.js';
import { icon } from './icons.js';

export const screen = byId('screen');
const language = byId('language');
let active;
let current;
let live = false;
let lockTimer;
let routed;
export const sessionLimit = 15 * 60_000;
export const busy = () => Boolean(active);
export function button(content, action, kind = 'secondary') {
  const el = styled('button', kind, ...[content].flat());
  el.type = 'button';
  el.onclick = () => run(action);
  return el;
}

let loginView;
let needsAuth;
function finish() {
  if (!active) return;
  if (byId('status').textContent === active.progress) announce('');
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
  dismiss();
  current = null;
  announce('');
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
    byId('error').textContent = pending
      ? t(
          '세션이 끝났습니다. 처리 중이던 요청은 다시 실행하기 전에 결과를 확인하세요.',
          'Your session ended. Check the outcome of any pending action before repeating it.',
        )
      : t(
          '15분이 지나 화면을 잠갔습니다. 계속하려면 패스키로 로그인하세요.',
          'The screen locked after 15 minutes. Sign in with your passkey to continue.',
        );
  };
  lockTimer = setTimeout(expire, Math.min(sessionLimit, Math.max(0, lifetime)));
}

// The rail holds the menu or the setup steps. The account line belongs to signed-in screens only.
export function frame({ rail, account, onRoute } = {}) {
  byId('rail').replaceChildren(...[rail].filter(Boolean));
  byId('account').replaceChildren(...[account].filter(Boolean));
  routed = onRoute;
}

export function heading(text) {
  const el = tag('h1', text);
  el.tabIndex = -1;
  return el;
}
export function nameWindow(text) {
  document.title = text + ' | Naver Mail Kit';
}

export function track(title, labels, step) {
  const list = tag('ol');
  list.setAttribute('aria-label', title);
  list.append(
    ...labels.map((label, index) => {
      const item = tag('li', tag('span', label));
      if (index < step) item.className = 'past';
      if (index === step) item.setAttribute('aria-current', 'step');
      return item;
    }),
  );
  return styled('div', 'track', tag('p', title), list);
}

// Layouts live in style.css: 'single' for one task and 'guided' beside numbered steps.
export function page(text, rail, ...children) {
  const top = heading(text);
  screen.className = rail ? 'guided' : 'single';
  frame({ rail });
  screen.replaceChildren(top, ...children.filter(Boolean));
  nameWindow(text);
  top.focus();
}

// A live view reads fresh data again when the language changes.
export function show(render, isLive = false) {
  clearTimers();
  current = render;
  live = isLive;
  frame();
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
    announce('');
    if (live || current === startScreen) {
      show(startScreen);
      return run(load);
    }
    show(current);
    screen.querySelectorAll('input').forEach((i, n) => {
      if (i.type !== 'checkbox') i.value = values[n];
    });
  };

  globalThis.addEventListener('hashchange', () => routed?.());
  // Do not restore a private page from the browser's back/forward cache.
  globalThis.addEventListener('pagehide', () => {
    endSession();
    frame();
    screen.replaceChildren();
  });
  globalThis.addEventListener('pageshow', (event) => {
    if (event.persisted) location.reload();
  });
}
export async function run(action) {
  if (active) return;
  const origin = document.activeElement;
  screen.setAttribute('aria-busy', 'true');
  const buttons = document.querySelectorAll('button:enabled');
  for (const button of buttons) button.disabled = true;
  const error = byId('error');
  error.textContent = '';
  const progress = t('확인하고 있습니다.', 'Please wait.');
  const request = { buttons, progress };
  active = request;
  announce(progress);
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
    // Disabling the pressed button drops keyboard focus. Return it if nothing else took it.
    if (origin?.isConnected && document.activeElement === document.body) origin.focus();
  }
}

// Call inside run(). A session that ends while the dialog is open counts as a refusal.
export async function confirmed(question) {
  const request = active;
  announce('');
  const accepted = await ask(question);
  if (active !== request) return false;
  if (accepted) announce(request.progress);
  return accepted;
}

export function copyButton(label, value, message, kind = 'secondary') {
  const el = button(
    [icon('copy'), label],
    async () => {
      const signal = ownerSignal();
      await globalThis.navigator.clipboard.writeText(value).catch(() => {
        throw Error('clipboard');
      });
      if (signal.aborted) return;
      el.replaceChildren(icon('check'), label);
      later(() => el.replaceChildren(icon('copy'), label), 2000);
      done(message);
    },
    kind,
  );
  return el;
}

export function form(text, handler, ...items) {
  const el = tag('form', ...items, styled('button', 'primary', text));
  el.method = 'post';
  el.onsubmit = (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(el));
    run(() => handler(data));
  };
  return el;
}
