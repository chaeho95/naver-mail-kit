import { t } from '../../shared/lib/locale.js';
import { tag, styled, row } from '../../shared/ui/elements.js';
import { itemTimers, button } from '../../shared/ui/screen.js';
import { pendingItem } from './item.js';

export function pendingPanel(initialItems, load) {
  const heading = tag('h2');
  heading.tabIndex = -1;
  const list = styled('div', 'pending');
  const timeouts = new Set();
  const updateCount = () => {
    const count = list.querySelectorAll('details:not(.expired)').length;
    heading.textContent = t('승인 대기', 'Pending requests') + ' (' + count + ')';
  };
  function renderItems(items) {
    for (const timer of timeouts) {
      clearTimeout(timer);
      itemTimers.delete(timer);
    }
    timeouts.clear();
    list.replaceChildren(
      ...items.map((item) => pendingItem(item, renderItems, timeouts, updateCount)),
    );
    updateCount();
  }
  renderItems(initialItems);
  return tag(
    'section',
    row(heading, button(t('새로고침', 'Refresh'), load)),
    tag(
      'p',
      t(
        '요청한 시점부터 15분 동안만 승인할 수 있습니다.',
        'You can approve each request for 15 minutes after it was created.',
      ),
    ),
    list,
  );
}
