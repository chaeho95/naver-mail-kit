import { t, formatNumber } from '../../shared/lib/locale.js';
import { tag, row, badge, notice, link } from '../../shared/ui/elements.js';

const free = 500_000;
const metrics = ['commands', 'ticks', 'bytes'];
function available(usage) {
  return metrics.every(
    (key) =>
      Number.isSafeInteger(usage?.[key]) &&
      usage[key] >= 0 &&
      Number.isSafeInteger(usage.limits?.[key]) &&
      usage.limits[key] > 0,
  );
}

// Display a short warning before the approval controls. The full breakdown
// stays below the controls so that stopping an active job remains convenient.
export function usageAlert(usage) {
  if (!available(usage)) return null;
  const { limits, commands } = usage;
  const near = metrics.filter((k) => usage[k] >= limits[k] * 0.8);
  if (!near.length) return null;
  const names = {
    commands: t('Redis 명령', 'Redis commands'),
    ticks: t('정리 처리 횟수', 'sorting steps'),
    bytes: t('예상 통신량', 'estimated traffic'),
  };
  const reached = near.filter((k) => usage[k] >= limits[k]);
  const labels = (reached.length ? reached : near).map((k) => names[k]).join(', ');
  const alert = notice(
    reached.length
      ? t(
          '이번 달 전체 정리 한도에 도달했습니다(' + labels + '). ',
          'You have reached a monthly sorting limit (' + labels + '). ',
        )
      : t(
          '이번 달 전체 정리 한도에 가까워졌습니다(' + labels + '). ',
          'You are close to a monthly sorting limit (' + labels + '). ',
        ),
  );
  alert.setAttribute('role', 'status');
  alert.append(
    commands >= free * 0.8
      ? t(
          'Redis 명령 추정치도 Free 기준의 80% 이상입니다. 한도를 소진하면 메일 작업과 보안 알림이 중단될 수 있습니다. ',
          'Estimated Redis commands are also at or above 80% of the Free allowance. Mail actions and security alerts may stop at the limit. ',
        )
      : '',
    t('Vercel과 Upstash에서 사용량을 확인하세요. ', 'Check usage in Vercel and Upstash. '),
    Object.assign(tag('a', t('이달의 사용량 보기', 'View monthly usage')), {
      href: '#storage-usage',
    }),
  );
  return alert;
}

function gigabytes(bytes) {
  // Do not round a value just below the pause threshold up to 4 GB.
  if (bytes > 0 && bytes < 1_000_000) return t('1 MB 미만', 'Under 1 MB');
  return formatNumber(Math.floor(bytes / 1_000_000) / 1000) + ' GB';
}

export function usagePanel(usage) {
  const panel = tag('section', tag('h2', t('이달의 Redis 사용량', 'Monthly Redis usage')));
  panel.id = 'storage-usage';
  if (!available(usage)) {
    panel.append(
      tag(
        'p',
        t(
          '지금은 사용량을 확인할 수 없습니다. Vercel과 Upstash에서 확인하세요.',
          'Usage is unavailable. Check Vercel and Upstash.',
        ),
      ),
    );
    return panel;
  }
  const { limits } = usage;
  function meter(key, label, format = formatNumber) {
    const bar = tag('progress');
    bar.max = limits[key];
    bar.value = Math.min(usage[key], limits[key]);
    const values = format(usage[key]) + ' / ' + format(limits[key]);
    bar.setAttribute('aria-label', label);
    bar.setAttribute('aria-valuetext', values);
    panel.append(row(tag('strong', label), tag('span', values)), bar);
  }
  panel.append(
    row(
      tag('strong', t('이 앱의 전체 정리 한도', 'Monthly sorting limits in this app')),
      badge(usage.month + ' UTC'),
    ),
    tag(
      'p',
      t(
        '이 서버의 월 추정치입니다. 화면을 새로고침하면 아래 한도 중 하나라도 80%에 도달했을 때 위에 경고가 표시됩니다. 명령 수나 처리 횟수가 한도에 도달하거나 다음 묶음으로 예상 통신량이 한도를 넘으면 정리를 일시 중지합니다.',
        'Monthly estimates for this server. Refresh to see a warning at 80% of any limit. Sorting pauses when commands or steps reach their limits, or the next batch would exceed the traffic limit.',
      ),
    ),
  );
  meter('commands', t('Redis 명령 수', 'Redis commands'));
  meter('ticks', t('전체 정리 처리 횟수', 'Sorting steps'));
  meter('bytes', t('정리 중 예상 Redis 통신량', 'Estimated Redis traffic for sorting'), gigabytes);
  panel.append(
    row(
      tag('strong', t('Redis Free 기준 명령 수', 'Redis Free command reference')),
      tag('span', formatNumber(usage.commands) + ' / ' + formatNumber(free)),
    ),
    tag(
      'p',
      t(
        '위 명령 수를 Redis Free의 월 제공량과 비교했습니다. 다른 앱의 사용량은 빠져 있습니다. 이 앱의 한도는 요금 청구를 차단하지 않습니다. 실제 사용량과 비용은 Vercel과 Upstash에서 확인하세요.',
        'The same command count is shown against the monthly Redis Free allowance. Other apps are excluded. These limits do not prevent charges. Check actual usage and costs in Vercel and Upstash.',
      ),
    ),
    link('security', t('비용과 한도 확인', 'Check costs and limits')),
  );
  return panel;
}
