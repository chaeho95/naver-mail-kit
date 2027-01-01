import { t } from '../../shared/lib/locale.js';
import { tag, row, done, notice, link } from '../../shared/ui/elements.js';
import { button, page } from '../../shared/ui/screen.js';

// Browser memory only. The deployer transfers these values to Production in Vercel.
let secrets, timer;
const generate = () =>
  Array.from(globalThis.crypto.getRandomValues(new Uint8Array(32)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
globalThis.addEventListener('pagehide', () => {
  globalThis.clearTimeout(timer);
  secrets = undefined;
});
export function firstRun() {
  function clear() {
    globalThis.clearTimeout(timer);
    secrets = undefined;
    firstRun();
  }
  if (secrets) {
    globalThis.clearTimeout(timer);
    timer = globalThis.setTimeout(clear, Math.max(0, secrets.until - Date.now()));
  }
  function field(name, value) {
    return tag(
      'section',
      row(
        tag('strong', name),
        button(t('복사', 'Copy'), async () => {
          try {
            await globalThis.navigator.clipboard.writeText(value);
            done(name + t(' 복사됨', ' copied'));
          } catch {
            done(t('값을 직접 선택해 복사하세요.', 'Select the value and copy it manually.'));
          }
        }),
      ),
      tag('code', value),
    );
  }
  page(
    t('내 서버 준비하기', 'Set up your server'),
    null,
    notice(
      t(
        '아직 설정이 끝나지 않았습니다. 이미 설치했다면 키를 바꾸지 말고 운영 주소와 설정을 확인하세요.',
        'Setup is incomplete. If you already installed this server, check its production URL and settings before changing anything.',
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
    tag('h2', t('2. 두 값 저장', '2. Save both values')),
    tag(
      'p',
      t(
        '처음 설치할 때만 암호화 키와 설치 코드를 만드세요. Vercel 프로젝트의 ‘Settings’에서 ‘Environment Variables’를 여세요. 두 값을 각각 ‘Secret’으로 저장하고 적용할 환경은 ‘Production’만 선택하세요.',
        'Generate a key and a setup code only on your first visit. In your Vercel project, open Settings and select Environment Variables. Save each value as a Secret for Production only.',
      ),
    ),
    ...(secrets
      ? [
          field('NMAIL_VAULT_KEY', secrets.key),
          field('NMAIL_SETUP_CODE', secrets.setup),
          button(t('화면에서 지우기', 'Clear values'), clear),
          notice(
            t(
              '10분 후 또는 새로고침하면 이 값은 사라집니다. 비밀번호 관리자에 따로 보관하세요. 암호화 키를 잃으면 기존 설정을 열 수 없습니다.',
              'These values disappear in 10 minutes or on reload. Save them in a password manager. Losing the encryption key locks you out of the existing data.',
            ),
          ),
        ]
      : [
          button(
            t('설치용 값 만들기', 'Generate setup values'),
            () => {
              secrets = { key: generate(), setup: generate(), until: Date.now() + 600000 };
              firstRun();
            },
            'primary',
          ),
        ]),
    tag('h2', t('3. 다시 배포', '3. Redeploy')),
    tag(
      'p',
      t(
        'Vercel에서 ‘Deployments’를 여세요. ‘Production’ 배포 옆의 점 세 개를 누르고 ‘Redeploy’를 선택하세요. ‘Ready’가 표시되면 ‘Domains’에 있는 운영 주소를 열고 설치 코드를 입력하세요.',
        'Open Deployments in Vercel. Click the three dots beside the Production deployment and select Redeploy. Once you see Ready, open the production URL under Domains and enter your setup code.',
      ),
    ),
    link('security', t('비용과 사용 한도', 'Costs and limits')),
    link('vercel', t('설치 방법 보기', 'View setup guide')),
  );
}
