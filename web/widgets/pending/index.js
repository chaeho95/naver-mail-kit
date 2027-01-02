import { t } from '../../shared/lib/locale.js';
import { hint, row, styled, tag } from '../../shared/ui/elements.js';
import { icon } from '../../shared/ui/icons.js';
import { button } from '../../shared/ui/screen.js';
import { pendingItem } from './item.js';

export function pendingPanel(initialItems, load, onCount = () => {}) {
  const heading = tag('h2');
  heading.tabIndex = -1;
  const list = styled('div', 'requests');
  const empty = styled(
    'div',
    'empty',
    icon('check'),
    tag('strong', t('지금 승인할 요청이 없습니다.', 'Nothing needs your approval.')),
    hint(
      t(
        "AI에 메일 이동이나 발송을 요청하면 여기에 나타납니다. 방금 요청했다면 '새로고침'을 누르세요.",
        'Requests to move or send mail appear here. If your AI just made one, select Refresh.',
      ),
    ),
  );
  const cancels = new Set();
  const updateCount = () => {
    const count = list.querySelectorAll('.request:not(.expired)').length;
    heading.textContent = t('승인 대기', 'Pending requests') + ' (' + count + ')';
    empty.hidden = list.children.length > 0;
    onCount(count);
  };
  function renderItems(items) {
    for (const cancel of cancels) cancel();
    cancels.clear();
    list.replaceChildren(
      ...items.map((item) => pendingItem(item, renderItems, cancels, updateCount)),
    );
    updateCount();
  }
  renderItems(initialItems);
  return styled(
    'section',
    'card pending',
    row(heading, button([icon('refresh'), t('새로고침', 'Refresh')], load)),
    hint(
      t(
        '요청한 시점부터 15분 동안만 승인할 수 있습니다.',
        'You can approve each request for 15 minutes after it was created.',
      ),
    ),
    list,
    empty,
  );
}
