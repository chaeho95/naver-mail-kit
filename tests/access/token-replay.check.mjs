import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomId } from '../../src/entities/mailbox/index.ts';
import { access, manage } from '../../src/features/manage-access/index.ts';
import { fixture, register, fake } from './oauth-fixture.mjs';

test('동시 코드 교환은 한 번만 성공하고 재사용된 연결을 닫는다', async () => {
  const { ctx, allow, exchange } = await fixture();
  const { code } = await allow();
  const codes = await Promise.all([exchange(code), exchange(code)]);
  assert.deepEqual(codes.map((r) => r.status).sort(), [200, 400]);
  const first = await codes.find((r) => r.ok).json();
  assert.equal(await access(ctx, 'Bearer ' + first.access_token), undefined);
});

// AI 회사는 여러 서버에서 같은 연결을 쓴다. 한쪽이 토큰을 새로 받아도 다른 쪽 요청이 끊기면 안 된다.
test('새 토큰을 받아도 이전 액세스 토큰은 15분 동안 쓸 수 있고 연결을 끊으면 모두 막힌다', async (t) => {
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const { ctx, session, allow, exchange, refresh } = await fixture();
  const { code, id } = await allow(true);
  const issued = [await (await exchange(code)).json()];
  const usable = async () =>
    (
      await Promise.all(issued.map(({ access_token }) => access(ctx, 'Bearer ' + access_token)))
    ).map(Boolean);
  for (let i = 0; i < 3; i++) {
    now += 120000;
    issued.push(await (await refresh(issued.at(-1).refresh_token)).json());
  }
  assert.deepEqual(await usable(), [true, true, true, true]);
  now += 540000;
  assert.deepEqual(await usable(), [false, true, true, true]);
  now += 240000;
  assert.deepEqual(await usable(), [false, false, false, true]);
  issued.push(await (await refresh(issued.at(-1).refresh_token)).json());
  assert.deepEqual(await usable(), [false, false, false, true, true]);
  await ctx.vault.change((s) => {
    s.owner.session.end = now + 900000;
  });
  await manage(ctx, 'disconnect', { id }, session);
  assert.deepEqual(await usable(), Array(5).fill(false));
});

test('이전 액세스 토큰은 최근 16개까지만 받고 저장소에는 해시값만 남긴다', async () => {
  const { ctx, allow, exchange, refresh } = await fixture();
  const issued = [await (await exchange((await allow()).code)).json()];
  for (let i = 0; i < 20; i++)
    issued.push(await (await refresh(issued.at(-1).refresh_token)).json());
  const usable = [];
  for (const { access_token } of issued)
    usable.push(Boolean(await access(ctx, 'Bearer ' + access_token)));
  assert.deepEqual(usable, [...Array(4).fill(false), ...Array(17).fill(true)]);
  const saved = JSON.stringify(await ctx.vault.read());
  for (const { access_token, refresh_token } of issued)
    for (const value of [access_token, refresh_token]) {
      assert.ok(!saved.includes(value));
      assert.ok(!saved.includes(value.split('.')[2]));
    }
});

test('겹치거나 응답을 받지 못해 다시 보낸 갱신은 30초 동안 같은 갱신 토큰으로 이어 준다', async (t) => {
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const notices = [];
  const { ctx, allow, exchange, refresh } = await fixture({}, async (_, letter) => {
    notices.push(letter);
  });
  const first = await (await exchange((await allow()).code)).json();
  const together = await Promise.all([1, 2, 3].map(() => refresh(first.refresh_token)));
  assert.deepEqual(
    together.map((r) => r.status),
    [200, 200, 200],
  );
  const tokens = await Promise.all(together.map((r) => r.json()));
  now += 29999;
  tokens.push(await (await refresh(first.refresh_token)).json());
  assert.equal(new Set(tokens.map((r) => r.refresh_token)).size, 1);
  assert.equal(new Set(tokens.map((r) => r.access_token)).size, 4);
  for (const { access_token } of [first, ...tokens])
    assert.ok(await access(ctx, 'Bearer ' + access_token));
  const next = await (await refresh(tokens[0].refresh_token)).json();
  assert.notEqual(next.refresh_token, tokens[0].refresh_token);
  assert.deepEqual(notices, []);
  // 두 번 전에 쓴 토큰은 30초가 지나지 않았어도 재사용으로 본다.
  assert.equal((await refresh(first.refresh_token)).status, 400);
  for (const { access_token } of [first, ...tokens, next])
    assert.equal(await access(ctx, 'Bearer ' + access_token), undefined);
  assert.equal((await refresh(next.refresh_token)).status, 400);
  assert.equal(notices.length, 1);
});

