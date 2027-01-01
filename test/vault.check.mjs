import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { builtIn, configuration, digest, randomId, redisVault } from '../src/vault.ts';

const host = 'fixture.vercel.app';
const origin = 'https://' + host;
const prefix = 'nmail:{' + digest(origin) + '}:';
const stateKey = prefix + 'v1';
const pendingKey = prefix + 'enrollment';
const slot = (i) => prefix + 'job:' + i;
const env = {
  VERCEL_ENV: 'production',
  VERCEL_PROJECT_PRODUCTION_URL: host,
  KV_REST_API_URL: 'https://fixture.upstash.io',
  KV_REST_API_TOKEN: randomId(),
  NMAIL_SETUP_CODE: randomBytes(32).toString('hex'),
  NMAIL_VAULT_KEY: randomBytes(32).toString('hex'),
};
const fixtureJob = () => ({
  id: randomId(),
  grant: randomId(),
  expires: Date.now() + 900000,
  action: { type: 'send', to: 'test@example.test', subject: '테스트', text: randomId() },
});

// 두 함수 인스턴스가 같은 저장소를 쓰는 상황에서 명령 단위로만 원자성을 제공한다.
function storage() {
  const key = randomBytes(32),
    rows = new Map(),
    deadlines = new Map(),
    commands = [];
  let budget = 0,
    resetAt = 0;
  function lookup(k) {
    if (deadlines.get(k) <= Date.now()) {
      rows.delete(k);
      deadlines.delete(k);
    }
    return rows.get(k) ?? '';
  }
  async function execute([name, lua, n, ...params]) {
    commands.push([name, lua, n, ...params]);
    assert.equal(name, 'EVAL');
    const keys = params.slice(0, n);
    const args = params.slice(n);
    if (keys[0] === prefix + 'budget') {
      assert.match(lua, /INCR/);
      if (resetAt <= Date.now()) {
        budget = 0;
        resetAt = Date.now() + 60000;
      }
      if (++budget > args[0]) return 0;
      return keys.slice(1).map(lookup);
    }
    if (keys.some((k, i) => lookup(k) !== args[i])) return 0;
    const [target, value, expires, enrollment] = args.slice(n);
    const k = keys[target - 1];
    if (value === '') {
      rows.delete(k);
      deadlines.delete(k);
    } else {
      rows.set(k, value);
      if (k !== stateKey) {
        assert.match(lua, /PXAT/);
        deadlines.set(k, expires);
      } else if (enrollment) {
        assert.equal(keys[1], pendingKey);
        rows.set(pendingKey, enrollment);
        deadlines.set(pendingKey, expires);
      } else {
        rows.delete(pendingKey);
        deadlines.delete(pendingKey);
      }
    }
    return 1;
  }
  return { key, rows, deadlines, commands, execute, open: () => redisVault(origin, key, execute) };
}

test('Vercel 운영 주소와 인증 방식, 서로 다른 두 키와 한 쌍의 저장소 설정만 허용한다', () => {
  assert.equal(builtIn(env), true);
  assert.equal(builtIn({ NMAIL_AUTH: 'oauth' }), false);
  assert.equal(configuration(env).origin, origin);
  assert.equal(configuration({ ...env, NMAIL_SETUP_CODE: undefined }).setup, '');
  const alt = {
    KV_REST_API_URL: undefined,
    KV_REST_API_TOKEN: undefined,
    UPSTASH_REDIS_REST_URL: env.KV_REST_API_URL,
    UPSTASH_REDIS_REST_TOKEN: env.KV_REST_API_TOKEN,
  };
  assert.equal(configuration({ ...env, ...alt }).origin, origin);
  for (const changes of [
    { VERCEL_ENV: 'preview' },
    { NODE_TLS_REJECT_UNAUTHORIZED: '0' },
    { NMAIL_HOST: 'fixture.vercel.app.example.test' },
    { NMAIL_HOST: 'https://' + host },
    { NMAIL_HOST: 'localhost' },
    { NMAIL_HOST: 'x.' + host },
    { NMAIL_VAULT_KEY: '0'.repeat(64) },
    { NMAIL_SETUP_CODE: env.NMAIL_VAULT_KEY },
    { NMAIL_SETUP_CODE: 'too-short' },
    { NMAIL_AUTH: 'bearer' },
    { NMAIL_AUTH: 'oauth' },
    { NMAIL_KEY_SHA256: 'legacy' },
    { NMAIL_LOGIN: 'fixture' },
    { NMAIL_OAUTH_CLIENT_ID: 'legacy' },
    { NMAIL_REVIEW_SECRET: 'legacy' },
    { KV_REST_API_URL: 'http://fixture.upstash.io' },
    { KV_REST_API_URL: 'https://fixture.upstash.io.invalid' },
    { KV_REST_API_URL: 'https://example.test@fixture.upstash.io' },
    { KV_REST_API_TOKEN: undefined, UPSTASH_REDIS_REST_TOKEN: randomId() },
    { KV_REST_API_URL: undefined, UPSTASH_REDIS_REST_URL: env.KV_REST_API_URL },
    { UPSTASH_REDIS_REST_URL: env.KV_REST_API_URL, UPSTASH_REDIS_REST_TOKEN: randomId() },
  ])
    assert.equal(configuration({ ...env, ...changes }), undefined, Object.keys(changes).join(','));
});

