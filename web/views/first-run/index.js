import { t } from '../../shared/lib/locale.js';
import { tag, row, done, notice, hint, link, steps } from '../../shared/ui/elements.js';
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
    tag('h2', t('1. Redis 데이터베이스 연결하기', '1. Connect a Redis database')),
    steps(
      t(
        '본인 Vercel 프로젝트에서 Storage를 열고 Upstash for Redis를 고르세요.',
        'Open Storage in your Vercel project and choose Upstash for Redis.',
      ),
      t(
        'Free 플랜을 고르고 Production에만 연결하세요. Free가 없거나 결제 수단을 요구하면 멈추고 요금을 확인하세요. 실수로 선택한 유료 플랜도 본인에게 청구될 수 있습니다.',
        'Choose the Free plan and connect it to Production only. If Free is missing or a payment method is requested, stop and check the price. You may be billed even if you choose a paid plan by mistake.',
      ),
    ),
    tag('h2', t('2. 처음 설치할 때만 두 값 만들기', '2. Generate values for first setup only')),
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
          tag(
            'p',
            t(
              '아래 버튼을 누르면 이 탭에서 암호화 키와 설치 코드를 새로 만듭니다. 3번에서 Vercel에 저장하고 다시 배포하기 전에는 서버 설정이 바뀌지 않습니다.',
              'The button below creates an encryption key and a setup code in this tab. Your server settings stay the same until you save both values in Vercel and redeploy in step 3.',
            ),
          ),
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
    hint(
      t(
        '다른 사람이 이 주소를 열어도 내가 만든 값이나 Vercel에 저장한 값은 볼 수 없습니다. 서버 설정은 내 프로젝트의 설정을 변경할 권한이 있는 Vercel 계정으로만 바뀝니다.',
        'Other people who open this address cannot see the values you create or the values saved in Vercel. Only a Vercel account with permission to edit your project can change the server settings.',
      ),
    ),
    tag('h2', t('3. Vercel에 저장하고 다시 배포하기', '3. Save in Vercel and redeploy')),
    steps(
      t(
        'Vercel 프로젝트의 왼쪽 메뉴에서 Environment Variables를 여세요. 메뉴가 없으면 Settings 안에서 찾으세요.',
        'Open Environment Variables in the sidebar of your Vercel project. If it is not there, look in Settings.',
      ),
      t(
        '두 값을 각 이름에 맞게 붙여 넣고 유형은 Secret, 환경은 Production만 고른 뒤 Save를 누르세요. Sensitive 스위치가 보이면 켜세요.',
        'Paste each value under its matching name. Choose Secret, select Production only and click Save. Turn on Sensitive if shown.',
      ),
      t(
        'Deployments에서 Production 배포 옆의 점 세 개를 누르고 Redeploy를 고르세요. 확인 창에서 Redeploy를 한 번 더 누르세요.',
        'Open Deployments. Click the three dots beside the Production deployment and select Redeploy. Click Redeploy again in the confirmation window.',
      ),
      t(
        "Ready가 표시되면 Domains에 나온 Production 주소를 여세요. '설치 코드' 칸에는 NMAIL_SETUP_CODE 값만 입력하세요.",
        'Once you see Ready, open the Production URL under Domains. Enter only the NMAIL_SETUP_CODE value in the setup code field.',
      ),
    ),
    tag(
      'p',
      t(
        '키와 설치 코드는 AI 채팅에 보내지 마세요.',
        'Never share the key or setup code in an AI chat.',
      ),
    ),
    link('security', t('비용과 사용 한도', 'Costs and limits')),
    link('vercel', t('설치 방법 보기', 'View setup guide')),
  );
}
