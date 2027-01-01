import { t } from '../../shared/lib/locale.js';
import { styled, tag, notice, row } from '../../shared/ui/elements.js';
import { screen } from '../../shared/ui/screen.js';

export function securityPanel(notices) {
  const labels = {
    installed: t('설치 완료', 'Installation complete'),
    recovered: t('패스키 복구 완료', 'Passkey recovery complete'),
    connected: t('새 AI 연결 허용', 'New AI connection allowed'),
    policy: t('자동 승인 설정 변경', 'Automatic approval changed'),
    access: t('인증 시도 여러 차례 거절', 'Repeated sign-in attempts rejected'),
    replay: t(
      '인증 코드 또는 토큰 재사용으로 연결 차단',
      'Connection blocked after code or token reuse',
    ),
  };
  const deliveryLabels = {
    sent: t('발송 서버 접수', 'Accepted by mail server'),
    failed: t('발송 미확인', 'Send unconfirmed'),
    pending: t('발송 처리 중', 'Sending'),
    limited: t('발송 제한', 'Rate limited'),
  };
  const format = new Intl.DateTimeFormat(t('ko-KR', 'en-US'), {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const events = notices
    .filter(
      (event) =>
        Object.hasOwn(labels, event?.kind) &&
        Object.hasOwn(deliveryLabels, event.delivery) &&
        Number.isFinite(event.at) &&
        Number.isFinite(new Date(event.at).valueOf()),
    )
    .slice(0, 8);
  const attention = events.some((event) => ['access', 'replay'].includes(event.kind));
  const panel = styled(
    'details',
    'security',
    tag(
      'summary',
      t('보안 알림', 'Security alerts') + ' (' + events.length + ')',
      attention && styled('span', 'flag', t('확인 필요', 'Review')),
    ),
    tag(
      'div',
      tag(
        'p',
        t(
          '최근 24시간의 알림을 최대 8건까지 표시합니다. 메일이 오지 않으면 위의 ‘새로고침’을 눌러 발송 상태를 확인하세요. ‘발송 서버 접수’ 후에도 배달이 지연되거나 누락될 수 있습니다.',
          'Up to 8 alerts from the past 24 hours. If an email is missing, select Refresh above to check its status. Delivery may be delayed or fail even if the mail server accepted it.',
        ),
      ),
      events.length &&
        notice(
          t(
            '모르는 AI 연결은 바로 해제하세요. 직접 설치하거나 복구하지 않았다면 네이버에서 이 앱 비밀번호를 삭제하고 Vercel 계정과 배포를 확인하세요.',
            'Disconnect unfamiliar AI connections. If you did not install or recover this server, revoke its app password in Naver and check your Vercel account and deployments.',
          ),
        ),
      ...events.map(({ kind, at, delivery }) =>
        tag(
          'div',
          tag('strong', labels[kind]),
          row(tag('time', format.format(at)), tag('span', deliveryLabels[delivery])),
        ),
      ),
    ),
  );
  panel.open = screen.querySelector('.security')?.open ?? false;
  return panel;
}
