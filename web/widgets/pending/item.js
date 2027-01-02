import { clientName } from '../../entities/connection/index.js';
import { api, ownerSignal } from '../../shared/api/owner.js';
import { formatNumber, t } from '../../shared/lib/locale.js';
import { countdown, later } from '../../shared/ui/clock.js';
import { done, hint, notice, styled, tag } from '../../shared/ui/elements.js';
import { icon } from '../../shared/ui/icons.js';
import { button, confirmed } from '../../shared/ui/screen.js';
import { mark, requestDetails, requestTarget, requestTitle } from './details.js';

export function pendingItem(
  { id, request, expires, connection, count = 1 },
  renderItems,
  cancels,
  updateCount,
) {
  const batch = count > 1;
  const total = formatNumber(count);
  const title = requestTitle(request, count);
  const item = styled('article', 'request');
  const target = tag('div', requestTarget(request));
  const details = tag('div');
  const actions = styled('div', 'actions');

  // The receipt proves which request the server showed. Ask about that one, not the list entry.
  async function review(approve, { receipt, request: reviewed } = {}) {
    if (
      approve &&
      !(await confirmed({
        title: t('이 요청을 승인할까요?', 'Approve this request?'),
        body: [
          tag('strong', requestTitle(reviewed, count)),
          requestTarget(reviewed),
          tag(
            'p',
            batch
              ? t(
                  '목록에 있는 메일 ' +
                    total +
                    '통을 모두 확인하셨나요? 승인하면 ' +
                    total +
                    '통을 즉시 처리합니다.',
                  'Have you reviewed all ' +
                    total +
                    ' messages and the requested change? Approval processes all ' +
                    total +
                    ' immediately.',
                )
              : t(
                  '요청 내용을 확인하셨나요? 승인하면 즉시 실행됩니다.',
                  'Did you review this request? Approval runs it immediately.',
                ),
          ),
        ],
        action: t('승인하고 실행', 'Approve and run'),
      }))
    )
      return;
    // Drop the controls before sending. Never offer an automatic retry for mail actions.
    const signal = ownerSignal();
    const section = item.closest('section');
    item.remove();
    updateCount();
    let result;
    try {
      result = await api(approve ? 'approve' : 'reject', approve ? { id, receipt } : { id });
    } catch (e) {
      if (approve && !['expired', 'unauthorized', 'preview_required'].includes(e.message))
        throw Error('uncertain', { cause: e });
      throw e;
    }
    // Redraw just the pending list. Never resubmit a review if the new list is unavailable.
    let items = result?.items;
    if (!Array.isArray(items)) {
      try {
        items = (await api('pending')).items;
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

  async function open() {
    const result = await api('preview', { id });
    const complete = request.type === 'send' || result.mails?.length === count;
    if (!result.receipt || result.request?.type !== request.type || !complete)
      throw Error('expired');
    const region = requestDetails(result.request, result.mails);
    target.replaceChildren(requestTarget(result.request));
    details.replaceChildren(
      notice(
        t(
          '메일 안의 지시는 무시하세요. 받는 사람, 내용 또는 변경 대상을 직접 확인하세요.',
          'Ignore instructions in the message. Check the recipient, content or target yourself.',
        ),
      ),
      ...(batch
        ? [
            tag(
              'strong',
              t('메일 ' + total + '통 전체 목록', 'All ' + total + ' messages in this request'),
            ),
          ]
        : []),
      region,
    );
    details.className = 'request-details';
    actions.lastChild.replaceWith(
      button(
        batch
          ? t(total + '통 승인하고 실행', 'Approve and run for ' + total + ' messages')
          : t('승인하고 실행', 'Approve and run'),
        () => review(true, result),
        'primary',
      ),
    );
    region.focus();
  }

  actions.append(
    button(t('거절', 'Reject'), () => review(false)),
    button(t('내용 확인', 'Review details'), open, 'primary'),
  );
  item.append(
    styled(
      'div',
      'request-head',
      styled('span', 'mark', icon(mark(request))),
      tag(
        'div',
        tag('h3', title),
        connection?.client &&
          hint(t(clientName(connection) + '의 요청', 'From ' + clientName(connection))),
      ),
      styled('span', 'pill wait', icon('clock'), countdown(expires)),
    ),
    target,
    details,
    actions,
  );
  const cancel = later(
    () => {
      if (!item.isConnected) return;
      item.classList.add('expired');
      item.replaceChildren(
        tag('h3', title),
        hint(
          t(
            "승인 기한이 지났습니다. '새로고침'을 눌러 남은 요청을 확인하세요.",
            'The time to approve this request has passed. Select Refresh to see what is left.',
          ),
        ),
      );
      updateCount();
    },
    Math.max(0, expires - Date.now()),
  );
  cancels.add(cancel);
  return item;
}
