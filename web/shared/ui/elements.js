import { guide } from '../lib/locale.js';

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

export function link(route, text) {
  const a = tag('a', text + ' ↗');
  a.href = guide(route);
  a.target = '_blank';
  a.rel = 'noreferrer';
  return a;
}

export const row = (...children) => styled('div', 'row', ...children);
export const notice = (text) => styled('p', 'notice', text);
export const hint = (text) => styled('p', 'hint', text);
export const badge = (text) => styled('span', 'step', text);
export const steps = (...items) => tag('ol', ...items.map((item) => tag('li', item)));
export const check = () => Object.assign(tag('input'), { type: 'checkbox' });
export const home = () => {
  location.replace('/');
};
export const done = (msg) => {
  byId('status').textContent = msg;
};
export function field(label, name, type, attrs = {}) {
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
