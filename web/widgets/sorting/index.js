import { t, timestamp, formatNumber } from '../../shared/lib/locale.js';
import { byId, tag, styled, row, notice, link, badge } from '../../shared/ui/elements.js';
import { button, sessionLimit, itemTimers } from '../../shared/ui/screen.js';
import { sortControls } from './controls.js';
import { sortProgress, sortReason, sortScope } from './summary.js';

export function sortPanel(job, available, load) {
  async function refreshSort() {
    await load();
    byId('sort-heading')?.focus();
  }

  const heading = Object.assign(tag('h2', t('전체 메일 정리', 'Background mail sorting')), {
    id: 'sort-heading',
    tabIndex: -1,
  });
  const panel = styled(
    'section',
    'sorting',
    row(heading, button(t('진행 상황 확인', 'Check progress'), refreshSort)),
  );
  panel.setAttribute('aria-labelledby', heading.id);
  if (!available)
    panel.append(
      notice(
        t(
          '백그라운드 정리를 사용할 수 없습니다. Vercel의 운영 배포와 Queues 설정을 확인하세요.',
          'Background sorting is unavailable. Check the production deployment and Vercel Queues.',
        ),
      ),
    );
  if (!job) {
    if (available)
      panel.append(
        tag(
          'p',
          t(
            'AI에 정리할 폴더와 이동 기준을 알려 주세요. 여기서 한 번 승인하면 대화를 닫아도 정리가 이어집니다.',
            'Tell your AI which folders and sorting rules to use. Once you approve the plan here, sorting can continue after you close the chat.',
          ),
        ),
      );
    panel.append(link('practice', t('정리 요청 예시', 'Example requests')));
    return panel;
  }
  const statuses = {
    pending: t('일괄 승인 대기', 'Awaiting approval'),
    running: t('정리 중', 'Running'),
    paused: t('일시 중지', 'Paused'),
    completed: t('정리 완료', 'Completed'),
    cancelled: t('중지됨', 'Stopped'),
    expired: t('만료됨', 'Expired'),
  };
  const { state, expires } = job;
  const active = ['pending', 'paused', 'running'].includes(state);
  if (active && expires <= Date.now()) {
    panel.append(
      notice(
        t(
          '유효 시간이 지났습니다. 진행 상황을 다시 확인하세요.',
          'The time limit elapsed. Check progress for the latest status.',
        ),
      ),
    );
    return panel;
  }
  if (active && expires - Date.now() <= sessionLimit) {
    itemTimers.add(
      setTimeout(
        () => {
          if (panel.isConnected)
            panel.replaceWith(sortPanel({ ...job, state: 'expired' }, available, load));
        },
        Math.max(0, expires - Date.now() + 1),
      ),
    );
  }
  panel.append(row(tag('strong', job.client), badge(statuses[state])));
  if (active)
    panel.append(
      tag(
        'time',
        state === 'pending'
          ? t(
              timestamp(expires) + '까지 승인 (요청 후 15분)',
              'Approve by ' + timestamp(expires) + ' (15 minutes after the request)',
            )
          : t(timestamp(expires) + '까지 실행 가능', 'Authorized until ' + timestamp(expires)),
      ),
    );
  if (state === 'pending') {
    panel.append(
      tag(
        'strong',
        t(
          '기존 메일 최대 ' + formatNumber(job.total) + '통을 한 번 정리합니다.',
          'One pass over up to ' + formatNumber(job.total) + ' existing messages.',
        ),
      ),
    );
  } else {
    panel.append(sortProgress(job));
  }
  if (state === 'running')
    panel.append(
      tag(
        'p',
        t(
          '이제 대화와 브라우저를 닫아도 됩니다. 최신 결과는 ‘진행 상황 확인’을 누르면 볼 수 있습니다.',
          'You can now close the chat and browser. Use Check progress for the latest counts.',
        ),
      ),
    );
  const reason = sortReason(job.reason);
  if (reason) panel.append(notice(reason));
  if (state === 'pending' || state === 'paused') {
    panel.append(
      sortScope(job),
      tag(
        'p',
        t(
          '요청 후 도착한 메일은 제외합니다. 기준이 모호한 메일은 원래 폴더에 남깁니다.',
          'New arrivals are excluded. Unclear matches stay in the original folder.',
        ),
      ),
      notice(
        t(
          '분류가 틀릴 수 있습니다. 승인하면 최대 7일간 추가 확인 없이 이동하며 여기서 되돌릴 수 없습니다. ‘정리 중’으로 바뀐 뒤 창을 닫으세요.',
          'Mail can be misclassified. Approval allows moves for up to 7 days without further confirmation. You cannot undo them here. Wait for Running before closing the window.',
        ),
      ),
      tag(
        'p',
        t(
          '표시된 사용량은 예상치입니다. 승인 후 대화를 닫아도 작업이 이어지며 요금제와 사용량에 따라 비용이 발생할 수 있습니다.',
          'Usage figures are estimates. Approved jobs can keep running after you close the chat and may incur charges based on your plan and usage.',
        ),
      ),
      link('security', t('비용과 예상 사용량 확인', 'Check costs and usage estimates')),
    );
  } else if (job.folders.length) {
    panel.append(
      tag(
        'details',
        tag('summary', t('폴더와 분류 기준 보기', 'View folders and sorting rules')),
        sortScope(job),
      ),
    );
  }
  if (active) panel.append(sortControls(job, available, refreshSort));
  return panel;
}
