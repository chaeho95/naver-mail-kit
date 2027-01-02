import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openPage, serve, settle } from './dom.mjs';

const later = () => Date.now() + 300_000;

test('웹에서 세션이 해제되면 비공개 화면을 닫고 중복 클릭과 기존 버튼 상태를 보호한다', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const page = openPage(t);
  const { screen, error, status } = page;
  const idle = page.document.createElement('button');
  idle.textContent = '그대로 둘 버튼';
  const disabled = page.document.createElement('button');
  disabled.disabled = true;
  page.document.body.append(idle, disabled);
  const calls = serve(t, {
    status: () => ({
      stage: 'ready',
      email: 'fixture@example.org',
      sessionExpires: Date.now() + 60_000,
    }),
    connections: () => ({
      connections: [],
      sortingAvailable: true,
      sort: {
        id: 'plan',
        client: 'Example',
        state: 'pending',
        expires: later(),
        folders: ['INBOX'],
        destinations: { work: '업무' },
        rules: [],
        total: 10,
      },
    }),
    pending: () => ({
      items: [
        {
          id: 'request',
          expires: later(),
          count: 1,
          connection: { id: 'example-grant', client: 'Example' },
          request: { type: 'move', folder: 'INBOX', destination: '업무' },
        },
      ],
    }),
    logout: { error: 'unauthorized' },
  });
  const actions = () => calls.map(([action]) => action);
  await import('../../web/app.js');
  await settle();
  assert.match(page.text(), /fixture@example.org/);
  // An individual request and a full sorting plan can be pending at the same time.
  const all = page.document.querySelectorAll('button').map((b) => b.textContent);
  for (const name of ['정리 계획 거절', '거절'])
    assert.equal(all.filter((text) => text === name).length, 1, name);
  const [logout] = page.buttons('로그아웃');
  await Promise.all([logout.onclick(), logout.onclick()]);
  assert.deepEqual(actions(), ['status', 'connections', 'pending', 'logout']);
  assert.doesNotMatch(page.document.body.textContent, /fixture@example.org/);
  assert.equal(page.rail.children.length + page.account.children.length, 0);
  assert.match(page.document.title, /패스키로 로그인/);
  assert.match(error.textContent, /패스키/);
  assert.equal(status.textContent, '');
  assert.equal(disabled.disabled, true);
  t.mock.timers.tick(60001);
  assert.match(error.textContent, /패스키/);

  const { api } = await import('../../web/shared/api/owner.js');
  const { run, clearAfter, confirmed } = await import('../../web/shared/ui/screen.js');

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
          screen.replaceChildren(response.receipt);
        });
        t.mock.timers.tick(1001);
        assert.doesNotMatch(screen.textContent, /private/);
        assert.match(page.document.title, /패스키로 로그인/);
        assert.equal(signal.aborted, true);
        assert.match(error.textContent, /세션/);
        const next = Promise.withResolvers();
        const current = run(() => next.promise);
        if (outcome === '성공') late.resolve(Response.json({ receipt: 'private' }));
        else late.reject(Error('old error'));
        await previous;
        assert.doesNotMatch(screen.textContent, /private/);
        assert.equal(status.textContent, '확인하고 있습니다.');
        assert.equal(idle.disabled, true);
        assert.equal(fetch.mock.callCount(), 1);
        next.resolve();
        await current;
        assert.equal(status.textContent, '');
        assert.equal(idle.disabled, false);
        assert.equal(disabled.disabled, true);
      },
    );
  }

  await t.test('확인 창이 열린 채 세션이 끝나면 창을 닫고 승인하지 않는다', async () => {
    const answers = [];
    const ask = () =>
      run(async () => answers.push(await confirmed({ title: '확인', action: '승인하고 실행' })));
    clearAfter(1000);
    const expired = ask();
    await settle();
    const [approve] = page.buttons('승인하고 실행');
    assert.ok(approve);
    t.mock.timers.tick(1001);
    await expired;
    assert.deepEqual(answers, [false]);
    assert.equal(page.document.querySelectorAll('dialog').length, 0);
    assert.match(error.textContent, /세션/);
    // A click that lands on the closed dialog changes nothing.
    approve.onclick();
    await settle();
    assert.deepEqual(answers, [false]);

    for (const [text, accepted] of [
      ['돌아가기', false],
      ['승인하고 실행', true],
    ]) {
      const pending = ask();
      await settle();
      page.press(text);
      await pending;
      assert.equal(answers.at(-1), accepted);
      assert.equal(page.document.querySelectorAll('dialog').length, 0);
    }
    const escaped = ask();
    await settle();
    page.document.querySelectorAll('dialog')[0].oncancel({ preventDefault() {} });
    await escaped;
    assert.equal(answers.at(-1), false);
  });

  await t.test('아무 요청이 없을 때 15분이 지나도 화면을 잠그고 이유를 알린다', () => {
    screen.replaceChildren('private');
    clearAfter(15 * 60_000);
    t.mock.timers.tick(15 * 60_000 - 1);
    assert.match(screen.textContent, /private/);
    t.mock.timers.tick(1);
    assert.doesNotMatch(screen.textContent, /private/);
    assert.match(error.textContent, /15분이 지나/);
  });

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
      const requests = serve(subtest, { loginOptions: {}, login: {} });
      const pending = run(() => authenticate(false));
      await settle();
      assert.equal(signal.aborted, false);
      page.send('pagehide');
      assert.equal(signal.aborted, true);
      credential.resolve({ toJSON: () => ({}) });
      await pending;
      assert.deepEqual(
        requests.map(([action]) => action),
        ['loginOptions'],
      );
      assert.deepEqual(screen.childNodes, []);
      assert.equal(status.textContent, '');
    },
  );
});
