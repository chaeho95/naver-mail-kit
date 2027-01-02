import { t } from '../../shared/lib/locale.js';
import { hint, link, steps, styled, tag } from '../../shared/ui/elements.js';
import { copyButton } from '../../shared/ui/screen.js';

export function connectPanel() {
  const url = location.origin + '/api/agent-mcp';
  const request = t(
    'list_folders를 실행하고 mode와 폴더 이름만 보여 줘',
    'Run list_folders and show only the mode and folder names',
  );
  return styled(
    'section',
    'card connect',
    tag('h2', t('AI에 내 서버 연결하기', 'Connect your AI to this server')),
    steps(
      [
        tag('h3', t('주소를 복사하세요', 'Copy this address')),
        tag('code', url),
        copyButton(
          t('MCP 주소 복사', 'Copy MCP URL'),
          url,
          t('주소를 복사했습니다.', 'URL copied.'),
          'primary',
        ),
      ],
      [
        tag('h3', t('사용할 AI에 붙여 넣으세요', 'Paste it into your AI')),
        tag(
          'p',
          t(
            '이 주소를 AI의 MCP 서버 URL에 붙여 넣으세요. 인증 방식을 묻는다면 OAuth 자동 등록을 선택하세요. 네이버 비밀번호는 AI에 입력하지 마세요.',
            'Paste this address into the MCP server URL field. If asked, choose automatic OAuth registration. Never give your Naver password to an AI.',
          ),
        ),
        styled(
          'div',
          'links',
          ...['ChatGPT', 'Claude', 'Gemini'].map((name) =>
            link(name.toLowerCase() + '-web', t(name + ' 연결 방법', 'Connect ' + name)),
          ),
        ),
      ],
      [
        tag('h3', t('연결됐는지 확인하세요', 'Check the connection')),
        tag(
          'p',
          t(
            'AI에 아래 문장을 보내세요. naver와 INBOX가 보이면 연결됐습니다.',
            'Send your AI the request below. Look for naver and INBOX.',
          ),
        ),
        styled('blockquote', 'example', request),
        copyButton(
          t('요청문 복사', 'Copy request'),
          request,
          t('요청문을 복사했습니다.', 'Request copied.'),
        ),
      ],
    ),
    hint(
      t(
        '한 번 등록하면 같은 계정으로 로그인한 웹과 앱에서 모두 쓸 수 있습니다.',
        'Once added, it works on the web and in the apps signed in to the same account.',
      ),
    ),
  );
}
