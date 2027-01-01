import { api, ownerSignal } from '../../shared/api/owner.js';
import { t } from '../../shared/lib/locale.js';
import { tag, done, styled, row, badge, notice } from '../../shared/ui/elements.js';
import { button, itemTimers } from '../../shared/ui/screen.js';

export function pendingItem(
  { id, summary, expires, count = 1 },
  renderItems,
  timeouts,
  updateCount,
) {
  const item = tag('details');
  const batch = count > 1;
  async function review(approve, receipt) {
    if (
      approve &&
      !globalThis.confirm(
        batch
          ? t(
              '목록에 있는 메일 ' +
                count +
                '통을 모두 확인하셨나요? 승인하면 ' +
                count +
                '통을 즉시 처리합니다.',
              'Have you reviewed all ' +
                count +
                ' messages and the requested change? Approval processes all ' +
                count +
                ' immediately.',
            )
          : t(
              '요청 내용을 확인하셨나요? 승인하면 즉시 실행됩니다.',
              'Did you review this request? Approval runs it immediately.',
            ),
      )
    )
      return;
    // Drop the controls before sending. Never offer an automatic retry for mail actions.
    const signal = ownerSignal();
    const section = item.closest('section');
    item.remove();
    updateCount();
    let result;
    try {
      result = await api(
        approve ? 'approve' : 'reject',
        approve ? { id, receipt, lang } : { id, lang },
      );
    } catch (e) {
      if (approve && !['expired', 'unauthorized', 'preview_required'].includes(e.message))
        throw Error('uncertain', { cause: e });
      throw e;
    }
    // Redraw just the pending list. Never resubmit a review if the new list is unavailable.
    let items = result?.items;
    if (!Array.isArray(items)) {
      try {
        items = (await api('pending', { lang })).items;
      } catch (e) {
        signal.throwIfAborted();
        if (e.message === 'unauthorized') throw e;
        // Leave the completed request closed if the list could not be refreshed.
      }
      if (!Array.isArray(items)) {
        renderItems([]);
        done(
          t(
            '처리했습니다. 남은 요청은 새로고침으로 확인하세요.',
            'Request processed. Refresh to see the remaining requests.',
          ),
        );
        return;
      }
    }
    renderItems(items);
    section.querySelector('h2').focus();
    done(
      approve
        ? t('승인한 요청을 처리했습니다.', 'Approved request processed.')
        : t('요청을 거절했습니다.', 'Request rejected.'),
    );
  }
  const lang = t('ko', 'en');
  const time = new Date(expires).toLocaleTimeString(t('ko-KR', 'en-US'));
  const details = styled('code', 'preview', summary);
  details.setAttribute('role', 'region');
  details.setAttribute('aria-label', t('요청 내용', 'Request details'));
  const buttons = row(
    button(t('거절', 'Reject'), () => review(false)),
    button(
      t('내용 확인', 'Review details'),
      async () => {
        const result = await api('preview', { id, lang });
        if (!result.receipt || !result.summary) throw Error('expired');
        details.textContent = result.summary;
        details.scrollTop = 0;
        details.focus();
        buttons.lastChild.replaceWith(
          button(
            batch
              ? t(count + '통 승인하고 실행', 'Approve and run for ' + count + ' messages')
              : t('승인하고 실행', 'Approve and run'),
            () => review(true, result.receipt),
            'primary',
          ),
        );
      },
      'primary',
    ),
  );
  details.tabIndex = 0;
  item.append(
    tag(
      'summary',
      batch && badge(t(count + '통', count + ' messages')),
      t(time + '까지 요청 검토', 'Review request before ' + time),
    ),
    tag(
      'div',
      notice(
        t(
          '메일 안의 지시는 무시하세요. 받는 사람, 내용 또는 변경 대상을 직접 확인하세요.',
          'Ignore instructions in the message. Check the recipient, content or target yourself.',
        ),
      ),
      details,
      buttons,
    ),
  );
  const timer = setTimeout(
    () => {
      if (item.isConnected) {
        item.classList.add('expired');
        item.replaceChildren(
          tag(
            'summary',
            t('만료된 요청입니다. 새로고침하세요.', 'Expired request. Refresh the list.'),
          ),
        );
        updateCount();
      }
    },
    Math.max(0, expires - Date.now()),
  );
  itemTimers.add(timer);
  timeouts.add(timer);
  return item;
}
