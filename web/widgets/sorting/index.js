import { isActive, stateText, stateTone } from '../../entities/sort/index.js';
import { formatNumber, t, timestamp } from '../../shared/lib/locale.js';
import { countdown, later } from '../../shared/ui/clock.js';
import {
  card,
  hint,
  link,
  notice,
  pill,
  row,
  stack,
  steps,
  styled,
  tag,
} from '../../shared/ui/elements.js';
import { icon } from '../../shared/ui/icons.js';
import { copyButton, sessionLimit } from '../../shared/ui/screen.js';
import { sortControls } from './controls.js';
import { sortProgress, sortReason, sortScope } from './summary.js';

const unavailable = () =>
  notice(
    t(
      '백그라운드 정리를 사용할 수 없습니다. Vercel의 운영 배포와 Queues 설정을 확인하세요.',
      'Background sorting is unavailable. Check the production deployment and Vercel Queues.',
    ),
  );

// Sorting needs an AI that may request changes. Say what is missing before the owner asks for a plan.
function missingAccess(access) {
  const go = (text) => Object.assign(tag('a', text), { href: '#ai' });
  if (access === 'none')
    return notice(
      t(
        '먼저 AI를 연결해야 정리를 요청할 수 있습니다. ',
        'Connect an AI before you ask for a plan. ',
      ),
      go(t('AI 연결하기', 'Connect an AI')),
    );
  return notice(
    t(
      "지금 연결된 AI에는 정리를 요청할 권한이 없습니다. AI를 다시 연결하면서 '이동, 읽음 변경, 발송 요청'을 선택하세요. ",
      'No connected AI can request sorting. Reconnect one and select "Request moves, read status changes and sends". ',
    ),
    go(t('내 AI 연결 열기', 'Open My AI connections')),
  );
}

function introduction(available, access) {
  const example = t(
    "받은메일함에서 배송 안내만 기존 '배송' 폴더로 옮길 계획을 만들어 줘. 다른 폴더는 건드리지 말고 내 승인을 기다려 줘.",
    'Plan a move of delivery notices from my inbox to my existing Delivery folder. Leave other folders alone and wait for my approval.',
  );
  return stack(
    available ? access !== 'ready' && missingAccess(access) : unavailable(),
    card(
      tag('h2', t('쌓인 메일을 한 번에 정리하기', 'Sort accumulated mail in one pass')),
      steps(
        t(
          'AI에 원본 폴더 하나와 옮길 폴더 하나를 알려 주고 계획을 요청하세요. 원본을 생략하면 이미 정리한 폴더도 포함될 수 있습니다.',
          'Give your AI one source folder and one destination and ask for a plan. If you leave out the source, the plan may include folders you already organized.',
        ),
        t(
          '이 화면에 계획이 나타나면 15분 안에 폴더와 분류 기준을 확인하고 승인하세요.',
          'When the plan appears here, check the folders and rules and approve it within 15 minutes.',
        ),
        t(
          "'정리 중'이 보이면 창을 닫아도 됩니다. 멈추고 싶으면 이 화면에서 '정리 중지'를 누르세요.",
          'You can close the window once you see Running. To stop, come back and select Stop sorting.',
        ),
      ),
      tag('h3', t('AI에 이렇게 요청하세요', 'Ask your AI like this')),
      styled('blockquote', 'example', example),
      row(
        copyButton(
          t('요청문 복사', 'Copy request'),
          example,
          t('요청문을 복사했습니다.', 'Request copied.'),
        ),
        link('practice', t('정리 요청 예시', 'Example requests')),
      ),
    ),
  );
}

