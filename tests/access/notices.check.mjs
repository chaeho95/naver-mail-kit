import { cloudHandler } from '../../src/app/http/agent.ts';
import { webHandler } from '../../src/app/http/owner.ts';
import { digest, memoryVault, randomId, validateLetter } from '../../src/entities/mailbox/index.ts';
import {
  accessMonitor,
  recentNotices,
  reserveNotice,
  deliverNotice,
} from '../../src/features/manage-access/index.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const origin = 'https://fixture.vercel.app';
const minute = 60000;
const env = { NMAIL_AUTH: 'builtin' };
const account = { login: 'test_only', password: randomId() };
async function fixture(active = true) {
  const vault = memoryVault(),
    session = randomId();
  const ctx = { vault, origin, setup: randomId(), sign: digest };
  if (active)
    await vault.change((s) => {
      s.owner = {
        active: { account, recovery: digest(randomId()) },
        session: { token: digest(session), end: Date.now() + 900000 },
      };
    });
  const notices = [];
  const send = async (user, mail, html) => {
    assert.deepEqual(user, account);
    validateLetter(mail);
    notices.push({ ...mail, html });
  };
  const mcp = cloudHandler(env, ctx, send),
    web = webHandler(env, ctx, undefined, send);
  const api = (body, token = '') =>
    web(
      new Request(origin + '/api/owner', {
        method: 'POST',
        headers: {
          origin,
          'content-type': 'application/json',
          cookie: '__Host-nmail-owner=' + token,
        },
        body: JSON.stringify(body),
      }),
    );
  const call = (authorization = '') =>
    mcp(
      new Request(origin + '/api/agent-mcp', {
        method: 'POST',
        headers: authorization ? { authorization } : {},
      }),
    );
  return { notices, send, ctx, api, call, session };
}

test('정상 MCP 인증 탐색은 제외하고 서로 다른 함수의 거부 시도를 합산하여 다섯 번째에만 경보한다', async () => {
  const { api, call, session, notices, ctx } = await fixture();
  for (let i = 0; i < 12; i++) assert.equal((await call()).status, 401);
  assert.equal((await ctx.vault.read()).security, undefined);
  const rogue = randomId();
  for (let i = 0; i < 3; i++) assert.equal((await call('Bearer ' + rogue)).status, 401);
  assert.equal((await api({ action: 'recover', code: rogue })).status, 401);
  assert.equal(notices.length, 0);
  const r = await api({ action: 'setup', setup: 'wrong', to: 'other@example.org' });
  assert.equal(r.status, 401);
  assert.equal(notices.length, 1);
  assert.equal(notices[0].to, 'test_only@naver.com');
  assert.match(notices[0].subject, /반복/);
  assert.match(notices[0].text, /5분/);
  for (const value of [rogue, session, account.password, 'other@example.org', origin])
    assert.ok(!JSON.stringify(notices).includes(value));
  assert.deepEqual(await r.json(), { error: 'invalid_setup' });
  const report = await (await api({ action: 'connections' }, session)).json();
  assert.equal(report.notices.length, 1);
  assert.deepEqual(Object.keys(report.notices[0]).sort(), ['at', 'delivery', 'kind']);
  assert.equal(report.notices[0].delivery, 'sent');
  assert.equal((await api({ action: 'connections' })).status, 401);
});

test('미등록 상태는 수신자를 만들지 않고 저장소나 SMTP가 실패해도 접근은 차단된다', async () => {
  const { api, call, ctx, notices } = await fixture(false);
  for (let i = 0; i < 10; i++)
    await api({ action: 'setup', setup: 'wrong', email: 'untrusted@naver.com' });
  assert.equal(notices.length, 0);
  assert.equal((await ctx.vault.read()).security, undefined);
  ctx.vault.change = async () => {
    throw Error('offline');
  };
  assert.equal((await call('Bearer invalid')).status, 401);
  const { ctx: other } = await fixture();
  const handler = cloudHandler(env, other, async () => {
    throw Error('SMTP secret');
  });
  for (let i = 0; i < 7; i++) {
    const r = await handler(
      new Request(origin + '/api/agent-mcp', { headers: { authorization: 'Bearer invalid' } }),
    );
    assert.equal(r.status, 401);
    assert.equal(await r.text(), '');
  }
  assert.equal(recentNotices(await other.vault.read())[0].delivery, 'failed');
});

