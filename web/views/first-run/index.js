import { t } from '../../shared/lib/locale.js';
import { tag, row, done, notice, link } from '../../shared/ui/elements.js';
import { button, page } from '../../shared/ui/screen.js';

// Browser memory only. The deployer transfers these values to Production in Vercel.
let secrets, timer;
let generation = 0;
const generate = () =>
  Array.from(globalThis.crypto.getRandomValues(new Uint8Array(32)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
function discard() {
  globalThis.clearTimeout(timer);
  secrets = undefined;
  generation++;
}
globalThis.addEventListener('pagehide', discard);
export function firstRun() {
  function clear() {
    discard();
    done('');
    firstRun();
  }
  if (secrets && Date.now() >= secrets.until) discard();
  if (secrets) {
    globalThis.clearTimeout(timer);
    timer = globalThis.setTimeout(clear, Math.max(0, secrets.until - Date.now()));
  }
  function field(name, key, purpose) {
    const id = generation;
    const copy = button(t('복사', 'Copy'), async () => {
      if (!secrets || id !== generation) return;
      if (Date.now() >= secrets.until) return clear();
      try {
        await globalThis.navigator.clipboard.writeText(secrets[key]);
        if (id === generation) done(name + t(' 복사됨', ' copied'));
      } catch {
        if (id === generation)
          done(
            t(
              '브라우저의 클립보드 권한을 확인하고 다시 복사하세요.',
              'Check clipboard permissions and try again.',
            ),
          );
      }
    });
    copy.setAttribute('aria-label', t(name + ' 복사', 'Copy ' + name));
    return tag('section', row(tag('strong', name), copy), tag('p', purpose));
  }
  page(
    t('내 서버 준비하기', 'Set up your server'),
    null,
    notice(
      t(
        '이미 설치했다면 기존 암호화 키를 덮어쓰지 마세요. 저장된 계정 정보를 열 수 없게 됩니다. Vercel의 Production 주소와 환경 변수, Redis 연결을 먼저 확인하세요.',
        'Already set up this server? Keep the original encryption key or you may lose access to the saved account. Check the Production URL, environment variables and Redis connection in Vercel first.',
      ),
    ),
    tag(
      'p',
      t(
        '먼저 내 GitHub 저장소 이름 옆에 Private 표시가 있는지 확인하세요. 비공개 저장소에도 키와 설치 코드를 올리지 마세요.',
        'Check for the Private badge on your GitHub repository first. Keep keys and setup codes out of GitHub even when the repository is private.',
      ),
    ),
    tag('h2', t('1. 저장소 연결', '1. Connect storage')),
    tag(
      'p',
      t(
        '본인 Vercel 프로젝트에서 Storage를 열고 Upstash for Redis의 Free 플랜을 Production에 연결하세요. Free가 없거나 결제 수단을 요구하면 멈추고 요금을 확인하세요. 실수로 선택한 유료 플랜도 본인에게 청구될 수 있습니다.',
        'Open Storage in your Vercel project. Connect Upstash for Redis on the Free plan to Production. If Free is missing or a payment method is requested, stop and check the price. You may be billed even if you choose a paid plan by mistake.',
      ),
    ),
    tag('h2', t('2. 처음 설치할 때만 두 값 만들기', '2. Generate values for first setup only')),
    tag(
      'p',
      t(
        'Production 환경 변수를 바꾸려면 내 프로젝트의 설정을 변경할 권한이 있는 계정으로 Vercel에 로그인해야 합니다. 다른 방문자가 아래 버튼을 눌러도 내 서버 설정은 바뀌지 않습니다.',
        'To change Production environment variables, sign in to Vercel with permission to edit this project. Another visitor using this button cannot change your server settings.',
      ),
    ),
    tag(
      'p',
      t(
        '브라우저가 이 탭에서 암호화 키와 설치 코드를 새로 만듭니다. 다른 탭에서 같은 주소를 열어도 앞서 만든 값이나 Vercel에 저장한 값을 볼 수 없습니다.',
        'Your browser creates an encryption key and a setup code in this tab. Opening the same address in another tab cannot retrieve these values or your Vercel secrets.',
      ),
    ),
    ...(secrets
      ? [
          notice(
            t(
              '두 값을 하나씩 복사해 비밀번호 관리자에 보관하세요. 10분이 지나거나 새로고침하거나 화면에서 지우면 복사할 수 없습니다. 클립보드나 Vercel에 저장한 값은 자동으로 지워지지 않습니다.',
              'Copy both values to your password manager. Copying ends after 10 minutes or sooner if you reload or clear this page. Copies on your clipboard or in Vercel are not cleared automatically.',
            ),
          ),
          field(
            'NMAIL_VAULT_KEY',
            'key',
            t(
              '계정 정보를 보호하는 암호화 키입니다. 설치 후에도 보관하세요.',
              'Keep this encryption key after setup. It protects your account details.',
            ),
          ),
          field(
            'NMAIL_SETUP_CODE',
            'setup',
            t(
              '처음 네이버 계정을 등록할 때 입력하는 설치 코드입니다. 누구에게도 알려 주지 마세요.',
              'Use this private setup code when registering your first Naver account. Keep it secret.',
            ),
          ),
          button(t('화면에서 지우기', 'Clear values'), clear),
        ]
      : [
          button(
            t('설치용 값 만들기', 'Generate setup values'),
            () => {
              if (secrets) return;
              secrets = { key: generate(), setup: generate(), until: Date.now() + 600000 };
              firstRun();
            },
            'primary',
          ),
        ]),
    tag('h2', t('3. Vercel에 저장하고 다시 배포하기', '3. Save in Vercel and redeploy')),
    tag(
      'p',
      t(
        'Vercel의 Settings에서 Environment Variables를 여세요. 두 값을 각 이름에 맞게 등록하고 Production만 선택하세요. 유형은 Secret으로 지정하고 Sensitive 스위치가 보이면 켜세요. 키와 설치 코드는 채팅에 보내지 마세요.',
        'In Vercel, open Settings, then Environment Variables. Save each value under its matching name. Select Production only and choose Secret. Turn on Sensitive if shown. Never share either value in chat.',
      ),
    ),
    tag(
      'p',
      t(
        'Deployments에서 Production 배포 옆의 점 세 개를 누르고 Redeploy를 선택하세요. Ready가 표시되면 Domains의 운영 주소를 여세요. ‘설치 코드’ 칸에는 NMAIL_SETUP_CODE 값만 입력하세요.',
        'Open Deployments. Click the three dots beside the Production deployment and select Redeploy. Once you see Ready, open the Production URL under Domains. Enter only the NMAIL_SETUP_CODE value in the setup code field.',
      ),
    ),
    link('security', t('비용과 사용 한도', 'Costs and limits')),
    link('vercel', t('설치 방법 보기', 'View setup guide')),
  );
}
