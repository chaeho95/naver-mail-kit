import { guide, t } from '../lib/locale.js';
import { icon } from './icons.js';

export const byId = (id) => document.getElementById(id);
export function tag(name, ...children) {
  const el = document.createElement(name);
  el.append(...children.filter(Boolean));
  return el;
}

export function styled(name, className, ...children) {
  const el = tag(name, ...children);
  el.className = className;
  return el;
}

export const hidden = (text) => styled('span', 'sr', text);
export function link(route, text) {
  const words = text.split(' ');
  // The arrow stays beside the last word when a long link wraps.
  const end = styled('span', 'external', words.pop(), icon('external'));
  const a = tag('a', ...words.map((word) => word + ' '), end, hidden(t(' (새 탭)', ' (new tab)')));
  a.href = guide(route);
  a.target = '_blank';
  a.rel = 'noreferrer';
  return a;
}

export const row = (...children) => styled('div', 'row', ...children);
export const stack = (...children) => styled('div', 'stack', ...children);
export const card = (...children) => styled('section', 'card', ...children);
export const notice = (...children) => styled('div', 'notice', icon('warn'), tag('p', ...children));
export const hint = (...children) => styled('p', 'hint', ...children);
// The label always states the status. The tone only repeats it in color.
export const pill = (text, tone = 'plain') => styled('span', 'pill ' + tone, text);
export const steps = (...items) =>
  styled('ol', 'steps', ...items.map((item) => tag('li', tag('div', ...[item].flat()))));
export const check = () => Object.assign(tag('input'), { type: 'checkbox' });
export const folder = (name) => styled('bdi', 'folder', name);
export const route = (from, to) =>
  styled('span', 'route', folder(from), icon('arrow'), hidden(t('에서', 'to')), folder(to));
export const facts = (...entries) =>
  styled(
    'dl',
    'facts',
    ...entries
      .filter(Boolean)
      .map(([term, value]) => tag('div', tag('dt', term), tag('dd', value))),
  );

export const home = () => {
  location.replace('/');
};

let fade;
export function announce(message) {
  clearTimeout(fade);
  byId('status').textContent = message;
}
export function done(message) {
  announce(message);
  if (message) fade = setTimeout(() => announce(''), 10_000);
}

export function field(label, name, type, { help, ...attrs } = {}) {
  const id = 'field-' + name;
  const input = Object.assign(tag('input'), {
    id,
    name,
    type,
    required: true,
    autocomplete: 'off',
    maxLength: 256,
    spellcheck: false,
    autocapitalize: 'none',
    ...attrs,
  });
  const title = tag('label', label);
  title.htmlFor = id;
  const control = styled('div', 'control', input);
  if (type === 'password') {
    // Pasted codes are easy to cut short, so let the owner look before sending.
    const reveal = styled('button', 'reveal', t('보기', 'Show'));
    reveal.type = 'button';
    reveal.setAttribute('aria-label', t(label + ' 보기', 'Show ' + label));
    reveal.setAttribute('aria-pressed', 'false');
    reveal.onclick = () => {
      const shown = input.type === 'text';
      input.type = shown ? 'password' : 'text';
      reveal.textContent = shown ? t('보기', 'Show') : t('숨기기', 'Hide');
      reveal.setAttribute('aria-pressed', String(!shown));
    };
    control.append(reveal);
  }
  const el = styled('div', 'field', title, control);
  if (help) {
    const text = hint(...[help].flat());
    text.id = id + '-help';
    input.setAttribute('aria-describedby', text.id);
    el.append(text);
  }
  return el;
}
