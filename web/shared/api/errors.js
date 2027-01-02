import { t } from '../lib/locale.js';

export function errorText(key) {
  switch (key) {
    case 'storage':
      return t(
        'Redis 데이터베이스에 연결하지 못했습니다. Vercel의 Storage에서 연결 상태를 확인하고 암호화 키(NMAIL_VAULT_KEY)가 처음 값과 같은지 확인하세요.',
        'Could not connect to the Redis database. Check the connection under Storage in Vercel and make sure the encryption key (NMAIL_VAULT_KEY) is the original value.',
      );
    case 'configuration':
    case 'unconfigured':
      return t(
        'Vercel 설정을 확인한 뒤 다시 배포하세요.',
        'Check the Vercel configuration and redeploy.',
      );
    case 'invalid_setup':
      return t('Vercel에 저장한 설치 코드를 확인하세요.', 'Check the setup code saved in Vercel.');
    case 'invalid_account':
      return t(
        '네이버 메일 주소와 앱 비밀번호를 확인하세요.',
        'Check the Naver address and app password.',
      );
    case 'imap_failed':
      return t(
        'IMAP에 연결하지 못했습니다. 네이버 메일의 IMAP 사용 설정과 앱 비밀번호를 확인하세요.',
        'Cannot connect over IMAP. Check IMAP access and the Naver app password.',
      );
    case 'mail_failed':
      return t(
        '인증 메일을 보내지 못했습니다. SMTP 사용 설정과 앱 비밀번호를 확인하세요.',
        'Could not send the code. Check SMTP access and your app password.',
      );
    case 'cooldown':
      return t(
        '1분 뒤에 다시 시도하세요. 15분에 5번, 24시간에 10번까지 요청할 수 있습니다.',
        'Wait at least a minute. Limits are 5 requests in 15 minutes and 10 in 24 hours.',
      );
    case 'busy':
    case 'rate_limit':
      return t(
        '요청이 많습니다. 잠시 기다린 뒤 다시 시도하세요.',
        'Too many requests. Wait before trying again.',
      );
    case 'invalid_code':
      return t(
        '가장 최근에 받은 인증번호를 확인하세요. 만료됐다면 다시 받으세요.',
        'Check the latest code. Request a new one if it expired.',
      );
    case 'invalid_recovery':
      return t('보관한 복구 코드를 확인하세요.', 'Check your saved recovery code.');
    case 'NotAllowedError':
    case 'AbortError':
      return t(
        '인증이 취소되었거나 시간이 지났습니다. 다시 시도하세요.',
        'The prompt was canceled or timed out. Try again.',
      );
    case 'passkey_failed':
    case 'InvalidStateError':
    case 'NotSupportedError':
    case 'SecurityError':
      return t(
        '이 주소에 등록한 패스키와 기기 화면 잠금을 확인하세요. 최신 브라우저에서 직접 열어 주세요.',
        'Check the passkey for this address and your screen lock. Open in an up-to-date browser.',
      );
    case 'consent_expired':
      return t(
        '연결 요청이 만료되었거나 처리되었습니다. AI에서 새 연결을 시작하세요.',
        'This request expired or was already handled. Start a new connection from your AI.',
      );
    case 'invalid_scope':
      return t(
        'AI에서 해당 권한을 요청하지 않았습니다. AI에서 다시 연결하세요.',
        'The AI did not request this permission. Reconnect from your AI.',
      );
    case 'connection_limit':
      return t('사용하지 않는 AI 연결을 먼저 해제하세요.', 'Disconnect an unused AI first.');
    case 'no_rules':
      return t('허용할 작업을 한 가지 이상 입력하세요.', 'Enter at least one rule.');
    case 'invalid_move':
      return t(
        '현재 폴더와 대상 폴더에 서로 다른 이름을 입력하세요.',
        'Enter two different names for the source and destination folders.',
      );
    case 'invalid_policy':
      return t(
        '폴더와 주소가 정확한지 확인하세요. 중복이나 와일드카드는 허용되지 않습니다. 목록이 길다면 항목을 줄여 보세요.',
        'Check the folder names and recipients. Remove duplicates and wildcards. Shorten long lists.',
      );
    case 'sort_rate_limit':
      return t(
        "요청이 많습니다. 1분 후 '진행 상황 확인'을 눌러 현재 상태부터 확인하세요.",
        'Too many requests. Wait a minute, then use Check progress to verify the current status.',
      );
    case 'sort_changed':
      return t(
        "정리 요청이 만료됐거나 상태가 달라졌습니다. '진행 상황 확인'을 눌러 최신 상태를 확인하세요.",
        'This request expired or changed. Use Check progress for the latest status.',
      );
    case 'sort_unknown':
      return t(
        "정리 상태를 확인하지 못했습니다. 요청을 반복하지 말고 '진행 상황 확인'을 눌러 주세요.",
        'Could not verify the sorting status. Use Check progress before making another request.',
      );
    case 'clipboard':
      return t(
        '복사하지 못했습니다. 브라우저의 클립보드 권한을 확인하거나 내용을 직접 선택해 복사하세요.',
        'Could not copy. Check the clipboard permission in your browser or select the text yourself.',
      );
    case 'recent_login':
      return t(
        '자동 승인을 켜려면 패스키로 다시 로그인하세요.',
        'Sign in again with your passkey to enable automatic approval.',
      );
    case 'expired':
    case 'unauthorized':
    case 'already_setup':
      return t(
        '요청이나 세션이 끝났습니다. 새로고침해 현재 상태를 확인하세요.',
        'The request or session ended. Reload to check its status.',
      );
    case 'preview_required':
      return t(
        '작업이 실행되지 않았습니다. 새로고침 후 내용을 다시 확인하세요.',
        'Nothing ran. Refresh and review the details again.',
      );
    case 'changed':
      return t(
        '메일 목록이 달라져 전체 내용을 확인할 수 없습니다. 이 요청을 거절한 뒤 AI에 목록을 다시 확인해 달라고 하세요.',
        'The mailbox changed and the full set could not be verified. Reject this request and ask your AI to review the list again.',
      );
    case 'uncertain':
      return t(
        '결과를 확인할 수 없습니다. 다시 실행하지 말고 네이버 메일에서 직접 확인하세요.',
        'The outcome is unknown. Do not retry. Check Naver Mail directly.',
      );
    default:
      return t(
        '처리 결과를 확인하지 못했습니다. 메일 작업은 다시 실행하기 전에 네이버 메일에서 확인하세요.',
        'Could not verify the result. Check Naver Mail before repeating a mail action.',
      );
  }
}
