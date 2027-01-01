import { cloudHandler, resourceHandler } from '../../src/app/http/agent.ts';
import { webHandler } from '../../src/app/http/owner.ts';
import { webWorkflow } from '../../src/app/http/workflow.ts';
import { configuration, digest, memoryVault, randomId } from '../../src/entities/mailbox/index.ts';
import { handleOwner } from '../../src/features/manage-access/index.ts';
import { review } from '../../src/features/web-review/index.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const host = 'private-mail.vercel.app',
  origin = 'https://' + host;
const env = {
  VERCEL_ENV: 'production',
  VERCEL_PROJECT_PRODUCTION_URL: host,
  NMAIL_SETUP_CODE: randomBytes(32).toString('hex'),
  NMAIL_VAULT_KEY: randomBytes(32).toString('hex'),
  KV_REST_API_URL: 'https://fake.upstash.io',
  KV_REST_API_TOKEN: randomId(),
};
const context = () => ({ ...configuration(env), vault: memoryVault() });
const headers = { origin, 'content-type': 'application/json' };
const req = (data, h = headers, method = 'POST') =>
  new Request(origin + '/api/owner', {
    method,
    headers: h,
    ...(method === 'POST' ? { body: JSON.stringify(data) } : {}),
  });
const send = { type: 'send', to: 'fixture@example.org', subject: 'Example', text: 'Test draft' };
const ref = { folder: 'INBOX', uid: 7, uidValidity: '41' };
async function fixture() {
  const ctx = context(),
    id = randomId(),
    session = randomId();
  await ctx.vault.change((s) => {
    s.owner = {
      active: { account: { login: 'fixture', password: 'fake' } },
      session: { token: digest(session), end: Date.now() + 1800000 },
    };
    s.grants.active = [
      { id, access: 'mock', expires: Date.now() + 1800000, scopes: ['mail:read', 'mail:prepare'] },
    ];
  });
  return { ctx, id, session, flow: webWorkflow(ctx, id, ['mail:read', 'mail:prepare']) };
}

