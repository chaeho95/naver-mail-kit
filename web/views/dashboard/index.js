import { readAccess } from '../../entities/connection/index.js';
import { logout } from '../../features/passkey/index.js';
import { ownerSignal } from '../../shared/api/owner.js';
import { t } from '../../shared/lib/locale.js';
import { byId, row, badge, tag, styled, done, link, notice } from '../../shared/ui/elements.js';
import { page, button } from '../../shared/ui/screen.js';
import { connection } from '../../widgets/connection/index.js';
import { pendingPanel } from '../../widgets/pending/index.js';
import { securityPanel } from '../../widgets/security/index.js';
import { sortPanel } from '../../widgets/sorting/index.js';
import { usageAlert, usagePanel } from '../../widgets/usage/index.js';

export function dashboard(
  email,
  { connections, notices, usage, sort, sortingAvailable, setupEnabled },
  items,
  load,
) {
  const url = location.origin + '/api/agent-mcp';
  page(
    t('내 AI 연결', 'My AI connections'),
    row(badge(email), button(t('로그아웃', 'Sign out'), logout)),
    setupEnabled === true &&
      notice(
        t(
          '등록을 마쳤습니다. Vercel의 Production 환경 변수에서 NMAIL_SETUP_CODE만 삭제한 뒤 다시 배포하세요. NMAIL_VAULT_KEY와 KV_로 시작하는 Redis 설정은 그대로 두세요.',
          'Registration is complete. Remove only NMAIL_SETUP_CODE from your Vercel Production environment variables and redeploy. Keep NMAIL_VAULT_KEY and the Redis settings that start with KV_ unchanged.',
        ),
      ),
    usageAlert(usage),
    sort && sortPanel(sort, sortingAvailable, load),
    tag(
      'section',
      tag('h2', t('AI에 내 서버 연결하기', 'Connect your AI to this server')),
      tag(
        'p',
        t(
          '이 주소를 AI의 MCP 서버 URL에 붙여 넣으세요. 인증 방식을 묻는다면 OAuth 자동 등록을 선택하세요. 네이버 비밀번호는 AI에 입력하지 마세요.',
          'Paste this address into the MCP server URL field. If asked, choose automatic OAuth registration. Never give your Naver password to an AI.',
        ),
      ),
      tag('code', url),
      button(
        t('MCP 주소 복사', 'Copy MCP URL'),
        async () => {
          const signal = ownerSignal();
          try {
            await navigator.clipboard.writeText(url);
            if (!signal.aborted) done(t('주소를 복사했습니다.', 'URL copied.'));
          } catch {
            if (!signal.aborted)
              done(t('위 주소를 직접 선택해 복사하세요.', 'Select and copy the address above.'));
          }
        },
        'primary',
      ),
      styled(
        'div',
        'links',
        ...['ChatGPT', 'Claude', 'Gemini'].map((name) =>
          link(name.toLowerCase() + '-web', t(name + ' 연결 방법', 'Connect ' + name)),
        ),
      ),
      tag(
        'p',
        t(
          '연결 후 AI에 "list_folders를 실행하고 mode와 폴더 이름만 보여 줘"라고 요청하세요. naver와 INBOX가 보이면 연결됐습니다.',
          'Ask your AI to run list_folders and show only the mode and folder names. Look for naver and INBOX.',
        ),
      ),
    ),
    !sort &&
      sortingAvailable !== undefined &&
      connections.some((c) => c.scopes.includes('mail:prepare')) &&
      sortPanel(undefined, sortingAvailable, load),
    pendingPanel(items, load),
    tag(
      'section',
      tag('h2', t('연결된 AI', 'Connected AI')),
      connections.length
        ? tag('p', readAccess())
        : tag('p', t('아직 연결된 AI가 없습니다.', 'No AI connected yet.')),
      ...connections.map((record) => connection(record, load)),
    ),
    Array.isArray(notices) && securityPanel(notices),
    usagePanel(usage),
  );
  byId('screen').className = 'dashboard';
}
