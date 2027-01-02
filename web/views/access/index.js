import { authenticate, logout, signIn } from '../../features/passkey/index.js';
import { api } from '../../shared/api/owner.js';
import { t } from '../../shared/lib/locale.js';
import {
  badge,
  tag,
  field,
  link,
  row,
  done,
  check,
  notice,
  hint,
} from '../../shared/ui/elements.js';
import { clearAfter, sessionLimit, show, page, form, button } from '../../shared/ui/screen.js';

export function accessViews(load, consentId) {
  async function createPasskey() {
    const response = await authenticate(true);
    clearAfter(sessionLimit);
    show(() => recovery(response.recovery, response.notice));
  }
  function setup() {
    page(
      t('네이버 메일 연결하기', 'Connect Naver Mail'),
      badge(t('1 / 3  계정 등록', '1 / 3  Account')),
      tag(
        'p',
        t(
          '주소창이 내 Vercel 프로젝트의 Production 주소와 일치하는지 확인하세요. 입력한 네이버 주소로 인증번호를 보냅니다.',
          'Check the address against the Production URL in your Vercel project. A verification code will go to the Naver address you enter.',
        ),
      ),
      notice(
        t(
          'Vercel의 Production에 저장한 설치 코드를 입력하세요. 방문자가 화면에서 새로 만든 값만으로는 등록할 수 없습니다. 실제 설치 코드를 아는 사람이 먼저 등록할 수 있으니 공유하지 마세요.',
          'Enter the setup code saved in Vercel for Production. Generating a new value on the site is not enough to register. Someone with your actual setup code could register first, so keep it private.',
        ),
      ),
      form(
        t('인증번호 받기', 'Send code'),
        async (data) => {
          await api('setup', data);
          show(verify);
        },
        field(
          t('설치 코드 (NMAIL_SETUP_CODE)', 'Setup code (NMAIL_SETUP_CODE)'),
          'setup',
          'password',
          {
            pattern: '[0-9a-f]{64}',
            title: t('숫자와 영문 소문자 a~f로 된 64자', '64 lowercase hex characters'),
          },
        ),
        field(
          t('네이버 이메일 주소 (@naver.com)', 'Naver email address (@naver.com)'),
          'email',
          'email',
        ),
        field(t('네이버 애플리케이션 비밀번호', 'Naver app password'), 'password', 'password'),
        hint(
          t(
            '네이버 로그인 비밀번호를 넣지 마세요. 네이버의 2단계 인증 관리 화면에서 따로 만든 비밀번호가 필요합니다.',
            'Do not enter your Naver sign-in password. You need the separate password you create on the two-step verification page in Naver.',
          ),
        ),
        link('naver', t('네이버 앱 비밀번호 만드는 법', 'How to create an app password')),
      ),
      link('vercel', t('설치 코드는 어디서 찾나요?', 'Where is my setup code?')),
    );
  }

  function verify() {
    page(
      t('이메일을 확인하세요', 'Check your inbox'),
      badge(t('2 / 3  이메일 확인', '2 / 3  Email verification')),
      tag(
        'p',
        t(
          '네이버 메일로 받은 숫자 6자리를 5분 안에 입력하세요. 5번까지 시도할 수 있습니다. 처음 인증번호를 요청한 뒤 15분 안에 패스키 등록까지 마치세요.',
          'Enter the six digits from your Naver inbox within 5 minutes. You have 5 attempts. Finish creating your passkey within 15 minutes of the first code request.',
        ),
      ),
      form(
        t('인증번호 확인', 'Verify code'),
        async (data) => {
          await api('verify', data);
          show(enroll);
        },
        field(t('인증번호', 'Verification code'), 'code', 'text', {
          maxLength: 6,
          inputMode: 'numeric',
          pattern: '[0-9]{6}',
          autocomplete: 'one-time-code',
        }),
      ),
      row(
        button(t('1분 뒤 다시 받기', 'Resend after 1 minute'), async () => {
          await api('resend');
          show(verify);
          done(t('새 인증번호를 보냈습니다.', 'A new code was sent.'));
        }),
        button(t('처음부터 다시 설정', 'Start over'), logout),
      ),
    );
  }

  function enroll() {
    page(
      t('패스키 등록하기', 'Create your passkey'),
      badge(t('마지막 단계', 'Last step')),
      tag(
        'p',
        t(
          '다음부터는 지문, 얼굴 또는 기기 PIN으로 로그인합니다. 기기의 안내에 따라 패스키를 보관하세요.',
          'Sign in next time with your fingerprint, face or device PIN. Follow the prompt to save your passkey.',
        ),
      ),
      button(t('패스키 만들기', 'Create passkey'), () => createPasskey(), 'primary'),
    );
  }

  function confirmation(delivery) {
    if (delivery === 'sent')
      return tag(
        'p',
        t(
          '네이버 발송 서버가 확인 메일을 접수했습니다. 받은메일함을 확인하세요.',
          "Naver's mail server accepted the confirmation email. Check your inbox.",
        ),
      );
    if (delivery === 'limited')
      return tag(
        'p',
        t(
          '발송 한도에 도달해 확인 메일을 보내지 않았습니다. 등록은 완료되어 계속할 수 있습니다.',
          'The email limit was reached. No confirmation was sent. Registration is complete and you can continue.',
        ),
      );
    return tag(
      'p',
      t(
        '확인 메일 발송 여부를 확인할 수 없습니다. 등록은 완료되어 계속할 수 있습니다.',
        'We could not confirm the email was sent. Registration is complete and you can continue.',
      ),
    );
  }

  function recovery(secret, delivery) {
    const saved = check();
    saved.required = true;
    page(
      t('복구 코드를 보관하세요', 'Save your recovery code'),
      badge(t('패스키 등록 완료', 'Passkey created')),
      confirmation(delivery),
      notice(
        t(
          '한 번만 표시됩니다. 패스키를 잃어버리면 이 코드가 필요합니다. AI나 메일에 보내지 말고 안전한 곳에 따로 보관하세요.',
          'Shown only once. Keep it offline in case you lose your passkey. Never share it with an AI or by email.',
        ),
      ),
      tag('code', secret),
      tag(
        'p',
        t(
          '복구 코드를 보관한 뒤 Vercel의 Environment Variables에 NMAIL_SETUP_CODE가 남아 있다면 이 항목만 삭제하고 Production을 다시 배포하세요. NMAIL_VAULT_KEY와 Redis 설정은 그대로 두세요.',
          'After saving the recovery code, check Environment Variables in Vercel. If NMAIL_SETUP_CODE is still there, delete only that variable and redeploy Production. Keep NMAIL_VAULT_KEY and the Redis settings.',
        ),
      ),
      form(
        t('계속하기', 'Continue'),
        load,
        tag(
          'label',
          saved,
          t('복구 코드를 따로 보관했습니다.', 'I saved the recovery code separately.'),
        ),
      ),
    );
  }

  function login() {
    page(
      t('패스키로 로그인하세요', 'Sign in with a passkey'),
      badge(t('내 서버', 'Personal server')),
      tag(
        'p',
        consentId
          ? t(
              '직접 AI에서 시작한 연결인지 확인하세요. 로그인한 후 요청 권한을 검토할 수 있습니다.',
              'Only continue if you started the connection in your AI. Review permissions after sign-in.',
            )
          : t(
              'AI 연결과 대기 중인 메일 작업을 확인합니다.',
              'Manage AI connections and review mail requests.',
            ),
      ),
      button(t('패스키로 로그인', 'Sign in with passkey'), () => signIn(load), 'primary'),
      button(t('패스키를 잃어버렸어요', 'I lost my passkey'), () => show(recover)),
    );
  }

  function recover() {
    page(
      t('패스키 다시 등록하기', 'Replace your passkey'),
      badge(t('계정 복구', 'Account recovery')),
      notice(
        t(
          '복구하면 기존 연결과 세션이 해제됩니다. 새 패스키를 등록한 뒤 AI를 다시 연결하세요.',
          'Recovery revokes existing connections and sessions. Create a new passkey and reconnect your AI.',
        ),
      ),
      form(
        t('복구 코드 확인', 'Verify recovery code'),
        async (data) => {
          await api('recover', data);
          show(enroll);
        },
        field(t('저장한 복구 코드', 'Saved recovery code'), 'code', 'password'),
      ),
      button(t('로그인으로 돌아가기', 'Back to sign in'), () => show(login)),
    );
  }

  return { setup, login, verify, enroll };
}