test('Vercel은 안내 페이지와 분리되어 있고 보안 헤더와 검색 경로를 제공한다', async () => {
  const v = JSON.parse(readFileSync('vercel.json', 'utf8'));
  assert.equal(v.outputDirectory, 'web');
  assert.ok(
    v.rewrites.some(
      (r) =>
        r.source === '/.well-known/oauth-authorization-server' && r.destination === '/api/issuer',
    ),
  );
  assert.match(
    v.headers[0].headers.find((h) => h.key === 'Content-Security-Policy').value,
    /frame-ancestors 'none'/,
  );
  const web = webHandler(env);
  for (const p of ['/.well-known/oauth-authorization-server', '/api/issuer']) {
    const m = await (await web(new Request(origin + p))).json();
    assert.equal(m.issuer, origin);
    for (const key of [
      'registration_endpoint',
      'authorization_endpoint',
      'token_endpoint',
      'revocation_endpoint',
    ]) {
      const file = new URL(m[key]).pathname.slice(1) + '.js';
      assert.ok(readFileSync(file, 'utf8').includes('webHandler'));
    }
  }
  const resource = await resourceHandler(env)(
    new Request(origin + '/.well-known/oauth-protected-resource'),
  ).json();
  assert.deepEqual(resource.authorization_servers, [origin]);
  assert.equal(resource.resource, origin + '/api/agent-mcp');
  const r = await cloudHandler(env)(new Request(resource.resource));
  assert.equal(r.status, 401);
  assert.match(r.headers.get('www-authenticate'), /oauth-protected-resource/);
  for (const invalid of [
    { VERCEL_ENV: 'preview' },
    { NMAIL_AUTH: 'bearer' },
    { KV_REST_API_TOKEN: '' },
    { NMAIL_KEY_SHA256: 'a'.repeat(64) },
  ]) {
    const e = { ...env, ...invalid };
    assert.equal((await webHandler(e)(req({ action: 'status' }))).status, 503);
    assert.equal((await cloudHandler(e)(new Request(resource.resource))).status, 503);
  }
});
test('소유자 API가 교차 출처, 중복 쿠키, 큰 요청과 세션 없는 접근을 거부한다', async () => {
  const web = webHandler(env, context());
  for (const [h, status] of [
    [{ 'content-type': 'application/json' }, 403],
    [{ ...headers, origin: 'https://example.org' }, 403],
    [{ ...headers, 'sec-fetch-site': 'cross-site' }, 403],
    [{ ...headers, host: 'wrong.invalid' }, 404],
    [{ ...headers, 'content-type': 'text/plain' }, 415],
    [{ ...headers, cookie: '__Host-nmail-owner=a; __Host-nmail-owner=b' }, 400],
  ]) {
    assert.equal((await web(req({ action: 'status' }, h))).status, status);
  }
  assert.equal((await web(req({}, headers, 'GET'))).status, 405);
  assert.equal((await web(req({ action: 'status', huge: 'x'.repeat(32769) }))).status, 413);
  for (const action of [
    'pending',
    'preview',
    'approve',
    'reject',
    'allow',
    'connections',
    'disconnect',
  ]) {
    const r = await web(req({ action }));
    assert.equal(r.status, 401);
    assert.match(r.headers.get('cache-control'), /no-store/);
  }
});
test('인증번호는 서버에서 고정한 수신자에게만 보내고 세션과 비밀을 API 응답에 넣지 않는다', async () => {
  const ctx = context(),
    sent = [];
  const web = webHandler(env, ctx, (...args) =>
    handleOwner(
      ...args,
      async (_, mail) => {
        sent.push(mail);
      },
      async () => ({}),
    ),
  );
  const data = {
    action: 'setup',
    setup: ctx.setup,
    email: 'fixture@naver.com',
    password: 'fixture-secret',
    to: 'other@example.org',
  };
  const r = await web(req(data));
  assert.equal(r.status, 200);
  const token = r.headers.get('set-cookie');
  assert.match(
    token,
    /^__Host-nmail-owner=.*; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=900$/,
  );
  const otp = sent[0].text.match(/\d{6}/)[0];
  assert.equal(sent[0].to, data.email);
  const result = await r.text();
  for (const secret of [
    otp,
    data.password,
    data.setup,
    data.email,
    token.split(';')[0].split('=')[1],
  ])
    assert.ok(!result.includes(secret));
  assert.equal((await web(req({ action: 'verify', code: otp }))).status, 401);
  const verified = await web(
    req({ action: 'verify', code: otp }, { ...headers, cookie: token.split(';')[0] }),
  );
  assert.equal(verified.status, 200);
  assert.notEqual(verified.headers.get('set-cookie'), token);
});
test('소유자만 발송을 확정하며 중복 실행, 재시도, 회수한 연결은 차단된다', async () => {
  const { ctx, session, flow, id } = await fixture();
  await assert.rejects(webWorkflow(ctx, id, ['mail:read']).queue(send), { status: 403 });
  const item = await flow.queue(send);
  await assert.rejects(flow.queue(send), { status: 409 });
  const act = (a, s = session, services) => review(ctx, a, item, s, services);
  await assert.rejects(act('approve', 'wrong'), { status: 401 });
  await assert.rejects(act('approve'), { code: 'preview_required' });
  const preview = await act('preview');
  assert.match(preview.summary, /fixture@example.org/);
  item.receipt = preview.receipt;
  const mail = [];
  const sendMail = async (_, v) => {
    mail.push(v);
  };
  const decisions = await Promise.allSettled([
    act('approve', session, { sendMail }),
    act('approve', session, { sendMail }),
  ]);
  assert.equal(decisions.filter((x) => x.status === 'fulfilled').length, 1);
  assert.equal(mail.length, 1);
  const failed = await flow.queue(send);
  failed.receipt = (await review(ctx, 'preview', failed, session)).receipt;
  await assert.rejects(
    review(ctx, 'approve', failed, session, {
      sendMail: async () => {
        throw Error('private');
      },
    }),
    { code: 'uncertain' },
  );
  await assert.rejects(review(ctx, 'approve', failed, session, { sendMail }), { code: 'expired' });
  const pending = await flow.queue(send);
  await ctx.vault.change((s) => {
    s.grants = {};
  });
  await assert.rejects(review(ctx, 'approve', pending, session, { sendMail }), { code: 'expired' });
  assert.equal((await review(ctx, 'pending', {}, session)).items.length, 0);
  assert.equal(mail.length, 1);
});
test('새 인스턴스에서도 대기 시간을 연장하지 않고 읽음과 이동은 확인한 UID 한 건만 처리한다', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const { ctx, session, flow } = await fixture();
  const change = [];
  const services = {
    inspectMail: async () => ({ from: 'fixture', subject: 'message' }),
    changeMail: async (_, r, a) => change.push([r, a]),
  };
  const pending = await flow.queue(send);
  t.mock.timers.tick(899999);
  const web = webHandler(env, ctx);
  const get = async () =>
    (
      await web(req({ action: 'pending' }, { ...headers, cookie: '__Host-nmail-owner=' + session }))
    ).json();
  assert.equal((await get()).items[0].expires, pending.expires);
  t.mock.timers.tick(1);
  assert.deepEqual((await get()).items, []);
  await assert.rejects(review(ctx, 'approve', pending, session, services), { code: 'expired' });
  for (const a of [
    { type: 'read', seen: true },
    { type: 'move', destination: 'Archive' },
  ]) {
    const job = await flow.queue({ ...a, ref });
    assert.match((await review(ctx, 'preview', job, session, services)).summary, /message/);
    job.receipt = (await review(ctx, 'preview', job, session, services)).receipt;
    await review(ctx, 'approve', job, session, services);
    assert.deepEqual(change.pop(), [ref, a]);
  }
  const rejected = await flow.queue(send);
  await review(ctx, 'reject', rejected, session);
  await assert.rejects(review(ctx, 'approve', rejected, session, services), { code: 'expired' });
});
test('해제된 연결의 요청은 즉시 숨기고 새 요청에 빈 자리를 돌려준다', async () => {
  const { ctx, id, flow, session } = await fixture();
  for (let i = 0; i < 10; i++) await flow.queue({ ...send, subject: 'Test ' + i });
  await assert.rejects(flow.queue(send), { code: 'full' });
  const next = randomId();
  await ctx.vault.change((s) => {
    s.grants.active[0].id = next;
  });
  assert.notEqual(id, next);
  assert.deepEqual((await review(ctx, 'pending', {}, session)).items, []);
  const { id: job } = await webWorkflow(ctx, next, ['mail:read', 'mail:prepare']).queue(send);
  assert.equal((await review(ctx, 'pending', {}, session)).items[0].id, job);
});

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
});
