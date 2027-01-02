import { t } from '../../shared/lib/locale.js';

const labels = () => ({
  installed: t('설치 완료', 'Installation complete'),
  recovered: t('패스키 복구 완료', 'Passkey recovery complete'),
  connected: t('새 AI 연결 허용', 'New AI connection allowed'),
  policy: t('자동 승인 설정 변경', 'Automatic approval changed'),
  access: t('인증 시도 여러 차례 거절', 'Repeated sign-in attempts rejected'),
  replay: t(
    '인증 코드 또는 토큰 재사용으로 연결 차단',
    'Connection blocked after code or token reuse',
  ),
});
const deliveries = () => ({
  sent: t('발송 서버 접수', 'Accepted by mail server'),
  failed: t('발송 미확인', 'Send unconfirmed'),
  pending: t('발송 처리 중', 'Sending'),
  limited: t('발송 제한', 'Rate limited'),
});

export function readAlerts(notices) {
  const label = labels();
  const delivery = deliveries();
  return (Array.isArray(notices) ? notices : [])
    .filter(
      (event) =>
        Object.hasOwn(label, event?.kind) &&
        Object.hasOwn(delivery, event.delivery) &&
        Number.isFinite(event.at) &&
        Number.isFinite(new Date(event.at).valueOf()),
    )
    .slice(0, 8)
    .map((event) => ({
      at: event.at,
      label: label[event.kind],
      delivery: delivery[event.delivery],
      urgent: ['access', 'replay'].includes(event.kind),
    }));
}
