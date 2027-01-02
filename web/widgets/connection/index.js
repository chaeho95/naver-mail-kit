import { readAccess } from '../../entities/connection/index.js';
import { policyEditor } from '../../features/edit-policy/index.js';
import { signIn } from '../../features/passkey/index.js';
import { t } from '../../shared/lib/locale.js';
import { hint, stack, tag } from '../../shared/ui/elements.js';
import { connectionCard } from './card.js';

export function connectionsPanel(connections, load) {
  const heading = tag('h2', t('연결된 AI', 'Connected AI') + ' (' + connections.length + ')');
  heading.tabIndex = -1;
  const list = stack(
    heading,
    hint(
      connections.length ? readAccess() : t('아직 연결된 AI가 없습니다.', 'No AI connected yet.'),
    ),
    ...connections.map((record) => connectionCard(record, load, () => edit(record))),
  );
  const panel = tag('div', list);
  // The editor replaces only this list. Typed rules survive a look at another page of the menu.
  function edit(record) {
    const editor = policyEditor(record, load, signIn, () => {
      panel.replaceChildren(list);
      heading.focus();
    });
    panel.replaceChildren(editor);
    editor.querySelector('h2').focus();
  }
  return panel;
}
