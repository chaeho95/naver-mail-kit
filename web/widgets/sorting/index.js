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
            '처음에는 AI에 원본 폴더 하나와 옮길 폴더 하나를 지정하세요. 원본을 생략하면 이미 정리한 폴더도 포함될 수 있습니다.',
            'Start with one source folder and one destination. If you leave out the source, the plan may include folders you already organized.',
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
              timestamp(expires) + '까지 승인 (요청 후 최대 15분)',
              'Approve by ' + timestamp(expires) + ' (up to 15 minutes after the request)',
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
          "대화창을 닫거나 로그아웃해도 정리가 계속됩니다. 멈추려면 '정리 중지'를 누르세요. 결과 메일이 오지 않으면 '진행 상황 확인'을 누르세요.",
          'Sorting continues when you close the chat or sign out. Use Stop sorting to stop the job. If the results email does not arrive, select Check progress.',
        ),
      ),
    );
  const reason = sortReason(job.reason);
  if (reason) panel.append(notice(reason));
  if (state === 'pending' || state === 'paused') {
    if (job.folders.some((folder) => folder.toUpperCase() !== 'INBOX'))
      panel.append(
        notice(
          state === 'pending'
            ? t(
                "받은메일함 외의 폴더가 포함되어 있습니다. 이미 정리한 메일도 이동할 수 있습니다. 원하지 않는 폴더가 있으면 '정리 계획 거절'을 누르고 원본을 지정해 다시 요청하세요.",
                'This plan includes folders other than INBOX. Previously sorted mail may move again. If the list is wrong, select Reject sorting plan and ask for a new plan with specific source folders.',
              )
            : t(
                '받은메일함 외의 폴더가 포함되어 있습니다. 남은 메일을 계속 옮기기 전에 원본 폴더를 다시 확인하세요.',
                'This plan includes folders other than INBOX. Check the sources before resuming.',
              ),
        ),
      );
    panel.append(
      sortScope(job),
      tag(
        'p',
        t(
          '요청 전에 도착한 메일만 제목과 발신자 조건으로 분류합니다. 제목이 가려졌거나 여러 기준에 해당하면 옮기지 않습니다. 본문에 민감한 정보가 있는지는 검사하지 않습니다.',
          'Sorting uses subjects and any sender rules. New arrivals, masked subjects and conflicting matches stay in place. The sorter does not check bodies for sensitive information.',
        ),
      ),
      notice(
        t(
          "분류가 틀릴 수 있습니다. 처음 승인한 시점부터 최대 7일간 추가 확인 없이 이동합니다. 이 화면에서 이동을 되돌릴 수 없습니다. '정리 중'으로 바뀐 뒤 창을 닫으세요.",
          'Mail can be misclassified. Moves can run without further confirmation for up to 7 days from the first approval. You cannot undo them here. Wait for Running before closing the window.',
        ),
      ),
      tag(
        'p',
        t(
          '사용량은 예상치입니다. 대화창을 닫거나 로그아웃해도 작업이 이어지며 요금제와 사용량에 따라 비용이 발생할 수 있습니다.',
          'Usage figures are estimates. Jobs can continue after you close the chat or sign out and may incur charges depending on your plan and usage.',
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