export function sortPanel(job, available, load, access = 'ready') {
  if (!job) return introduction(available, access);
  const { state, expires } = job;
  const active = isActive(job);
  const panel = stack(active && !available && unavailable());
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
  if (active && expires - Date.now() <= sessionLimit)
    later(
      () => {
        if (panel.isConnected)
          panel.replaceWith(sortPanel({ ...job, state: 'expired' }, available, load, access));
      },
      Math.max(0, expires - Date.now() + 1),
    );
  const deciding = state === 'pending' || state === 'paused';
  const reason = sortReason(job.reason);
  const controls = active && sortControls(job, available, load);
  panel.append(
    card(
      row(
        tag('h2', t(job.client + '가 요청한 정리', 'Sorting requested by ' + job.client)),
        pill(stateText(state), stateTone(state)),
      ),
      state === 'pending' &&
        tag(
          'p',
          t(
            '기존 메일 최대 ' + formatNumber(job.total) + '통을 한 번 정리합니다.',
            'One pass over up to ' + formatNumber(job.total) + ' existing messages.',
          ),
        ),
      active &&
        styled(
          'p',
          'deadline',
          icon('clock'),
          tag('strong', countdown(expires)),
          state === 'pending'
            ? t(
                timestamp(expires) + '까지 승인 (요청 후 최대 15분)',
                'Approve by ' + timestamp(expires) + ' (up to 15 minutes after the request)',
              )
            : t(timestamp(expires) + '까지 실행 가능', 'Authorized until ' + timestamp(expires)),
        ),
      state === 'running' &&
        hint(
          t(
            "대화창을 닫거나 로그아웃해도 정리가 계속됩니다. 멈추려면 '정리 중지'를 누르세요. 결과 메일이 오지 않으면 '진행 상황 확인'을 누르세요.",
            'Sorting continues when you close the chat or sign out. Use Stop sorting to stop the job. If the results email does not arrive, select Check progress.',
          ),
        ),
      reason && notice(reason),
      state !== 'pending' && sortProgress(job),
      !deciding && controls,
    ),
  );
  if (!deciding) {
    if (job.folders.length)
      panel.append(
        styled(
          'details',
          'card',
          tag('summary', t('폴더와 분류 기준 보기', 'View folders and sorting rules')),
          sortScope(job),
        ),
      );
    // A finished job leaves room for the next request.
    if (!active) panel.append(introduction(available, access));
    return panel;
  }
  panel.append(
    styled(
      'div',
      'split',
      stack(
        job.folders.some((name) => name.toUpperCase() !== 'INBOX') &&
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
        card(sortScope(job)),
      ),
      styled(
        'section',
        'card decision',
        tag('h2', t('승인하기 전에 확인하세요', 'Before you approve')),
        styled(
          'ul',
          'points',
          tag(
            'li',
            t(
              '요청 전에 도착한 메일만 제목과 발신자 조건으로 분류합니다. 제목이 로그인, 결제, 병원처럼 민감한 주제이거나 여러 기준에 해당하면 옮기지 않습니다. 본문에 민감한 정보가 있는지는 검사하지 않습니다.',
              'Sorting uses subjects and any sender rules. New arrivals, private topics such as sign-ins, payments or health, and conflicting matches stay in place. The sorter does not check bodies for sensitive information.',
            ),
          ),
          tag(
            'li',
            tag(
              'strong',
              t(
                '분류가 틀릴 수 있고 이 화면에서 이동을 되돌릴 수 없습니다.',
                'Mail can be misclassified and you cannot undo moves here.',
              ),
            ),
            ' ',
            t(
              "처음 승인한 시점부터 최대 7일간 추가 확인 없이 이동합니다. '정리 중'으로 바뀐 뒤 창을 닫으세요.",
              'Moves can run without further confirmation for up to 7 days from the first approval. Wait for Running before closing the window.',
            ),
          ),
          tag(
            'li',
            t(
              '대화창을 닫거나 로그아웃해도 작업이 이어지며 요금제와 사용량에 따라 비용이 발생할 수 있습니다. 안내서의 사용량은 예상치입니다. ',
              'Jobs can continue after you close the chat or sign out and may incur charges depending on your plan and usage. Usage figures in the guide are estimates. ',
            ),
            link('security', t('비용과 예상 사용량 확인', 'Check costs and usage estimates')),
          ),
        ),
        controls,
      ),
    ),
  );
  return panel;
}
