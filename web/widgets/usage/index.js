import { t, formatNumber } from '../../shared/lib/locale.js';
import { tag, row, badge, notice, link } from '../../shared/ui/elements.js';

export function usagePanel(usage) {
  const panel = tag('section', tag('h2', t('이달의 저장소 사용량', 'Monthly storage usage')));
  if (!Number.isSafeInteger(usage?.commands) || usage.commands < 0) {
    panel.append(
      tag(
        'p',
        t(
          '지금은 사용량을 확인할 수 없습니다. Upstash에서 확인하세요.',
          'Usage is unavailable. Check Upstash.',
        ),
      ),
    );
    return panel;
  }
  const free = 500000;
  const count = usage.commands;
  const meter = tag('progress');
  meter.max = free;
  meter.value = Math.min(count, free);
  meter.setAttribute(
    'aria-label',
    t('Redis Free 기준 예상 사용률', 'Estimated usage relative to Redis Free'),
  );
  panel.append(
    row(
      tag(
        'strong',
        t(
          '약 ' + formatNumber(count) + ' / 500,000회',
          'About ' + formatNumber(count) + ' of 500,000 commands',
        ),
      ),
      badge(usage.month + ' UTC'),
    ),
    meter,
    tag(
      'p',
      t(
        '이 서버가 추정한 Redis 명령 수입니다. 50만 회는 Free 플랜의 비교 기준입니다. 다른 앱의 사용량은 빠져 있습니다. 실제 요금제와 청구액은 서비스에서 확인하세요.',
        'Estimated Redis commands for this server only. The 500,000 reference is for the Free plan. Check your actual plan and charges with the provider.',
      ),
    ),
    count >= free * 0.8
      ? notice(
          t(
            '이 서버의 추정치가 Free 기준의 80% 이상입니다. 한도를 넘으면 메일 작업과 보안 알림이 중단될 수 있습니다. 대량 작업 전에 Upstash에서 실제 사용량을 확인하세요.',
            'Estimated usage has reached at least 80% of the Free plan reference. Mail actions and security alerts may stop at the limit. Check usage in Upstash before a large job.',
          ),
        )
      : '',
    link('security', t('비용과 한도 확인', 'Check costs and limits')),
  );
  return panel;
}