test('저장소 재연결 시 계정과 대기 요청을 복원하고 평문, 키 변경, 슬롯 교환, 손상을 거부한다', async () => {
  const { rows, key, commands, execute, open } = storage();
  const vault = open();
  const account = { login: 'fixture_owner', password: randomId() };
  await vault.change((state) => {
    state.owner.active = { account };
  });
  const job = fixtureJob();
  await vault.jobs((_, items) => items.push(job));
  const restart = open();
  assert.deepEqual((await restart.read()).owner.active.account, account);
  assert.deepEqual(await restart.jobs((_, items) => items), [job]);
  const wire = JSON.stringify(commands);
  for (const secret of [
    account.login,
    account.password,
    job.id,
    job.grant,
    job.action.text,
    job.action.to,
    key.toString('hex'),
  ])
    assert.equal(wire.includes(secret), false);
  const original = rows.get(stateKey);
  await vault.change(() => {});
  assert.notEqual(rows.get(stateKey), original);
  await assert.rejects(redisVault(origin, randomBytes(32), execute).read(), { code: 'storage' });
  const otherVault = redisVault('https://other.vercel.app', key, async () => [original, '']);
  await assert.rejects(otherVault.read(), { code: 'storage' });
  rows.set(slot(1), rows.get(slot(0)));
  await assert.rejects(
    vault.jobs(() => {}),
    { code: 'storage' },
  );
  const altered = Buffer.from(original, 'base64url');
  altered[17] ^= 1;
  rows.set(stateKey, altered.toString('base64url'));
  await assert.rejects(vault.read(), { code: 'storage' });
});

test('동시 저장은 변경을 보존하고 같은 요청의 동시 승인은 한 번만 소비한다', async () => {
  const { open } = storage();
  const a = open(),
    b = open();
  const count = (state) => (state.owner.count = (state.owner.count ?? 0) + 1);
  await Promise.all([a.change(count), b.change(count), a.change(count)]);
  assert.equal((await a.read()).owner.count, 3);
  const job = fixtureJob();
  await a.jobs((_, items) => items.push(job));
  const take = (_, items) => items.shift()?.id;
  const values = await Promise.all([a.jobs(take), b.jobs(take)]);
  assert.equal(values.filter((id) => id === job.id).length, 1);
  assert.equal(await a.jobs((_, items) => items.length), 0);
});

test('동시 변경 충돌의 재시도를 제한하고 잘못된 저장소 응답은 거절한다', async () => {
  let conflicts = 0;
  const vault = redisVault(origin, randomBytes(32), async (command) => {
    if (command[3] === prefix + 'budget') return ['', ''];
    conflicts++;
    return 0;
  });
  await assert.rejects(
    vault.change(() => {}),
    { code: 'conflict' },
  );
  assert.equal(conflicts, 5);
  for (const response of [null, {}, [], [null], ['a', 'b'], ['bad']]) {
    const fail = redisVault(origin, randomBytes(32), async () => response);
    await assert.rejects(fail.read(), { code: 'storage' });
  }
});

