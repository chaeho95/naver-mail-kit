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
  function field(name, key) {
    const id = generation;
    return tag(
      'section',
      row(
        tag('strong', name),
        button(t('복사', 'Copy'), async () => {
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
        }),
      ),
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
        '이 탭에서 새 값을 만듭니다. 서버에 저장된 키는 볼 수 없습니다. 처음 설치할 때만 두 값을 하나씩 복사해 비밀번호 관리자에 보관하세요. Vercel의 Settings에서 Environment Variables를 열고 Production만 선택하세요. 유형은 Secret으로 지정하고, Sensitive 스위치가 보이면 켜세요.',
        'This tab generates new values. It cannot display keys stored on your server. On first setup, copy each value into your password manager. In Vercel, open Settings, then Environment Variables. Select Production only and choose Secret. If you see a Sensitive switch, turn it on.',
      ),
    ),
    ...(secrets
      ? [
          field('NMAIL_VAULT_KEY', 'key'),
          field('NMAIL_SETUP_CODE', 'setup'),
          button(t('화면에서 지우기', 'Clear values'), clear),
          notice(
            t(
              '10분이 지나거나 새로고침하면 다시 복사할 수 없습니다. 화면에서 지워도 클립보드에는 복사한 값이 남을 수 있습니다. 키나 설치 코드를 채팅에 보내지 마세요.',
              'Copy both values within 10 minutes and before reloading. Clearing this page does not clear your clipboard. Never send either value in chat.',
            ),
          ),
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
