import { t } from '../../shared/lib/locale.js';
import { countdown } from '../../shared/ui/clock.js';
import {
  done,
  hint,
  home,
  link,
  notice,
  row,
  steps,
  styled,
  tag,
} from '../../shared/ui/elements.js';
import { icon } from '../../shared/ui/icons.js';
import { button, copyButton, page, track } from '../../shared/ui/screen.js';

// Browser memory only. The deployer transfers these values to Production in Vercel.
let secrets, timer;
let generation = 0;
let step = 'choose';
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

const order = ['redis', 'values', 'save'];
const setupTrack = () =>
  track(
    t('서버 준비', 'Prepare the server'),
    [
      t('Redis 연결', 'Connect Redis'),
      t('설치용 값 만들기', 'Create values'),
      t('Vercel에 저장', 'Save in Vercel'),
    ],
    order.indexOf(step),
  );
const go = (next) => () => {
  step = next;
  firstRun();
};
const back = (to) => button([icon('back'), t('이전', 'Back')], go(to), 'plain');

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
  function copyValue(name, key, text) {
    const id = generation;
    const copy = button([icon('copy'), text], async () => {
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
    return copy;
  }
  // The names are fixed and public. Only the values expire.
  const entry = (name, key, purpose, saving) => {
    const copies = styled('div', 'copies');
    if (saving) {
      const copyName = copyButton(
        t('이름 복사', 'Copy name'),
        name,
        t(name + ' 이름을 복사했습니다.', 'The name ' + name + ' was copied.'),
      );
      copyName.setAttribute('aria-label', t(name + ' 이름 복사', 'Copy name ' + name));
      copies.append(copyName);
    }
    if (secrets) {
      const copy = copyValue(name, key, saving ? t('값 복사', 'Copy value') : t('복사', 'Copy'));
      copy.setAttribute(
        'aria-label',
        saving ? t(name + ' 값 복사', 'Copy value ' + name) : t(name + ' 복사', 'Copy ' + name),
      );
      copies.append(copy);
    }
    return styled('section', 'value', tag('div', tag('strong', name), hint(purpose)), copies);
  };
  const entries = (saving) => [
    secrets &&
      styled(
        'p',
        'deadline',
        icon('clock'),
        t('값을 복사할 수 있는 시간 ', 'Time left to copy the values '),
        tag('strong', countdown(secrets.until)),
      ),
    entry(
      'NMAIL_VAULT_KEY',
      'key',
      t(
        '계정 정보를 보호하는 암호화 키입니다. 설치 후에도 보관하세요.',
        'Keep this encryption key after setup. It protects your account details.',
      ),
      saving,
    ),
    entry(
      'NMAIL_SETUP_CODE',
      'setup',
      t(
        '처음 네이버 계정을 등록할 때 입력하는 설치 코드입니다. 누구에게도 알려 주지 마세요.',
        'Use this private setup code when registering your first Naver account. Keep it secret.',
      ),
      saving,
    ),
  ];

  const views = {
    choose() {
      const choice = (next, name, title, text) =>
        button(
          [
            styled('span', 'mark', icon(name)),
            tag('span', tag('strong', title), tag('small', text)),
            icon('next'),
          ],
          go(next),
          'option-button',
        );
      page(
        t('내 서버 준비하기', 'Set up your server'),
        null,
        tag(
          'p',
          t(
            '이 서버에는 아직 쓸 수 있는 설정이 없습니다. 지금 상황에 맞는 항목을 고르세요.',
            'This server has no working settings yet. Choose what fits your situation.',
          ),
        ),
        choice(
          'redis',
          'home',
          t('처음 설치해요', 'I am setting it up for the first time'),
          t(
            'Redis를 연결하고 설치용 값 두 개를 만들어 Vercel에 저장합니다.',
            'Connect Redis, create two values and save them in Vercel.',
          ),
        ),
        choice(
          'existing',
          'refresh',
          t('전에 쓰던 서버예요', 'I have used this server before'),
          t(
            '새 값을 만들지 않고 Vercel 설정부터 확인합니다.',
            'Check your Vercel settings first, without creating new values.',
          ),
        ),
        link('vercel', t('설치 방법 보기', 'View setup guide')),
      );
    },
    existing() {
      page(
        t('기존 설정 확인하기', 'Check your existing settings'),
        null,
        notice(
          t(
            '기존 암호화 키를 새 값으로 덮어쓰지 마세요. 저장된 계정 정보를 열 수 없게 됩니다.',
            'Keep the original encryption key. Replacing it can lock you out of the saved account.',
          ),
        ),
        steps(
          t(
            'Vercel의 Domains에 나온 Production 주소로 접속했는지 확인하세요. Preview 주소에서는 로그인할 수 없습니다.',
            'Make sure you opened the Production URL under Domains in Vercel. You cannot sign in at a Preview address.',
          ),
          t(
            'Environment Variables에 NMAIL_VAULT_KEY와 KV_로 시작하는 Redis 설정이 있고 Production이 선택됐는지 확인하세요.',
            'Under Environment Variables, check that NMAIL_VAULT_KEY and the Redis settings that start with KV_ exist and that Production is selected.',
          ),
          t(
            'Storage에서 Redis 데이터베이스가 이 프로젝트에 연결돼 있는지 확인하세요.',
            'Under Storage, check that the Redis database is connected to this project.',
          ),
          t(
            '설정을 고쳤다면 Deployments에서 Redeploy로 다시 배포하세요.',
            'If you changed anything, redeploy with Redeploy under Deployments.',
          ),
        ),
        button([icon('refresh'), t('설정 다시 확인', 'Check again')], home, 'primary'),
        row(back('choose'), link('help', t('문제 해결 방법 보기', 'View troubleshooting'))),
      );
    },
    redis() {
      page(
        t('Redis 데이터베이스 연결하기', 'Connect a Redis database'),
        setupTrack(),
        tag(
          'p',
          t(
            'Redis는 로그인 정보와 진행 상태를 암호화해 보관하는 데이터베이스입니다.',
            'Redis is the database that keeps your encrypted sign-in details and progress.',
          ),
        ),
        steps(
          t(
            '본인 Vercel 프로젝트에서 Storage를 열고 Create Database를 누른 뒤 Upstash for Redis를 고르세요.',
            'Open Storage in your Vercel project, click Create Database and choose Upstash for Redis.',
          ),
          t(
            'Primary Region은 Tokyo로 바꾸고 Free 플랜을 고르세요. Auto Upgrade는 처음부터 켜져 있으니 꼭 끄세요.',
            'Change Primary Region to Tokyo and choose the Free plan. Auto Upgrade is on at first, so be sure to turn it off.',
          ),
          t(
            '이 프로젝트에 연결하면서 Preview를 해제하고 Production만 남기세요.',
            'Connect it to this project. Deselect Preview and leave only Production.',
          ),
        ),
        notice(
          t(
            'Free가 없거나 결제 수단을 요구하면 멈추고 요금을 확인하세요. 실수로 선택한 유료 플랜도 본인에게 청구될 수 있습니다. ',
            'If Free is missing or a payment method is requested, stop and check the price. You may be billed even if you choose a paid plan by mistake. ',
          ),
          link('security', t('비용과 사용 한도', 'Costs and limits')),
        ),
        styled(
          'div',
          'actions',
          back('choose'),
          button([t('연결했어요, 다음', 'Connected, next'), icon('next')], go('values'), 'primary'),
        ),
      );
    },
    values() {
      page(
        t('설치용 값 만들기', 'Create setup values'),
        setupTrack(),
        ...(secrets
          ? [
              notice(
                t(
                  '두 값을 하나씩 복사해 비밀번호 관리자에 보관하세요. 10분이 지나거나 새로고침하거나 화면에서 지우면 복사할 수 없습니다. 클립보드나 Vercel에 저장한 값은 자동으로 지워지지 않습니다.',
                  'Copy both values to your password manager. Copying ends after 10 minutes or sooner if you reload or clear this page. Copies on your clipboard or in Vercel are not cleared automatically.',
                ),
              ),
              ...entries(),
              styled(
                'div',
                'actions',
                button(t('화면에서 지우기', 'Clear values'), clear),
                button([t('보관했어요, 다음', 'Saved, next'), icon('next')], go('save'), 'primary'),
              ),
            ]
          : [
              tag(
                'p',
                t(
                  '아래 버튼을 누르면 이 탭에서 암호화 키와 설치 코드를 새로 만듭니다. 다음 단계에서 Vercel에 저장하고 다시 배포하기 전에는 서버 설정이 바뀌지 않습니다.',
                  'The button below creates an encryption key and a setup code in this tab. Your server settings stay the same until you save both values in Vercel and redeploy in the next step.',
                ),
              ),
              notice(
                t(
                  '이미 설치했다면 만들지 마세요. 기존 암호화 키를 덮어쓰면 저장된 계정 정보를 열 수 없게 됩니다.',
                  'Already set up this server? Do not create new values. Replacing the original encryption key can lock you out of the saved account.',
                ),
              ),
              hint(
                t(
                  '내 GitHub 저장소 이름 옆에 Private 표시가 있는지도 확인하세요. 비공개 저장소에도 키와 설치 코드를 올리지 마세요.',
                  'Also check for the Private badge on your GitHub repository. Keep keys and setup codes out of GitHub even when the repository is private.',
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
              row(
                back('redis'),
                button(
                  t('이미 만들어 보관했어요', 'I already saved my values'),
                  go('save'),
                  'plain',
                ),
              ),
            ]),
        hint(
          t(
            '다른 사람이 이 주소를 열어도 내가 만든 값이나 Vercel에 저장한 값은 볼 수 없습니다. 서버 설정은 내 프로젝트의 설정을 변경할 권한이 있는 Vercel 계정으로만 바뀝니다.',
            'Other people who open this address cannot see the values you create or the values saved in Vercel. Only a Vercel account with permission to edit your project can change the server settings.',
          ),
        ),
      );
    },
    save() {
      page(
        t('Vercel에 저장하고 다시 배포하기', 'Save in Vercel and redeploy'),
        setupTrack(),
        steps(
          t(
            'Vercel 프로젝트의 왼쪽 메뉴에서 Environment Variables를 여세요. 메뉴가 없으면 Settings 안에서 찾으세요.',
            'Open Environment Variables in the sidebar of your Vercel project. If it is not there, look in Settings.',
          ),
          [
            tag(
              'p',
              t(
                'Add Environment Variable을 누르고 아래 첫 번째 항목의 이름과 값을 넣으세요. Add new variable로 칸을 하나 더 만들어 두 번째 항목도 넣으세요. 유형은 Secret, 환경은 Production만 선택됐는지 확인하고 Save를 누르세요.',
                'Click Add Environment Variable and fill in the name and value of the first entry below. Click Add new variable for another row and add the second. Check that the type is Secret and only Production is selected, then click Save.',
              ),
            ),
            ...entries(true),
            !secrets &&
              hint(
                t(
                  '값은 비밀번호 관리자에 보관한 것을 쓰세요. 이 화면에는 남아 있지 않습니다.',
                  'Use the values from your password manager. This page no longer has them.',
                ),
              ),
          ],
          t(
            '저장하면 나오는 알림에서 Redeploy를 누르세요. 알림이 없으면 Deployments에서 Production 배포 옆의 점 세 개를 누르고 Redeploy를 고르세요. 확인 창에서 Redeploy를 한 번 더 누르세요.',
            'Click Redeploy in the notice that appears after you save. If there is no notice, open Deployments, click the three dots beside the Production deployment and select Redeploy. Click Redeploy again in the confirmation window.',
          ),
          t(
            "Ready가 표시되면 Domains에 나온 Production 주소를 여세요. '설치 코드' 칸에는 NMAIL_SETUP_CODE 값만 입력하세요.",
            'Once you see Ready, open the Production URL under Domains. Enter only the NMAIL_SETUP_CODE value in the setup code field.',
          ),
        ),
        notice(
          t(
            '키와 설치 코드는 AI 채팅에 보내지 마세요.',
            'Never share the key or setup code in an AI chat.',
          ),
        ),
        styled(
          'div',
          'actions',
          back('values'),
          button(
            [icon('refresh'), t('배포했어요, 확인하기', 'Redeployed, check now')],
            home,
            'primary',
          ),
        ),
        hint(
          t(
            '확인하면 페이지를 새로 엽니다. 이 화면의 값은 지워지니 먼저 보관하세요.',
            'Checking reloads this page and clears the values shown here. Save them first.',
          ),
        ),
      );
    },
  };
  views[step]();
}
