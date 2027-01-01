import { t } from '../../shared/lib/locale.js';
import { tag, styled, field } from '../../shared/ui/elements.js';
import { button } from '../../shared/ui/screen.js';

export function ruleFields(title, columns, entries, addText) {
  const group = tag('fieldset', tag('legend', title));
  const list = styled('div', 'rules');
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
            required: false,
            value: entry[key] ?? '',
            autocapitalize: 'off',
            oninput(event) {
              entry[key] = event.target.value;
            },
          }),
        );
        const remove = button(t('삭제', 'Remove'), () => {
          entries.splice(index, 1);
          draw();
          list.children[Math.min(index, entries.length - 1)].querySelector('input').focus();
        });
        remove.setAttribute(
          'aria-label',
          t(title + ' ' + (index + 1) + '번 삭제', 'Remove ' + title + ' ' + (index + 1)),
        );
        return styled('div', 'rule', ...controls, entries.length > 1 && remove);
      }),
    );
    add.hidden = entries.length >= 10;
  }
  draw();
  group.append(list, add);
  return group;
}
