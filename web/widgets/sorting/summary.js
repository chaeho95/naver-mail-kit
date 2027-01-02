import { scannedPercent } from '../../entities/sort/index.js';
import { t, formatNumber } from '../../shared/lib/locale.js';
import { folder, hint, notice, stack, styled, tag } from '../../shared/ui/elements.js';
import { icon } from '../../shared/ui/icons.js';

// Background approval is intentionally distinct from the per-connection automatic rules.
export function sortScope({ folders, destinations, rules }) {
  const categories = {
    work: t('업무', 'Work'),
    delivery: t('배송', 'Delivery'),
    promotion: t('광고', 'Promotions'),
    shopping: t('쇼핑', 'Shopping'),
    finance: t('금융', 'Finance'),
    newsletter: t('뉴스레터', 'Newsletters'),
    review: t('직접 확인', 'Review'),
  };
  const moves = (...rows) =>
    styled(
      'ul',
      'moves',
      ...rows.map(([from, to]) => tag('li', tag('span', from), icon('arrow'), to)),
    );
  return styled(
    'div',
    'stack scope',
    tag(
      'div',
      tag(
        'h3',
        t(
          '정리할 원본 폴더 ' + formatNumber(folders.length) + '개',
          'Source folders (' + formatNumber(folders.length) + ')',
        ),
      ),
      styled('ul', 'folders', ...folders.map((name) => tag('li', folder(name)))),
    ),
    tag(
      'div',
      tag('h3', t('분류별 이동 경로', 'Where mail will move')),
      moves(
        ...Object.entries(destinations).map(([category, name]) => [
          categories[category],
          folder(name),
        ]),
      ),
    ),
    rules.length &&
      tag(
        'div',
        tag('h3', t('보낸 사람별 분류 기준', 'Sender rules')),
        moves(
          ...rules.map(({ sender, domain, category }) => [
            tag(
              'span',
              tag('small', sender ? t('주소', 'Address') : t('도메인', 'Domain'), ' '),
              tag('bdi', sender ?? domain),
            ),
            tag('strong', categories[category]),
          ]),
        ),
      ),
  );
}

export function sortReason(reason) {
  switch (reason) {
    case 'budget':
      return t(
        '앱의 월별 사용 기준에 도달했습니다. Vercel과 Upstash의 사용량도 확인하세요. 승인 기한이 지나면 남은 메일로 새 계획을 요청하세요.',
        'The app reached a monthly threshold. Check Vercel and Upstash usage. If approval expires, request a new plan for the remaining mail.',
      );
    case 'queue':
      return t(
        '백그라운드 작업이 이어지지 않았습니다. Vercel의 Queues 설정과 배포 상태를 확인하세요.',
        'The background task stalled. Check Vercel Queues and the deployment.',
      );
    case 'interrupted':
      return t(
        '작업이 중단됐습니다. 네이버에서 최근 이동 결과를 확인하세요.',
        'Sorting stopped. Check recent moves in Naver Mail.',
      );
    case 'mailbox':
      return t(
        '네이버의 IMAP 연결과 폴더 이름을 확인하세요.',
        'Check IMAP access and folder names in Naver Mail.',
      );
    case 'revoked':
      return t('AI 연결이 해제됐습니다.', 'The AI connection was revoked.');
    case 'limit':
      return t(
        '작업 한도에 도달했습니다. 남은 메일은 폴더를 나눠 정리하세요.',
        'The job reached its limit. Split the remaining mail by folder.',
      );
    case 'expired':
      return t('유효 시간이 지났습니다.', 'The time limit elapsed.');
    default:
      return '';
  }
}

export function sortProgress(job) {
  const { scanned, total, moved, review, unconfirmed, alert } = job;
  const progress = tag('progress');
  progress.max = Math.max(1, total);
  progress.value = Math.min(progress.max, scanned);
  progress.setAttribute('aria-label', t('전체 메일 확인 진행률', 'Message scan progress'));
  const delivery = {
    sent: t(
      '네이버 발송 서버가 안내 메일을 접수했습니다.',
      'Naver accepted the notification for delivery.',
    ),
    failed: t(
      '결과 메일 발송 여부가 불분명해 다시 보내지 않습니다. 위의 처리 건수를 확인하세요.',
      'Delivery is unconfirmed. To avoid duplicate emails, we will not retry. Check the counts above.',
    ),
    limited: t(
      '이번 달 결과 메일 발송 한도인 30회에 도달해 메일을 보내지 않았습니다.',
      'No email was sent because the monthly limit of 30 sorting notifications was reached.',
    ),
    pending: t('안내 메일을 발송하고 있습니다.', 'Sending the notification.'),
  };
  return stack(
    styled(
      'div',
      'figure',
      tag('strong', scannedPercent(job) + '%'),
      tag(
        'span',
        t(
          '전체 ' + formatNumber(total) + '통 중 ' + formatNumber(scanned) + '통 확인',
          formatNumber(scanned) + ' of ' + formatNumber(total) + ' messages checked',
        ),
      ),
    ),
    progress,
    styled(
      'dl',
      'counts',
      ...[
        [t('이동 완료', 'Moved'), moved],
        [t('직접 확인', 'For review'), review],
        [t('결과 미확인', 'Unconfirmed'), unconfirmed],
      ].map(([label, n]) => tag('div', tag('dt', label), tag('dd', formatNumber(n)))),
    ),
    unconfirmed > 0 &&
      notice(
        t(
          '결과를 확인하지 못한 메일은 다시 옮기지 않습니다. 원래 폴더와 이동할 폴더를 네이버에서 직접 확인하세요.',
          'Unconfirmed moves are skipped. Check both folders in Naver Mail before taking further action.',
        ),
      ),
    Object.hasOwn(delivery, alert) && hint(delivery[alert]),
  );
}