test('5분 이동 구간, 동시 알림, 30분 중복 억제와 하루 한도를 인스턴스 교체 후에도 지킨다', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const { ctx, send, notices } = await fixture();
  const reject = () => accessMonitor(ctx, send)();
  for (let i = 0; i < 4; i++) await reject();
  t.mock.timers.tick(5 * minute);
  await reject();
  assert.equal(notices.length, 0);
  await Promise.all(Array.from({ length: 15 }, reject));
  assert.equal(notices.length, 1);
  for (let i = 0; i < 5; i++) {
    t.mock.timers.tick(30 * minute - 1);
    for (let j = 0; j < 5; j++) await reject();
    assert.equal(notices.length, i + 1);
    t.mock.timers.tick(1);
    for (let j = 0; j < 5; j++) await reject();
  }
  assert.equal(notices.length, 5);
  assert.equal(recentNotices(await ctx.vault.read())[0].delivery, 'limited');
  t.mock.timers.tick(24 * 60 * minute);
  assert.deepEqual(recentNotices(await ctx.vault.read()), []);
  for (let i = 0; i < 5; i++) await reject();
  assert.equal(notices.length, 6);
});

test('보안 알림은 종류마다 제목과 할 일을 알리고 서버 주소나 계정 정보를 넣지 않는다', async () => {
  const { ctx, send, notices } = await fixture();
  const kinds = [
    ['installed', /설치를 마쳤습니다/],
    ['recovered', /패스키를 새로 등록했습니다/],
    ['policy', /자동 승인 설정이 바뀌었습니다/],
    ['access', /인증 시도가 여러 번 거절됐습니다/],
    ['replay', /AI 연결 하나를 차단했습니다/],
    ['connected', /Claude 연결을 허용했습니다[\s\S]+권한: 메일 조회\n/, false],
    ['connected', /Claude 연결을 허용했습니다[\s\S]+권한: 메일 조회와 이동/, true],
  ];
  for (const [kind, message, prepare] of kinds) {
    const detail = { client: 'Claude', prepare };
    const task = await ctx.vault.change((s) => reserveNotice(s, kind, detail));
    assert.equal(await deliverNotice(ctx, task, send), 'sent');
    const { subject, text, html } = notices.at(-1);
    assert.match(subject, /^\[Naver Mail Kit\] 보안 알림 - /);
    assert.match(text, message);
    assert.match(text, /\(KST\)[\s\S]+내가 한 일이 아니라면[\s\S]+If this was not you/);
    assert.equal(html.includes('확인 필요'), ['access', 'replay'].includes(kind));
    for (const value of [account.login, account.password, origin, 'vercel.app'])
      assert.ok(!(text + html).includes(value), kind);
  }
});

test('보안 알림 목록은 최신 8건의 최소 정보만 노출하며 외부 이름을 메일에 반영하지 않는다', async () => {
  const { ctx, send, notices } = await fixture();
  for (let i = 0; i < 12; i++) {
    const task = await ctx.vault.change((s) =>
      reserveNotice(s, 'connected', { client: 'Bad\r\nrecipient@example.org', prepare: false }),
    );
    if (task) await deliverNotice(ctx, task, send);
  }
  assert.equal(notices.length, 10);
  assert.equal(recentNotices(await ctx.vault.read()).length, 8);
  assert.ok(!JSON.stringify(notices).includes('recipient@example.org'));
});
