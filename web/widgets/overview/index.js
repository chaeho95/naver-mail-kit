import { readAlerts } from '../../entities/alert/index.js';
import { automatic } from '../../entities/connection/index.js';
import { isActive, needsOwner, scannedPercent, stateText } from '../../entities/sort/index.js';
import { readUsage } from '../../entities/usage/index.js';
import { formatNumber, t } from '../../shared/lib/locale.js';
import { countdown } from '../../shared/ui/clock.js';
import { card, hint, pill, styled, tag } from '../../shared/ui/elements.js';
import { icon } from '../../shared/ui/icons.js';

const go = (href, className, ...children) =>
  Object.assign(styled('a', className, ...children), { href });

// The remaining setup work, taken from the server's state. It disappears once everything is done.
export function startPanel({ connections, setupEnabled }) {
  const pending = setupEnabled === true;
  if (!pending && connections.length) return null;
  const step = (finished, title, ...body) =>
    styled(
      'li',
      finished ? 'finished' : '',
      finished && icon('check'),
      tag('div', tag('strong', title), ...(finished ? [] : body)),
    );
  return card(
    tag('h2', t('남은 설정', 'Finish setting up')),
    styled(
      'ol',
      'checklist',
      step(true, t('네이버 메일 등록', 'Naver Mail registered')),
      step(
        !pending,
        t('설치 코드 삭제', 'Remove the setup code'),
        tag(
          'p',
          t(
            '등록을 마쳤습니다. Vercel의 Production 환경 변수에서 NMAIL_SETUP_CODE만 삭제한 뒤 다시 배포하세요. NMAIL_VAULT_KEY와 KV_로 시작하는 Redis 설정은 그대로 두세요.',
            'Registration is complete. Remove only NMAIL_SETUP_CODE from your Vercel Production environment variables and redeploy. Keep NMAIL_VAULT_KEY and the Redis settings that start with KV_ unchanged.',
          ),
        ),
      ),
      step(
        connections.length > 0,
        t('AI 연결', 'Connect an AI'),
        tag(
          'p',
          t(
            'MCP 주소를 복사해 ChatGPT, Claude, Gemini 중 사용할 AI에 등록하세요.',
            'Copy the MCP URL and add it to ChatGPT, Claude or Gemini.',
          ),
        ),
        go('#ai', 'button primary', t('AI 연결하기', 'Connect an AI')),
      ),
    ),
  );
}

export function planPanel(sort) {
  if (!needsOwner(sort)) return null;
  const pending = sort.state === 'pending';
  return styled(
    'section',
    'card callout',
    styled('span', 'mark', icon('sort')),
    tag(
      'div',
      tag(
        'h2',
        pending
          ? t('정리 계획이 승인을 기다립니다', 'A sorting plan needs your approval')
          : t('전체 메일 정리가 멈췄습니다', 'Background sorting is paused'),
      ),
      tag(
        'p',
        pending
          ? t(
              sort.client +
                '가 기존 메일 최대 ' +
                formatNumber(sort.total) +
                '통을 정리하겠다고 요청했습니다.',
              sort.client +
                ' asked to sort up to ' +
                formatNumber(sort.total) +
                ' existing messages.',
            )
          : t(
              '이유를 확인하고 이어서 정리하거나 중지하세요.',
              'Check the reason, then resume or stop the job.',
            ),
      ),
      pending && styled('span', 'pill wait', icon('clock'), countdown(sort.expires)),
    ),
    go(
      '#sorting',
      'button primary',
      pending ? t('계획 검토', 'Review plan') : t('확인하기', 'Check'),
    ),
  );
}

export function overview({ connections, notices, usage, sort }) {
  const report = readUsage(usage);
  const alerts = readAlerts(notices);
  const urgent = alerts.filter((item) => item.urgent).length;
  const running = connections.filter(automatic).length;
  const line = (href, mark, label, value, tone) =>
    tag(
      'li',
      go(
        href,
        'line',
        icon(mark),
        tag('span', label),
        tone ? pill(value, tone) : tag('strong', value),
        icon('next'),
      ),
    );
  return styled(
    'section',
    'card summary',
    tag('h2', t('한눈에 보기', 'At a glance')),
    tag(
      'ul',
      line(
        '#ai',
        'link',
        t('연결된 AI', 'Connected AI'),
        connections.length
          ? t(connections.length + '개', formatNumber(connections.length))
          : t('없음', 'None'),
      ),
      running > 0 &&
        line(
          '#ai',
          'clock',
          t('자동 승인', 'Automatic approval'),
          t(running + '개 켜짐', running + ' on'),
          'wait',
        ),
      line(
        '#sorting',
        'sort',
        t('전체 메일 정리', 'Background sorting'),
        sort
          ? stateText(sort.state) +
              (sort.state === 'running' ? ' ' + scannedPercent(sort) + '%' : '')
          : t('없음', 'None'),
        needsOwner(sort) ? 'wait' : isActive(sort) ? 'good' : undefined,
      ),
      line(
        '#usage',
        'usage',
        t('이달의 사용량', 'Monthly usage'),
        report ? report.highest.percent + '%' : t('확인 불가', 'Unavailable'),
        report?.reached.length ? 'stop' : report?.near.length ? 'wait' : undefined,
      ),
      line(
        '#security',
        'shield',
        t('보안 알림', 'Security alerts'),
        urgent
          ? t(urgent + '건 확인 필요', urgent + ' to review')
          : alerts.length
            ? t(alerts.length + '건', formatNumber(alerts.length))
            : t('없음', 'None'),
        urgent ? 'wait' : undefined,
      ),
    ),
    report &&
      hint(
        t(
          '사용량은 세 가지 한도 중 가장 많이 쓴 항목의 비율입니다.',
          'Usage shows the highest of the three limits.',
        ),
      ),
  );
}
