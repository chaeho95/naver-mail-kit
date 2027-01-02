import { serverInfo } from '../../shared/config/server-info.ts';
import { Usage } from '../../shared/lib/usage.ts';

export type Language = 'ko' | 'en';

const title =
  'nmail-mcp ' +
  serverInfo.version +
  ' | Node.js 24.24.0+ (24.x) / 26.15.1+ (26.x) | Windows, macOS, Linux';
export const help = {
  ko:
    title +
    '\n\n' +
    [
      '처음이라면 nmail-mcp start를 입력하세요. Naver Mail MCP 창에서 메뉴 앞의 숫자를 입력하고 Enter를 누르세요.',
      "첫 화면에서 '이 컴퓨터에서 연결 검사'를 선택하세요. 성공하면 'AI 에이전트 연결하기'를 열고 '연습 메일로 연결'을 선택하세요.",
      '사용하는 AI 앱을 선택해 설정을 마치고 AI 대화창에 "list_folders로 mode와 폴더 이름만 보여 줘"라고 입력하세요. demo와 INBOX가 보이면 성공입니다.',
      "실계정은 Naver Mail MCP 첫 화면의 '네이버 메일 연결'에서 등록하세요.",
      "이어서 'AI 에이전트 연결하기'를 열고 '연결한 내 계정 사용'을 선택하세요. 채팅에 비밀번호나 인증 코드를 입력하지 마세요.",
      '한국어는 --lang ko, 영어는 --lang en을 붙이세요. NMAIL_LANG 환경 변수도 사용할 수 있습니다.',
      '',
      'AI 에이전트로 쌓인 네이버 메일 정리하기',
      '  site                   npm 설치본의 화면 안내를 index.html로 저장',
      '  start                  언어 선택과 연결 안내 열기',
      '  account                네이버 계정과 앱 비밀번호를 이 컴퓨터에 등록',
      '  check                  메일 폴더를 조회할 수 있는지만 검사',
      '  config                 제목과 폴더 조회 전용 설정을 JSON으로 출력',
      '  config --write         본문 조회와 이동, 읽음 변경, 발송 요청도 포함한 설정 출력',
      '  stdio                  Antigravity CLI가 사용할 MCP 서버 시작',
      '',
      '기본값은 연습용 합성 메일입니다. 실제 메일은 account로 등록한 뒤 check --naver로 확인하세요.',
      '등록한 계정은 config, stdio, check, up, token, revoke에 --naver를 붙여 선택합니다.',
      '',
      '메일 작업 검토하기 (실계정은 각 명령에 --naver 추가)',
      '  compose                한 명에게 보낼 평문 메일을 작성해 검토 대기',
      '  pending                검토 대기 중인 요청 번호와 작업 종류 확인',
      '  review --id ID         요청 한 건을 검토하고 승인한 경우에만 실행',
      '  cancel --id ID         대기 요청 취소',
      '  receive                Vercel 검토 코드를 이 컴퓨터의 대기열에 등록',
      '대기 요청은 15분 뒤 만료됩니다. 이미 보낸 메일은 취소할 수 없습니다.',
      "기본은 직접 승인입니다. Naver Mail MCP에서 해당 메일함을 열고 '승인 대기 및 되돌리기'를 선택하세요.",
      "선택 사항으로 첫 화면의 'AI 자동 승인 범위 설정'에서 이동할 폴더 쌍, 읽음 상태를 바꿀 폴더나 받는 주소를 미리 허용할 수 있습니다.",
      '로컬 또는 공인 IP 서버에서 규칙과 일치하고 AI가 autoApprove: true로 요청하면 즉시 실행합니다. Vercel에 만든 서버의 자동 승인은 그 서버에서 따로 설정하세요.',
      '',
      '공인 IPv4로 원격 HTTPS 사용하기',
      '  doctor --ip IPv4       주소 형식과 로컬 포트 점검',
      '  up --ip IPv4           약관 동의 후 인증서 발급, 갱신 및 HTTPS 실행',
      '  probe --ip IPv4        다른 회선에서 TLS와 인증 없는 요청의 거부 여부 확인',
      '  token --ip IPv4        원격 키 발급 또는 교체 (30일)',
      '  revoke                 선택한 모드의 원격 키 폐기',
      '  cloud-key              Vercel 설정 생성 (외부 OAuth는 --oauth, 실계정은 --naver)',
      '',
      'config, stdio, up, cloud-key에서 --write로 본문 조회와 작업 요청을 허용합니다.',
      '쓰기 요청용 키를 교체할 때도 token에 --write를 붙이세요.',
      'up과 doctor의 기본 포트는 TCP 80 → 28080, 443 → 28443입니다.',
      '--bind LAN_IP, --http-port N, --https-port N으로 내부 IP와 포트를 설정합니다.',
      '공유기나 방화벽은 변경하지 않습니다. 인증서의 IP는 공개 로그에 기록됩니다.',
      "up --agree-tos는 Let's Encrypt 약관과 IP 공개에 동의할 때만 사용하세요.",
    ].join('\n'),
  en:
    title +
    '\n\n' +
    [
      'New here? Run nmail-mcp start --lang en. In the Naver Mail MCP window, type the number next to a menu item and press Enter.',
      'Select "Test the local MCP server". Once it passes, open "Connect an AI agent" and choose "Try sample mail".',
      'Finish setup for your app. In the AI chat, ask "Call list_folders and show only the mode and folder names." Look for demo and INBOX.',
      'For live mail, choose "Connect Naver Mail" in the Naver Mail MCP main menu to link your account.',
      'Then open "Connect an AI agent" and choose "Use my linked account". Keep passwords and verification codes out of chat.',
      'Choose --lang en for English or --lang ko for Korean. You can also set NMAIL_LANG.',
      '',
      'Organize Naver Mail with your AI agent',
      '  site                   Export index.html from the installed npm package',
      '  start                  Open the setup menu',
      '  account                Save your Naver ID and app password on this computer',
      '  check                  Check folder access without showing any mail',
      '  config                 Print JSON settings for folders and subject lines only',
      '  config --write         Include message text and requests to move, mark or send mail',
      '  stdio                  Start the MCP server used by Antigravity CLI',
      '',
      'Practice mail is the default. For real mail, run account and then check --naver.',
      'Add --naver to config, stdio, check, up, token or revoke to select your saved account.',
      '',
      'Review requests (add --naver to each command for real mail)',
      '  compose                Draft a plain-text message to one person for review',
      '  pending                List request IDs and action types',
      '  review --id ID         Inspect one request and run it only after approval',
      '  cancel --id ID         Cancel a pending request',
      '  receive                Import a Vercel review code on this computer',
      'Requests expire after 15 minutes. Sending a message cannot be undone.',
      'Manual approval is the default. Open the matching mailbox in Naver Mail MCP and select "Review requests and undo".',
      'You can choose "Set AI auto-approval rules" in the main menu to allow specific move paths, folders for read status changes or individual recipients.',
      'Local and public IP servers can act immediately when a rule matches and the AI sets autoApprove: true. Set automatic approval for a Vercel server on that server.',
      '',
      'Optional remote access over HTTPS with a public IPv4 address',
      '  doctor --ip IPv4       Check the address format and local ports',
      '  up --ip IPv4           Accept the terms, request and renew certificates, and serve HTTPS',
      '  probe --ip IPv4        Check TLS and rejection of unauthenticated requests from another network',
      '  token --ip IPv4        Create or replace a remote access key valid for 30 days',
      '  revoke                 Revoke the key for the selected mode',
      '  cloud-key              Prepare Vercel settings (--oauth for external OAuth, --naver for live mail)',
      '',
      'Use --write with config, stdio, up or cloud-key to read message text and request changes.',
      'Use token --write to replace a key that supports those requests.',
      'The default TCP port mappings for up and doctor are 80 → 28080 and 443 → 28443.',
      'Set the local address and ports with --bind LAN_IP, --http-port N and --https-port N.',
      'You control the router and firewall. Certificate logs will publicly list the IP address.',
      "Only use up --agree-tos if you accept the Let's Encrypt terms and public IP disclosure.",
    ].join('\n'),
};

