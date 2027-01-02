import { t } from '../../shared/lib/locale.js';
import { check, field, hint, styled, tag } from '../../shared/ui/elements.js';
import { button } from '../../shared/ui/screen.js';

// One kind of action with its own switch. Turned off, its inputs are disabled and never submitted.
export function ruleFields({ title, help, columns, entries, addText }) {
  const body = styled('fieldset', 'rules');
  body.append(styled('legend', 'sr', title));
  const list = tag('div');
  const toggle = check();
  toggle.checked = entries.some((entry) => columns.some(([key]) => entry[key]));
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
            value: entry[key] ?? '',
            autocapitalize: 'off',
            oninput(event) {
              entry[key] = event.target.value;
            },
          }),
        );
        const remove = button(
          t('삭제', 'Remove'),
          () => {
            entries.splice(index, 1);
            draw();
            list.children[Math.min(index, entries.length - 1)].querySelector('input').focus();
          },
          'danger',
        );
        remove.setAttribute(
          'aria-label',
          t(title + ' ' + (index + 1) + '번 삭제', 'Remove ' + title + ' ' + (index + 1)),
        );
        return styled('div', 'rule', ...controls, entries.length > 1 && remove);
      }),
    );
    add.hidden = entries.length >= 10;
  }
  function update() {
    body.disabled = !toggle.checked;
    body.hidden = !toggle.checked;
  }
  toggle.onchange = update;
  draw();
  update();
  body.append(list, add);
  return styled(
    'div',
    'option',
    styled('label', 'choice', toggle, tag('span', tag('strong', title), hint(help))),
    body,
  );
}
