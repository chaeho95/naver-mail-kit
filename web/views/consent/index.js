import {
  clientBadge,
  prepareAccess,
  readAccess,
  readLabel,
} from '../../entities/connection/index.js';
import { api } from '../../shared/api/owner.js';
import { t } from '../../shared/lib/locale.js';
import { check, facts, hint, notice, pill, styled, tag } from '../../shared/ui/elements.js';
import { icon } from '../../shared/ui/icons.js';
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
    null,
    styled(
      'div',
      'pair',
      clientBadge(client),
      icon('link'),
      styled('span', 'avatar own', icon('mail')),
    ),
    facts([t('AI', 'AI'), client], [t('내 네이버 메일', 'My Naver Mail'), email]),
    notice(
      t(
        '직접 이 AI에서 연결을 시작한 경우에만 허용하세요. 모르는 요청은 거절하세요.',
        'Only allow a connection you started in this AI. Deny unexpected requests.',
      ),
    ),
    tag('h2', t('허용할 권한', 'Permissions')),
    styled(
      'ul',
      'permissions',
      tag(
        'li',
        icon('check'),
        tag(
          'div',
          tag('strong', readLabel(), ' ', pill(t('필수', 'Required'))),
          hint(readAccess()),
        ),
      ),
      optional &&
        tag(
          'li',
          styled(
            'label',
            'choice',
            prepare,
            tag(
              'span',
              tag('strong', prepareAccess(), ' ', pill(t('선택', 'Optional'))),
              hint(
                t(
                  '기본 설정에서는 변경할 때 직접 승인합니다. 연결 후 자동 승인을 켜면 허용 범위 안에서 추가 확인 없이 실행합니다. 전체 정리 계획은 별도로 승인해야 합니다.',
                  'You approve changes here by default. If you later enable automatic approval, matching requests run without further confirmation. Each background sorting plan still requires separate approval.',
                ),
              ),
            ),
          ),
        ),
    ),
    hint(
      t(
        "메일 제목과 본문 일부가 AI에 그대로 전달됩니다. 인증번호, 비밀번호, 카드번호 같은 값만 가리며 놓치는 값이 있을 수 있습니다. 로그아웃해도 연결은 유지됩니다. 메일 조회를 막으려면 내 서버의 '내 AI 연결' 메뉴에서 '연결 해제'를 누르세요.",
        'Your AI receives subjects and message excerpts as they are. Only values such as codes, passwords and card numbers are hidden, and the filter can miss some. Signing out leaves the connection active. To stop access, open My AI on this server and select Disconnect.',
      ),
    ),
    styled(
      'div',
      'address',
      tag('span', t('연결 후 돌아갈 주소', 'Return address')),
      tag('code', redirect),
    ),
    styled(
      'div',
      'actions',
      button(t('거절', 'Deny'), () => decision(false)),
      button(t('연결 허용', 'Allow connection'), () => decision(true), 'primary'),
    ),
  );
}
