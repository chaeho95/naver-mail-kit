import { test } from 'node:test';
import assert from 'node:assert/strict';

const origin = 'https://owner.invalid';

test('웹에서 세션이 해제되면 비공개 화면을 닫고 중복 클릭과 기존 버튼 상태를 보호한다', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const nodes = new Map();
  const buttons = [];
  function element(name) {
    const node = {
      children: [],
      append(...items) {
        this.children.push(...items);
      },
      replaceChildren(...items) {
        this.children = items;
      },
      focus() {},
      setAttribute() {},
      removeAttribute() {},
      querySelectorAll() {
        return [];
      },
    };
    if (name === 'button') buttons.push(node);
    return node;
  }
  const document = {
    documentElement: {},
    createElement: element,
    getElementById(id) {
      if (!nodes.has(id)) nodes.set(id, element(id));
      return nodes.get(id);
    },
    querySelectorAll(selector) {
      return buttons.filter((b) => selector === 'button' || !b.disabled);
    },
  };
  const disabled = element('button');
  disabled.disabled = true;
  const events = new EventTarget();
  const globals = {
    document,
    location: new URL(origin),
    addEventListener: events.addEventListener.bind(events),
  };
  for (const [name, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else delete globalThis[name];
    });
    globalThis[name] = value;
  }
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    const { action } = JSON.parse(options.body);
    calls.push(action);
    if (action === 'status')
      return Response.json({
        stage: 'ready',
        email: 'fixture@example.org',
        sessionExpires: Date.now() + 60000,
      });
    if (action === 'connections')
      return Response.json({
        connections: [],
        sortingAvailable: true,
        sort: {
          id: 'plan',
          client: 'Example',
          state: 'pending',
          expires: Date.now() + 300000,
          folders: ['INBOX'],
          destinations: { work: '업무' },
          rules: [],
          total: 10,
        },
      });
    if (action === 'pending')
      return Response.json({
        items: [{ id: 'request', expires: Date.now() + 300000, summary: 'Example request' }],
      });
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  });
  await import('../../web/app.js');
  await new Promise((resolve) => setImmediate(resolve));
  const screen = nodes.get('screen');
  assert.match(JSON.stringify(screen.children), /fixture@example.org/);
  // An individual request and a full sorting plan can be pending at the same time.
  for (const name of ['정리 계획 거절', '거절'])
    assert.equal(buttons.filter((b) => b.children.includes(name)).length, 1, name);
  const logout = buttons.find((b) => b.children.includes('로그아웃'));
  await Promise.all([logout.onclick(), logout.onclick()]);
  assert.deepEqual(calls, ['status', 'connections', 'pending', 'logout']);
  assert.doesNotMatch(JSON.stringify(screen.children), /fixture@example.org/);
  assert.match(document.title, /패스키로 로그인/);
  assert.match(nodes.get('error').textContent, /패스키/);
  assert.equal(nodes.get('status').textContent, '');
  assert.equal(disabled.disabled, true);
  t.mock.timers.tick(60001);
  assert.match(nodes.get('error').textContent, /패스키/);

  const { api } = await import('../../web/shared/api/owner.js');
  const { run, clearAfter } = await import('../../web/shared/ui/screen.js');

  for (const outcome of ['성공', '실패']) {
    await t.test(
      '세션 만료 후 도착한 ' + outcome + ' 응답은 다음 화면과 버튼에 간섭하지 않는다',
      async (subtest) => {
        const late = Promise.withResolvers();
        let signal;
        const fetch = subtest.mock.method(globalThis, 'fetch', async (_, options) => {
          signal = options.signal;
          // Some requests can finish even if the browser stops waiting for them.
          return late.promise;
        });
        screen.replaceChildren('private');
        clearAfter(1000);
        const previous = run(async () => {
          const response = await api('preview', { id: 'old-request' });
          screen.replaceChildren(response.summary);
        });
        t.mock.timers.tick(1001);
        assert.doesNotMatch(JSON.stringify(screen.children), /private/);
        assert.match(document.title, /패스키로 로그인/);
        assert.equal(signal.aborted, true);
        assert.match(nodes.get('error').textContent, /세션/);
        const next = Promise.withResolvers();
        const current = run(() => next.promise);
        if (outcome === '성공') late.resolve(Response.json({ summary: 'private' }));
        else late.reject(Error('old error'));
        await previous;
        assert.doesNotMatch(JSON.stringify(screen.children), /private/);
        assert.equal(nodes.get('status').textContent, '확인하고 있습니다…');
        assert.equal(buttons.at(-1).disabled, true);
        assert.equal(fetch.mock.callCount(), 1);
        next.resolve();
        await current;
        assert.equal(nodes.get('status').textContent, '');
        assert.equal(buttons.at(-1).disabled, false);
        assert.equal(disabled.disabled, true);
      },
    );
  }

  await t.test(
    '화면을 떠난 뒤 완료된 패스키 확인은 로그인 요청을 전송하지 않는다',
    async (subtest) => {
      const { authenticate } = await import('../../web/features/passkey/index.js');
      const credential = Promise.withResolvers();
      let signal;
      const navigator = {
        credentials: {
          get: (options) => {
            signal = options.signal;
            return credential.promise;
          },
        },
      };
      const PublicKeyCredential = {
        parseCreationOptionsFromJSON: (options) => options,
        parseRequestOptionsFromJSON: (options) => options,
      };
      for (const [name, value] of Object.entries({ navigator, PublicKeyCredential })) {
        const original = Object.getOwnPropertyDescriptor(globalThis, name);
        subtest.after(() => {
          if (original) Object.defineProperty(globalThis, name, original);
          else delete globalThis[name];
        });
        Object.defineProperty(globalThis, name, { configurable: true, value });
      }
      const actions = [];
      subtest.mock.method(globalThis, 'fetch', async (_, options) => {
        actions.push(JSON.parse(options.body).action);
        return Response.json({});
      });
      const pending = run(() => authenticate(false));
      await new Promise((resolve) => setImmediate(resolve));
      assert.equal(signal.aborted, false);
      events.dispatchEvent(new Event('pagehide'));
      assert.equal(signal.aborted, true);
      credential.resolve({ toJSON: () => ({}) });
      await pending;
      assert.deepEqual(actions, ['loginOptions']);
      assert.deepEqual(screen.children, []);
      assert.equal(nodes.get('status').textContent, '');
    },
  );
});
