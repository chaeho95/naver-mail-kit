import { readAlerts } from '../../entities/alert/index.js';
import { t, timestamp } from '../../shared/lib/locale.js';
import { card, hint, pill, steps, styled, tag } from '../../shared/ui/elements.js';
import { icon } from '../../shared/ui/icons.js';

export function securityPanel(notices) {
  const events = readAlerts(notices);
  const list = styled(
    'ol',
    'events',
    ...events.map(({ at, label, delivery, urgent }) =>
      tag(
        'li',
        styled('span', urgent ? 'mark warn' : 'mark', icon(urgent ? 'warn' : 'shield')),
        tag(
          'div',
          tag('strong', label),
          tag('small', tag('time', timestamp(at)), t('알림 메일: ', 'Email: ') + delivery),
        ),
        urgent && pill(t('확인 필요', 'Review'), 'wait'),
      ),
    ),
  );
  const link = Object.assign(tag('a', t('내 AI 연결', 'My AI connections')), { href: '#ai' });
  return styled(
    'div',
    'split',
    card(
      tag('h2', t('최근 24시간', 'Past 24 hours') + ' (' + events.length + ')'),
      events.length
        ? list
        : styled(
            'div',
            'empty',
            icon('shield'),
            tag(
              'strong',
              t('최근 24시간 동안 알림이 없습니다.', 'No alerts in the past 24 hours.'),
            ),
          ),
      hint(
        t(
          "최근 24시간의 알림을 최대 8건까지 표시합니다. 메일이 오지 않으면 '새로고침'을 눌러 발송 상태를 확인하세요. '발송 서버 접수' 후에도 배달이 지연되거나 누락될 수 있습니다.",
          'Up to 8 alerts from the past 24 hours. If an email is missing, select Refresh to check its status. Delivery may be delayed or fail even if the mail server accepted it.',
        ),
      ),
    ),
    card(
      tag('h2', t('모르는 알림이 있다면', 'If you do not recognize an alert')),
      steps(
        t(
          [link, '에서 모르는 AI를 찾아 바로 연결을 해제하세요.'],
          ['In ', link, ', disconnect any AI you do not recognize.'],
        ),
        t(
          '직접 설치하거나 복구하지 않았다면 네이버에서 이 앱 비밀번호를 삭제하세요.',
          'If you did not install or recover this server, revoke its app password in Naver.',
        ),
        t('Vercel 계정과 배포를 확인하세요.', 'Check your Vercel account and deployments.'),
      ),
    ),
  );
}
