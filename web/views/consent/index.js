import { readAccess, prepareAccess } from '../../entities/connection/index.js';
import { api } from '../../shared/api/owner.js';
import { t } from '../../shared/lib/locale.js';
import { check, badge, notice, tag, row } from '../../shared/ui/elements.js';
import { page, button } from '../../shared/ui/screen.js';

export function consent(consentId, email, { client, redirect, scopes }) {
  const prepare = check();
  const optional = scopes.includes('mail:prepare');
  async function decision(allow) {
    const result = await api(
      allow ? 'allow' : 'deny',
      allow ? { id: consentId, prepare: optional && prepare.checked } : { id: consentId },
    );
    const target = new URL(result.redirect);
    const expected = new URL(redirect);
    if (
      target.protocol !== 'https:' ||
      target.origin !== expected.origin ||
      target.pathname !== expected.pathname ||
      target.username ||
      target.password ||
      target.hash
    )
      throw Error('consent_expired');
    location.replace(target.href);
  }
  page(
    t(client + '에 메일을 연결할까요?', 'Connect your mail to ' + client + '?'),
    badge(email),
    notice(
      t(
        '직접 이 AI에서 연결을 시작한 경우에만 허용하세요. 모르는 요청은 거절하세요.',
        'Only allow a connection you started in this AI. Deny unexpected requests.',
      ),
    ),
    tag(
      'section',
      tag('h2', t('메일 조회 (필수)', 'Mail access (required)')),
      tag('p', readAccess()),
      optional && tag('label', prepare, prepareAccess() + t(' (선택)', ' (optional)')),
      optional &&
        tag(
          'p',
          t(
            '처음에는 이 서버에서 직접 승인합니다. 연결한 뒤 원하는 작업에만 자동 승인을 켤 수 있습니다.',
            'You review requests here by default. After connecting, you can enable automatic approval for specific actions.',
          ),
        ),
      tag('p', t('연결 후 돌아갈 주소', 'Return address')),
      tag('code', redirect),
    ),
    row(
      button(t('거절', 'Deny'), () => decision(false)),
      button(t('연결 허용', 'Allow connection'), () => decision(true), 'primary'),
    ),
  );
}
