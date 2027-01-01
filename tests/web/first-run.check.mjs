import assert from 'node:assert/strict';
import { test } from 'node:test';

test('설치용 값은 화면에 노출하지 않고 지우기, 페이지 이탈, 생성 후 10분에 복사를 차단한다', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: Date.now() });
  const events = new EventTarget();
  const writes = [];
  const requests = t.mock.method(globalThis, 'fetch', async () => assert.fail('서버 요청 금지'));
  const clipboard = { writeText: async (value) => writes.push(value) };
  const nodes = new Map();
  function element(name) {
    return {
      name,
      children: [],
      append(...items) {
        this.children.push(...items);
      },
      replaceChildren(...items) {
        this.children = items;
      },
      focus() {},
      setAttribute(key, value) {
        this[key] = value;
      },
      removeAttribute() {},
    };
  }
  const document = {
    createElement: element,
    getElementById(id) {
      if (!nodes.has(id)) nodes.set(id, element(id));
      return nodes.get(id);
    },
    querySelectorAll: () => [],
  };
  for (const [key, value] of Object.entries({
    addEventListener: events.addEventListener.bind(events),
    navigator: { clipboard },
    document,
  })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else delete globalThis[key];
    });
  }
  const { firstRun } = await import('../../web/views/first-run/index.js');
  const screen = document.getElementById('screen');
  function hidden() {
    assert.ok(
      !/[a-f0-9]{64}/i.test(JSON.stringify([...nodes.values()])),
      '설치용 값이 화면에 표시됨',
    );
    assert.deepEqual(nodes.get('error')?.children, []);
  }
  function find(node, type, text) {
    if (!node?.children) return;
    if (node.name === type && JSON.stringify(node).includes(text)) return node;
    return node.children.map((child) => find(child, type, text)).find(Boolean);
  }
  const generate = () => find(screen, 'button', '설치용 값 만들기').onclick();
  const copy = (name) => find(find(screen, 'section', name), 'button', '복사').onclick;
  firstRun();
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
  await find(screen, 'button', '화면에서 지우기').onclick();
  await vault();
  await setup();
  assert.equal(writes.length, 2);

  await generate();
  await vault();
  assert.equal(writes.length, 2);
  const onLeave = copy('NMAIL_SETUP_CODE');
  events.dispatchEvent(new Event('pagehide'));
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
  assert.ok(find(screen, 'button', '설치용 값 만들기'));

  // A suspended tab can resume before its timeout callback has fired.
  await generate();
  const suspended = copy('NMAIL_SETUP_CODE');
  t.mock.timers.setTime(Date.now() + 600_000);
  await suspended();
  assert.equal(writes.length, 3);
  assert.ok(find(screen, 'button', '설치용 값 만들기'));

  await t.test(
    '다른 모듈에 앞선 값이 전달되지 않고 생성과 복사는 서버 설정을 바꾸지 않는다',
    async () => {
      const other = await import('../../web/views/first-run/index.js?other');
      const offset = writes.length;
      firstRun();
      assert.ok(find(screen, 'p', '설정을 변경할 권한'));
      await generate();
      assert.ok(find(screen, 'p', '자동으로 지워지지 않습니다'));
      for (const name of ['NMAIL_VAULT_KEY', 'NMAIL_SETUP_CODE']) {
        const control = find(find(screen, 'section', name), 'button', '복사');
        assert.equal(control['aria-label'], name + ' 복사');
        await control.onclick();
      }
      other.firstRun();
      assert.equal(find(screen, 'button', '복사'), undefined);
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
      events.dispatchEvent(new Event('pagehide'));
    },
  );
});
