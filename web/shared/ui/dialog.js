import { t } from '../lib/locale.js';
import { styled, tag } from './elements.js';

let close;
// Ending the session or leaving the page counts as a refusal.
export const dismiss = () => close?.(false);

export function ask({ title, body = [], action, kind = 'primary' }) {
  return new Promise((resolve) => {
    const dialog = tag('dialog');
    const heading = Object.assign(tag('h2', title), { id: 'dialog-title' });
    function choose(accepted) {
      if (close !== choose) return;
      close = undefined;
      dialog.close();
      dialog.remove();
      resolve(accepted);
    }
    function choice(text, className, accepted) {
      const el = styled('button', className, text);
      el.type = 'button';
      el.onclick = () => choose(accepted);
      return el;
    }
    const refuse = choice(t('돌아가기', 'Go back'), 'secondary', false);
    refuse.autofocus = true;
    dialog.setAttribute('aria-labelledby', heading.id);
    dialog.oncancel = (event) => {
      event.preventDefault();
      choose(false);
    };
    dialog.onclose = () => choose(false);
    dialog.append(
      heading,
      ...body.filter(Boolean),
      styled('div', 'actions', refuse, choice(action, kind, true)),
    );
    document.body.append(dialog);
    close = choose;
    dialog.showModal();
  });
}
