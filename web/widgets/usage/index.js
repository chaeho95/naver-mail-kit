import { freeCommands, readUsage } from '../../entities/usage/index.js';
import { t, formatNumber } from '../../shared/lib/locale.js';
import { card, hint, link, notice, pill, row, styled, tag } from '../../shared/ui/elements.js';

// Display a short warning before the approval controls. The full breakdown has its own page.
export function usageAlert(usage) {
  const report = readUsage(usage);
  if (!report?.near.length) return null;
  const { near, reached, nearFree } = report;
  const labels = (reached.length ? reached : near).map((item) => item.label).join(', ');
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
    nearFree &&
      t(
        'Redis 명령 추정치도 Free 기준의 80% 이상입니다. 한도를 소진하면 메일 작업과 보안 알림이 중단될 수 있습니다. ',
        'Estimated Redis commands are also at or above 80% of the Free allowance. Mail actions and security alerts may stop at the limit. ',
      ),
    t('Vercel과 Upstash에서 사용량을 확인하세요. ', 'Check usage in Vercel and Upstash. '),
    Object.assign(tag('a', t('이달의 사용량 보기', 'View monthly usage')), { href: '#usage' }),
  );
  alert.setAttribute('role', 'status');
  return alert;
}

function gigabytes(bytes) {
  // Do not round a value just below the pause threshold up to 4 GB.
  if (bytes > 0 && bytes < 1_000_000) return t('1 MB 미만', 'Under 1 MB');
  return formatNumber(Math.floor(bytes / 1_000_000) / 1000) + ' GB';
}

function meter(label, used, limit, format = formatNumber) {
  const near = used >= limit * 0.8;
  const bar = tag('progress');
  bar.max = limit;
  bar.value = Math.min(used, limit);
  bar.className = used >= limit ? 'full' : near ? 'near' : '';
  const values = format(used) + ' / ' + format(limit);
  bar.setAttribute('aria-label', label);
  bar.setAttribute('aria-valuetext', values);
  return styled(
    'div',
    'meter',
    tag('h3', label),
    near &&
      pill(
        used >= limit ? t('한도 도달', 'Limit reached') : t('80% 이상', '80% or more'),
        used >= limit ? 'stop' : 'wait',
      ),
    styled(
      'div',
      'figure',
      tag('strong', Math.floor((used / limit) * 100) + '%'),
      tag('span', values),
    ),
    bar,
  );
}

export function usagePanel(usage) {
  const report = readUsage(usage);
  if (!report)
    return card(
      tag(
        'p',
        t(
          '지금은 사용량을 확인할 수 없습니다. Vercel과 Upstash에서 확인하세요.',
          'Usage is unavailable. Check Vercel and Upstash.',
        ),
      ),
    );
  const titles = {
    commands: t('Redis 명령 수', 'Redis commands'),
    ticks: t('전체 정리 처리 횟수', 'Sorting steps'),
    bytes: t('정리 중 예상 Redis 통신량', 'Estimated Redis traffic for sorting'),
  };
  return styled(
    'div',
    'split',
    card(
      row(
        tag('h2', t('이 앱의 전체 정리 한도', 'Monthly sorting limits in this app')),
        pill(report.month + ' UTC'),
      ),
      styled(
        'div',
        'meters',
        ...report.figures.map(({ key, used, limit }) =>
          meter(titles[key], used, limit, key === 'bytes' ? gigabytes : formatNumber),
        ),
      ),
      hint(
        t(
          '이 서버의 월 추정치이며 최신 값은 새로고침해야 보입니다. 한도 중 하나라도 80%에 도달하면 홈에 경고가 표시됩니다. 명령 수나 처리 횟수가 한도에 도달하거나 다음 묶음으로 예상 통신량이 한도를 넘으면 정리를 일시 중지합니다.',
          'Monthly estimates for this server. Refresh to see the latest values. The home page shows a warning at 80% of any limit. Sorting pauses when commands or steps reach their limits, or the next batch would exceed the traffic limit.',
        ),
      ),
    ),
    card(
      tag('h2', t('무료 제공량과 비교', 'Compared with the free allowance')),
      styled(
        'div',
        'meters',
        meter(
          t('Redis Free 기준 명령 수', 'Redis Free command reference'),
          usage.commands,
          freeCommands,
        ),
      ),
      hint(
        t(
          '위 명령 수를 Redis Free의 월 제공량과 비교했습니다. 다른 앱의 사용량은 빠져 있습니다. 이 앱의 한도는 요금 청구를 차단하지 않습니다. 실제 사용량과 비용은 Vercel과 Upstash에서 확인하세요.',
          'The same command count is shown against the monthly Redis Free allowance. Other apps are excluded. These limits do not prevent charges. Check actual usage and costs in Vercel and Upstash.',
        ),
      ),
      link('security', t('비용과 한도 확인', 'Check costs and limits')),
    ),
  );
}