test('대기와 연결 수에 상한을 적용하고 만료 또는 해제한 자리를 다시 쓴다', async (t) => {
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const { ctx, authorize, session, allow, consent, exchange } = await fixture();
  for (let i = 0; i < 6; i++) assert.equal((await authorize()).status, 302);
  await assert.rejects(authorize(), { status: 429 });
  now += 300000;
  await ctx.vault.change((s) => {
    s.owner.session.end = now + 900000;
  });
  for (let i = 0; i < 10; i++) assert.equal((await exchange((await allow()).code)).status, 200);
  const { act } = await consent();
  await assert.rejects(act('allow'), { code: 'connection_limit' });
  const { connections } = await manage(ctx, 'connections', {}, session);
  assert.equal(connections.length, 10);
  await manage(ctx, 'disconnect', { id: connections[0].id }, session);
  assert.ok((await act('allow')).redirect);
});

test('인가 코드와 갱신 토큰 재사용 시 먼저 권한을 폐기하고 본인에게 한 번만 알린다', async (t) => {
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  for (const kind of ['code', 'refresh']) {
    const attempts = [];
    const notify = async (account, letter) => {
      attempts.push({ account, letter, active: (await ctx.vault.read()).grants.active.length });
      if (kind === 'refresh') throw Error('fixture-mail-failure');
    };
    const { ctx, allow, exchange, refresh, session } = await fixture({}, notify);
    const { code, id } = await allow();
    const issued = await (await exchange(code)).json();
    const wrongId = (await (await register(ctx)).json()).client_id;
    const current = kind === 'code' ? issued : await (await refresh(issued.refresh_token)).json();
    assert.equal((await exchange(code, { code_verifier: randomId() })).status, 400);
    assert.equal((await refresh(issued.refresh_token, { client_id: wrongId })).status, 400);
    assert.ok(await access(ctx, 'Bearer ' + current.access_token));
    assert.equal(attempts.length, 0);
    now += 30000;
    const replay = () => (kind === 'code' ? exchange(code) : refresh(issued.refresh_token));
    for (const response of await Promise.all([replay(), replay()])) {
      assert.equal(response.status, 400);
      assert.deepEqual(await response.json(), { error: 'invalid_grant' });
    }
    assert.equal((await replay()).status, 400);
    assert.equal(await access(ctx, 'Bearer ' + current.access_token), undefined);
    assert.equal(attempts.length, 1);
    assert.equal(attempts[0].active, 0);
    assert.deepEqual(attempts[0].account, fake);
    assert.equal(attempts[0].letter.to, fake.login + '@naver.com');
    const { connections, notices } = await manage(ctx, 'connections', {}, session);
    assert.deepEqual(connections, []);
    assert.equal(notices.length, 1);
    assert.equal(notices[0].kind, 'replay');
    assert.equal(notices[0].delivery, kind === 'refresh' ? 'failed' : 'sent');
    const exposed = JSON.stringify([notices, attempts[0].letter]);
    for (const value of [
      fake.password,
      session,
      code,
      id,
      issued.refresh_token,
      current.refresh_token,
      current.access_token,
      'fixture-mail-failure',
    ]) {
      assert.ok(!exposed.includes(value));
    }
  }
});

test('재사용 경보 예약 트랜잭션이 충돌하면 재시도에서 취소된 알림을 발송하지 않는다', async () => {
  const attempts = [];
  const { ctx, allow, exchange } = await fixture({}, async (_, letter) => {
    attempts.push(letter);
  });
  const { code } = await allow();
  assert.equal((await exchange(code)).status, 200);
  const change = ctx.vault.change;
  ctx.vault.change = async (fn) => {
    // 다른 인스턴스가 이미 연결을 폐기한 상황으로 CAS를 재시도한다.
    fn(await ctx.vault.read());
    await change((s) => {
      s.grants.active = [];
    });
    return change(fn);
  };
  assert.equal((await exchange(code)).status, 400);
  assert.deepEqual(attempts, []);
});

test('재사용 경보 메일 발송 간격과 일일 한도에 관계없이 해당 연결은 즉시 차단한다', async (t) => {
  const start = Date.now();
  let now = start;
  t.mock.method(Date, 'now', () => now);
  const notifications = [];
  const { ctx, session, allow, exchange } = await fixture({}, async (_, letter) => {
    notifications.push(letter);
  });
  for (const [elapsed, count] of [
    [0, 1],
    [59999, 1],
    [60000, 2],
    [120000, 3],
    [180000, 4],
    [240000, 5],
    [300000, 5],
    [86400001, 6],
  ]) {
    now = start + elapsed;
    await ctx.vault.change((s) => {
      s.owner.session.end = now + 900000;
    });
    const { code } = await allow();
    const issued = await (await exchange(code)).json();
    assert.equal((await exchange(code)).status, 400);
    assert.equal(await access(ctx, 'Bearer ' + issued.access_token), undefined);
    assert.equal(notifications.length, count);
    if (elapsed === 300000) {
      const { notices } = await manage(ctx, 'connections', {}, session);
      assert.equal(notices[0].delivery, 'limited');
    }
  }
});
