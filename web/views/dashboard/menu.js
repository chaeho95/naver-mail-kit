import { logout } from '../../features/passkey/index.js';
import { t } from '../../shared/lib/locale.js';
import { hidden, styled, tag } from '../../shared/ui/elements.js';
import { icon } from '../../shared/ui/icons.js';
import { busy, button, frame, nameWindow, screen } from '../../shared/ui/screen.js';

// All pages stay in the document while the owner moves between them. A request in flight then
// updates its own list instead of a copy made from older data.
export function openMenu(pages, email) {
  const nav = tag('nav');
  nav.setAttribute('aria-label', t('메뉴', 'Menu'));
  const links = pages.map(({ id, mark, label }) => {
    const note = styled('span', 'note');
    note.hidden = true;
    const link = Object.assign(tag('a', icon(mark), tag('span', label), note), { href: '#' + id });
    link.onclick = (event) => {
      if (busy()) event.preventDefault();
    };
    nav.append(link);
    return { link, note };
  });
  function open() {
    const requested = location.hash.slice(1);
    const index = Math.max(
      0,
      pages.findIndex(({ id }) => id === requested),
    );
    pages.forEach(({ panel }, n) => {
      panel.hidden = n !== index;
      if (n === index) links[n].link.setAttribute('aria-current', 'page');
      else links[n].link.removeAttribute('aria-current');
    });
    nameWindow(pages[index].title);
    globalThis.scrollTo?.(0, 0);
    pages[index].heading.focus();
  }
  screen.className = 'app';
  frame({
    rail: nav,
    account: styled(
      'div',
      'account',
      tag('span', email),
      button(t('로그아웃', 'Sign out'), logout, 'plain'),
    ),
    onRoute: open,
  });
  screen.replaceChildren(...pages.map(({ panel }) => panel));
  open();
  return function mark(id, text, description) {
    const { note } = links[pages.findIndex((page) => page.id === id)];
    note.replaceChildren(text, hidden(' ' + description));
    note.hidden = !text;
  };
}