// --lang은 명령 앞뒤에서 모두 허용한다. 잘못 입력한 값은 오류 메시지에 포함하지 않는다.
export function parseLanguage(args: string[], env: string | undefined) {
  const rest: string[] = [];
  let selected: string | undefined;
  const invalid = () =>
    new Usage(
      '언어는 --lang ko 또는 --lang en으로 한 번만 지정하세요. Choose --lang ko or --lang en once.',
    );
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg !== '--lang' && !arg.startsWith('--lang=')) {
      rest.push(arg);
      continue;
    }
    if (selected !== undefined) throw invalid();
    selected = arg === '--lang' ? args[++i] : arg.slice(7);
    if (selected !== 'en' && selected !== 'ko') throw invalid();
  }
  const language = selected ?? (env || undefined);
  if (language !== undefined && language !== 'ko' && language !== 'en') throw invalid();
  return { language, rest } as const;
}

// 타 모듈에서 넘기는 사용자용 오류만 번역한다. 그 밖의 예외 원문은 표시하지 않는다.
const errors = new Map([
  [
    'Windows 개인 폴더 권한을 확인하세요. 로컬 NTFS와 Windows PowerShell이 필요합니다.',
    'Check your Windows profile permissions, local NTFS drive and Windows PowerShell.',
  ],
  [
    '비밀값이나 동의 입력은 대화형 터미널에서만 가능합니다.',
    'Open an interactive terminal to enter private information or give approval.',
  ],
  ['포트는 1~65535입니다.', 'Choose a port from 1 to 65535.'],
  ['서버의 TLS 인증서를 확인할 수 없습니다.', 'Could not verify the TLS certificate.'],
  [
    'TLS는 연결됐으나 예상한 Mail MCP 401 응답이 없습니다.',
    'TLS connected, but Mail MCP did not return the expected 401 response.',
  ],
  [
    '외부 TLS 확인 실패. 443 전달, 주소, 만료일과 인증서 체인을 확인하세요.',
    'TLS check failed. Check port 443 forwarding, the address and the certificate chain and expiry.',
  ],
  [
    '지원하지 않는 명령입니다. nmail-mcp help를 확인하세요.',
    'Unknown command. Run nmail-mcp help --lang en.',
  ],
  [
    '중복되거나 허용되지 않는 옵션입니다.',
    'A repeated or unsupported option was supplied. Run nmail-mcp help --lang en.',
  ],
  ['TLS 검증을 활성화하세요.', 'Enable TLS certificate verification before continuing.'],
  ['아이디를 확인하세요.', 'Check your Naver ID.'],
  [
    '전달 코드와 발급 기기, 계정, 만료, 중복 등록 및 대기열을 확인하세요.',
    'Check the code, issuing device and account. The code may have expired or already been used, or the queue may be full.',
  ],
  ['--id로 검토할 요청 한 건을 지정하세요.', 'Use --id to select one request from pending.'],
  ['승인하지 않았습니다. 대기열에 유지합니다.', 'Approval skipped. The request is still pending.'],
  [
    '폴더 조회 실패. IMAP과 계정 설정을 확인하세요.',
    'Could not list folders. Check IMAP and your account settings.',
  ],
  [
    '직접 제어하는 공인 IPv4를 --ip로 입력하세요. 사설, 공유, 문서용 주소는 사용할 수 없습니다.',
    'Use --ip with a public IPv4 address you control. Private, shared and documentation addresses are not supported.',
  ],
  [
    '--bind에 이 컴퓨터의 LAN IPv4 주소를 입력하세요.',
    'Set --bind to the local IPv4 address of this computer.',
  ],
  [
    '--http-port와 --https-port는 서로 다른 포트여야 합니다.',
    'Use different ports for --http-port and --https-port.',
  ],
  ['발급을 취소했습니다.', 'Certificate request cancelled.'],
  [
    '지원하지 않는 옵션이나 인자가 있습니다. nmail-mcp help를 확인하세요.',
    'Unsupported option or argument. Run nmail-mcp help --lang en.',
  ],
  [
    '옵션 값이 누락되었거나 잘못되었습니다. nmail-mcp help를 확인하세요.',
    'Missing or invalid option value. Run nmail-mcp help --lang en.',
  ],
  [
    '포트 또는 파일 권한을 확인하세요. 일반 사용자용 포트를 권장합니다.',
    'Check file and port permissions. Try a port above 1023.',
  ],
  [
    '이미 사용 중인 포트입니다. 다른 포트를 선택하세요.',
    'That port is already in use. Choose another port.',
  ],
  ['이 컴퓨터의 LAN 주소를 확인하세요.', 'Check the local network address of this computer.'],
  [
    '설정 폴더 소유자와 권한 700을 확인하세요.',
    'Check that you own the settings folder and that its permissions are 700.',
  ],
  [
    '설정 파일 소유자와 권한 600을 확인하세요.',
    'Check that you own the settings file and that its permissions are 600.',
  ],
  ['설정 이름 오류', 'Invalid settings file name.'],
  [
    '개인 설정 또는 암호화 키를 확인하세요. 기존 키와 설정을 함께 복원하세요.',
    'Check the local settings and encryption key. Restore the original key and settings together.',
  ],
  [
    '먼저 account 명령에서 네이버 아이디와 앱 비밀번호를 등록하세요.',
    'Run nmail-mcp account --lang en first to save your Naver ID and app password.',
  ],
  [
    '요청이 없거나 만료, 취소 또는 처리되었습니다.',
    'The request was not found. It may have expired, been cancelled or already been processed.',
  ],
  ['계정을 확인하세요.', 'Check the account.'],
  [
    '승인 파일의 형식과 소유자 권한을 확인하세요.',
    'Check the approval file format, owner and permissions.',
  ],
  [
    '승인 파일의 계정 또는 형식이 올바르지 않습니다.',
    'The approval file has an invalid account or format.',
  ],
  [
    '메일 작업의 대상과 입력 형식을 확인하세요.',
    'Check the selected message, recipient and input format.',
  ],
  [
    '승인 대기 요청이 50건입니다. 먼저 검토하거나 취소하세요.',
    'The queue has 50 requests. Review or cancel a request first.',
  ],
  [
    '작업 결과를 확인할 수 없습니다. 다시 요청하기 전에 메일함을 확인하세요.',
    'The outcome is unknown. Check your mailbox before making another request.',
  ],
  [
    '작업은 완료했지만 되돌리기 요청을 저장하지 못했습니다. 메일함을 확인하세요.',
    'Action completed, but the undo request could not be saved. Check your mailbox.',
  ],
  ['인증 포트가 이미 사용 중입니다.', 'The certificate validation port is already in use.'],
  [
    '인증서 발급 또는 검증 실패. 외부 TCP 80 연결, IP 소유, 방화벽, 시스템 시각과 발급 한도를 확인하세요.',
    'Certificate issuance or verification failed. Check public TCP port 80, IP ownership, the firewall, system time and issuance limits.',
  ],
]);

