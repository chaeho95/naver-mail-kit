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
export function firstRun(parts) {
  const { t, page, tag, button, row, notice, link, done } = parts;
  function clear() {
    globalThis.clearTimeout(timer);
    secrets = undefined;
    firstRun(parts);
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
    tag('h2', t('1. 저장소 연결', '1. Connect storage')),
    tag(
      'p',
      t(
        '본인 Vercel 프로젝트에서 Storage를 열고 Upstash for Redis의 Free 플랜을 Production에 연결하세요.',
        'Open Storage in your Vercel project. Connect Upstash for Redis on the Free plan to Production.',
      ),
    ),
    tag('h2', t('2. 두 값 저장', '2. Save both values')),
    tag(
      'p',
      t(
        '처음 설치할 때만 아래 버튼을 누르세요. 이 브라우저에서 두 값을 만듭니다. Vercel의 Settings → Environment Variables에 같은 이름으로 각각 추가하고 Production만 선택하세요.',
        'For a new installation only, generate two values in this browser. In Vercel, go to Settings → Environment Variables and add each under its exact name for Production only.',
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
              firstRun(parts);
            },
            'primary',
          ),
        ]),
    tag('h2', t('3. 다시 배포', '3. Redeploy')),
    tag(
      'p',
      t(
        'Vercel에서 Deployments → Production 옆 ⋯ → Redeploy를 누르세요. 완료 후 Domains의 운영 주소를 열고 설치 코드를 입력하세요.',
        'In Vercel, select Deployments → ⋯ next to Production → Redeploy. Once ready, open the production URL under Domains and enter your setup code.',
      ),
    ),
    link('vercel', t('설치 방법 보기', 'View setup guide')),
  );
}
