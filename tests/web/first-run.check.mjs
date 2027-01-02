import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openPage, settle } from './dom.mjs';

const first = ['처음 설치해요', '연결했어요, 다음'];

test('설치용 값은 화면에 노출하지 않고 지우기, 페이지 이탈, 생성 후 10분에 복사를 차단한다', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: Date.now() });
  const writes = [];
  const requests = t.mock.method(globalThis, 'fetch', async () => assert.fail('서버 요청 금지'));
  const clipboard = { writeText: async (value) => writes.push(value) };
  const page = openPage(t, { navigator: { clipboard } });
  const { screen } = page;
  const { firstRun } = await import('../../web/views/first-run/index.js');
  const everything = (node) =>
    [node.textContent, node.value, ...node.attributes.values(), ...node.children.map(everything)]
      .flat(9)
      .join('\n');
  function hidden() {
    assert.doesNotMatch(
      everything(page.document.documentElement),
      /[a-f0-9]{64}/iu,
      '설치용 값이 화면에 표시됨',
    );
    assert.equal(page.error.textContent, '');
  }
  const buttonFor = (name) => {
    const found = screen
      .querySelectorAll('button')
      .filter((button) => button.getAttribute('aria-label') === name);
    assert.equal(found.length, 1, name);
    return found[0];
  };
  const copy = (name) => buttonFor(name + ' 복사').onclick;
  const generate = () => page.press('설치용 값 만들기');
  // 버튼의 이름은 앞부분만 확인한다.
  const go = async (name) => {
    const button = screen.querySelectorAll('button').find((el) => el.textContent.includes(name));
    assert.ok(button, name);
    await button.onclick();
  };
  firstRun();
  assert.equal(screen.className, 'single');
  for (const name of first) await go(name);
  assert.equal(screen.className, 'guided');
  assert.equal(page.rail.querySelectorAll('li').length, 3);
  await generate();
  hidden();
  const vault = copy('NMAIL_VAULT_KEY');
  const setup = copy('NMAIL_SETUP_CODE');
  assert.equal(writes.length, 0);
  await vault();
  hidden();
  await setup();
  assert.equal(writes.length, 2);
  assert.ok(writes.every((s) => /^[a-f0-9]{64}$/.test(s)) && writes[0] !== writes[1]);
  hidden();
  await page.press('화면에서 지우기');
  await vault();
  await setup();
  assert.equal(writes.length, 2);

  await generate();
  await vault();
  assert.equal(writes.length, 2);
  const onLeave = copy('NMAIL_SETUP_CODE');
  page.send('pagehide');
  await onLeave();
  assert.equal(writes.length, 2);
  firstRun();
  await generate();
  t.mock.timers.tick(300_000);
  firstRun();
  const beforeExpiry = copy('NMAIL_VAULT_KEY');
  t.mock.timers.tick(299_999);
  await beforeExpiry();
  assert.equal(writes.length, 3);
  t.mock.timers.tick(1);
  await beforeExpiry();
  assert.equal(writes.length, 3);
  assert.equal(page.buttons('설치용 값 만들기').length, 1);

  // A suspended tab can resume before its timeout callback has fired.
  await generate();
  const suspended = copy('NMAIL_SETUP_CODE');
  t.mock.timers.setTime(Date.now() + 600_000);
  await suspended();
  assert.equal(writes.length, 3);
  assert.equal(page.buttons('설치용 값 만들기').length, 1);

  await t.test('저장 단계에서 이름과 값을 따로 복사하고 기한이 지나면 이름만 남긴다', async () => {
    await generate();
    await go('보관했어요, 다음');
    const offset = writes.length;
    await copy('NMAIL_VAULT_KEY 이름')();
    await copy('NMAIL_VAULT_KEY 값')();
    await copy('NMAIL_SETUP_CODE 이름')();
    await copy('NMAIL_SETUP_CODE 값')();
    assert.equal(writes[offset], 'NMAIL_VAULT_KEY');
    assert.equal(writes[offset + 2], 'NMAIL_SETUP_CODE');
    assert.match(writes[offset + 1] + writes[offset + 3], /^[a-f0-9]{128}$/);
    hidden();
    const late = copy('NMAIL_VAULT_KEY 값');
    t.mock.timers.tick(600_000);
    await late();
    assert.equal(writes.length, offset + 4);
    assert.match(screen.textContent, /이 화면에는 남아 있지 않습니다/);
    assert.equal(page.buttons('값 복사').length, 0);
    assert.equal(page.buttons('이름 복사').length, 2);
    await go('이전');
  });

  await t.test('전에 쓰던 서버에는 새 값을 만드는 버튼 없이 확인 순서만 보여 준다', async () => {
    for (let n = 0; n < 2; n++) await go('이전');
    await go('전에 쓰던 서버예요');
    assert.match(screen.textContent, /덮어쓰지 마세요/);
    assert.match(screen.textContent, /NMAIL_VAULT_KEY와 KV_로 시작하는/);
    assert.doesNotMatch(screen.textContent, /설치용 값 만들기/);
    await go('이전');
    for (const name of first) await go(name);
  });

  await t.test(
    '다른 모듈에 앞선 값이 전달되지 않고 생성과 복사는 서버 설정을 바꾸지 않는다',
    async () => {
      const other = await import('../../web/views/first-run/index.js?other');
      const offset = writes.length;
      firstRun();
      assert.match(screen.textContent, /설정을 변경할 권한/);
      await generate();
      assert.match(screen.textContent, /자동으로 지워지지 않습니다/);
      await copy('NMAIL_VAULT_KEY')();
      await copy('NMAIL_SETUP_CODE')();
      other.firstRun();
      for (const name of first) await go(name);
      assert.equal(page.buttons('복사').length, 0);
      await generate();
      await copy('NMAIL_VAULT_KEY')();
      await copy('NMAIL_SETUP_CODE')();
      assert.equal(new Set(writes.slice(offset)).size, 4);
      hidden();
      firstRun();
      await copy('NMAIL_VAULT_KEY')();
      await copy('NMAIL_SETUP_CODE')();
      assert.ok(writes[offset] === writes.at(-2) && writes[offset + 1] === writes.at(-1));
      assert.equal(requests.mock.callCount(), 0);
      page.send('pagehide');
      await settle();
    },
  );
});