test('승인 대기 10건의 기한을 개별 고정하며 15분 후 만료된 자리만 재사용한다', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const { open, deadlines } = storage();
  const vault = open();
  const enqueue = (job) => vault.jobs((_, items) => items.push(job));
  const first = fixtureJob();
  await enqueue(first);
  t.mock.timers.tick(120000);
  for (let i = 1; i < 10; i++) await enqueue(fixtureJob());
  await assert.rejects(enqueue(fixtureJob()), { code: 'full' });
  assert.equal(deadlines.get(slot(0)), first.expires);
  assert.equal(deadlines.get(slot(1)), first.expires + 120000);
  t.mock.timers.tick(780000);
  const restarted = open();
  const current = await restarted.jobs((_, items) => items);
  assert.equal(current.length, 9);
  assert.ok(!current.some((item) => item.id === first.id));
  await enqueue(fixtureJob());
  assert.equal(deadlines.get(slot(0)), first.expires + 900000);
  assert.equal(deadlines.get(slot(1)), first.expires + 120000);
});

test('요청 예산은 인스턴스 간 공유되며 저장소 응답에 비밀값이 있어도 전달하지 않는다', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const { open } = storage();
  const a = open(),
    b = open();
  for (let i = 0; i < 180; i++) await (i % 2 ? a : b).read();
  await assert.rejects(a.read(), { code: 'rate_limit' });
  t.mock.timers.tick(60000);
  await b.read();
  const network = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ error: env.KV_REST_API_TOKEN }),
  );
  const { vault } = configuration(env);
  await assert.rejects(vault.read(), { code: 'storage', message: 'storage' });
  const [url, options] = network.mock.calls[0].arguments;
  assert.equal(url, env.KV_REST_API_URL);
  assert.equal(options.method, 'POST');
  assert.equal(options.redirect, 'error');
  assert.equal(options.cache, 'no-store');
  assert.equal(options.headers.authorization, 'Bearer ' + env.KV_REST_API_TOKEN);
  assert.equal(options.body.includes(env.KV_REST_API_TOKEN), false);
});

test('설치 중 중단해도 인증정보만 15분에 삭제되고 발송 한도는 유지된다', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const { open, rows, deadlines, commands } = storage();
  const account = { login: 'test_owner', password: randomId() };
  const now = Date.now(),
    end = now + 900000;
  await open().change(({ owner }) => {
    owner.pending = {
      account,
      end,
      token: randomId(),
      otp: { mac: randomId(), attempts: 0, end: now + 300000 },
    };
    owner.mails = [now];
  });
  assert.equal(commands.length, 2);
  assert.equal(deadlines.get(pendingKey), end);
  assert.equal(deadlines.has(stateKey), false);
  const first = rows.get(pendingKey);
  assert.ok(first && !JSON.stringify(commands).includes(account.password));
  assert.deepEqual((await open().read()).owner.pending.account, account);
  t.mock.timers.tick(180000);
  await open().change(({ owner }) => {
    owner.pending.otp.mac = randomId();
    owner.mails.push(Date.now());
  });
  assert.equal(deadlines.get(pendingKey), end);
  const updated = rows.get(pendingKey);
  assert.notEqual(updated, first);
  rows.set(pendingKey, first);
  await assert.rejects(open().read(), { code: 'storage' });
  rows.set(pendingKey, updated);
  t.mock.timers.tick(720000);
  const state = await open().read();
  assert.deepEqual(state.owner, { mails: [now, now + 180000] });
  assert.equal(rows.has(pendingKey), false);
  assert.equal(rows.has(stateKey), true);
});

test('패스키 등록은 임시 키를 삭제하고 복구 세션이 만료되어도 등록한 소유자를 유지한다', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const { open, rows } = storage();
  const account = { login: 'test_owner', password: randomId() };
  const pending = { account, token: randomId(), end: Date.now() + 900000 };
  await open().change(({ owner }) => {
    owner.pending = pending;
  });
  await open().change((state) => {
    state.owner = { active: { account: state.owner.pending.account } };
  });
  assert.equal(rows.has(pendingKey), false);
  await open().change(({ owner }) => {
    owner.pending = pending;
  });
  t.mock.timers.tick(900000);
  assert.deepEqual((await open().read()).owner, { active: { account } });
  assert.equal(rows.has(pendingKey), false);
  await assert.rejects(
    open().change(({ owner }) => {
      owner.pending = { ...pending, end: Date.now() + 900001 };
    }),
    { code: 'storage' },
  );
  assert.equal(rows.has(pendingKey), false);
});