export function englishError(message: string) {
  return (
    errors.get(message) ??
    'Could not complete the command. Check the local file permissions and network settings.'
  );
}

export function englishStatus(message: string) {
  return message
    .replace('인증서 요청 ', 'Requesting certificate for ')
    .replace('HTTP-01 외부 ', 'HTTP-01 public port ')
    .replace(
      '인증서 만료로 서비스를 종료합니다. 네트워크를 복구한 뒤 다시 실행하세요.',
      'The certificate expired. Restore the connection and restart the service.',
    )
    .replace('검증한 TLS 인증서 SHA-256 ', 'Verified TLS certificate SHA-256 ')
    .replace(
      '갱신 실패. 이전 인증서를 유지하고 ',
      'Renewal failed. Keeping the current certificate. Retrying in ',
    )
    .replace('시간 후 재시도합니다. 만료 ', ' hour(s). Expires ')
    .replace('TLS 적용 중단. 다시 실행하세요.', 'TLS stopped. Restart the service.')
    .replace('HTTPS 대기 중 ', 'Serving HTTPS at ')
    .replace(' / 만료 ', ' / expires ')
    .replace(
      '다른 회선에서 probe로 443과 다음 지문을 대조하세요. SHA-256 ',
      'Run probe from another network to check port 443 and compare this SHA-256 fingerprint ',
    );
}
