import {
  credentials,
  requireOwner,
  Fault,
  memoryVault,
  randomId,
} from '../../src/entities/mailbox/index.ts';
import { handleOwner } from '../../src/features/manage-access/index.ts';
import assert from 'node:assert/strict';
import { createHmac, createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { test } from 'node:test';
import { isoCBOR } from '@simplewebauthn/server/helpers';

const origin = 'https://fixture.vercel.app';
const host = new URL(origin).hostname;
const encode = (value) => Buffer.from(value).toString('base64url');
const hash = (value) => createHash('sha256').update(value).digest();

// 테스트마다 새 인증기를 만들고 등록과 서명 모두 실제 WebAuthn 검증기를 거친다.
function authenticator() {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const { x, y } = publicKey.export({ format: 'jwk' });
  const key = isoCBOR.encode(
    new Map([
      [1, 2],
      [3, -7],
      [-1, 1],
      [-2, Buffer.from(x, 'base64url')],
      [-3, Buffer.from(y, 'base64url')],
    ]),
  );
  const id = randomBytes(32);
  const base = {
    id: encode(id),
    rawId: encode(id),
    type: 'public-key',
    clientExtensionResults: {},
  };
  const clientData = (type, challenge, overrides) =>
    JSON.stringify({
      type,
      challenge,
      origin,
      crossOrigin: false,
      ...overrides,
    });
  return {
    register(options, other = {}) {
      const data = clientData('webauthn.create', options.challenge, other.client);
      const authData = Buffer.concat([
        hash(other.host ?? host),
        Buffer.from([other.flags ?? 0x45]),
        Buffer.alloc(4),
        Buffer.alloc(16),
        Buffer.from([0, id.length]),
        id,
        key,
      ]);
      const attestation = isoCBOR.encode(
        new Map([
          ['fmt', 'none'],
          ['attStmt', new Map()],
          ['authData', authData],
        ]),
      );
      return {
        ...base,
        response: { clientDataJSON: encode(data), attestationObject: encode(attestation) },
      };
    },
    login(options, other = {}) {
      const data = clientData('webauthn.get', options.challenge, other.client);
      const counter = Buffer.alloc(4);
      counter.writeUInt32BE(other.counter ?? 1);
      const authData = Buffer.concat([
        hash(other.host ?? host),
        Buffer.from([other.flags ?? 0x05]),
        counter,
      ]);
      return {
        ...base,
        response: {
          clientDataJSON: encode(data),
          authenticatorData: encode(authData),
          signature: encode(sign('sha256', Buffer.concat([authData, hash(data)]), privateKey)),
          ...(other.userHandle ? { userHandle: other.userHandle } : {}),
        },
      };
    },
  };
}
const fault = (code) => (error) => error instanceof Fault && error.code === code;
const minute = 60_000;
function fixture() {
  const secret = randomBytes(32);
  const ctx = {
    origin,
    vault: memoryVault(),
    setup: randomId(),
    sign: (v) => createHmac('sha256', secret).update(v).digest('base64url'),
  };
  const mailbox = [];
  const inspections = [];
  const account = { login: 'test_owner', password: randomId() };
  const form = {
    email: account.login + '@naver.com',
    password: account.password,
    setup: ctx.setup,
  };
  const send = async (user, mail, html) => {
    assert.deepEqual(user, account);
    mailbox.push({ ...mail, html });
  };
  const inspect = async (user, op) => {
    assert.deepEqual(user, account);
    inspections.push(op);
  };
  const call = (action, data = {}, cookie = '') =>
    handleOwner(ctx, action, data, cookie, send, inspect);
  const code = () => mailbox.at(-1).text.match(/\d{6}/)[0];
  const setup = async () => {
    const first = await call('setup', form);
    const verified = await call('verify', { code: code() }, first.cookie);
    const options = await call('enrollOptions', {}, verified.cookie);
    return { options: options.body, cookie: verified.cookie };
  };
  const enroll = async () => {
    const key = authenticator();
    const { options, cookie } = await setup();
    const result = await call('enroll', { response: key.register(options) }, cookie);
    return {
      key,
      userHandle: options.user.id,
      session: result.cookie,
      recovery: result.body.recovery,
    };
  };
  return { ctx, mailbox, inspections, form, account, call, code, setup, enroll };
}

test('서버에 등록한 코드만 유효하며 설치 코드 삭제 안내는 인증한 소유자에게만 표시한다', async () => {
  const { ctx, call, enroll, form, mailbox, inspections } = fixture();
  const visitor = fixture();
  await assert.rejects(
    call('setup', { ...form, setup: visitor.ctx.setup }),
    fault('invalid_setup'),
  );
  assert.deepEqual(inspections, []);
  assert.deepEqual(mailbox, []);
  assert.deepEqual(await call('status'), { body: { stage: 'setup' } });
  const { session } = await enroll();
  for (const enabled of [true, false]) {
    if (!enabled) ctx.setup = '';
    for (const cookie of ['', randomId()]) {
      assert.deepEqual(await call('status', {}, cookie), { body: { stage: 'login' } });
    }
    const { body } = await call('status', {}, session);
    assert.equal(body.setupEnabled, enabled);
    assert.equal(body.stage, 'ready');
    assert.equal(JSON.stringify(body).includes(form.setup), false);
  }
  await assert.rejects(call('setup', form), fault('invalid_setup'));
});

test('소유자만 본인 네이버 주소로 인증 메일 한 통을 보낼 수 있다', async () => {
  const { ctx, call, mailbox, inspections, form, code } = fixture();
  assert.deepEqual(await call('status'), { body: { stage: 'setup' } });
  await assert.rejects(call('setup', { ...form, setup: randomId() }), fault('invalid_setup'));
  for (const email of [
    'unknown@example.test',
    'alias@naver.com.evil',
    'bad\nname@naver.com',
    'bad,name@naver.com',
  ]) {
    await assert.rejects(call('setup', { ...form, email }), fault('invalid_account'));
  }
  assert.equal(inspections.length, 0);
  assert.equal(mailbox.length, 0);
  const first = await call('setup', { ...form, to: 'ignored@example.test' });
  assert.deepEqual(inspections, ['list_folders']);
  assert.equal(mailbox.length, 1);
  assert.equal(mailbox[0].to, form.email);
  assert.match(mailbox[0].subject, /인증/);
  assert.doesNotMatch(mailbox[0].subject, /\d/);
  assert.match(code(), /^\d{6}$/);
  // 화면에도 같은 번호를 한 번만 보여 준다. 메일 목록의 미리보기 문장에는 번호가 없다.
  assert.equal(mailbox[0].html.split(code()).length, 2);
  assert.doesNotMatch(mailbox[0].html.match(/display:none[^>]*>([^<]+)</)[1], /\d{6}/);
  assert.deepEqual(first.body, { stage: 'verify' });
  const state = await ctx.vault.read();
  assert.equal(credentials(state), null);
  assert.equal(JSON.stringify(state).includes(form.setup), false);
  assert.equal(JSON.stringify(state).includes(first.cookie), false);
  assert.throws(() => requireOwner(state, first.cookie), fault('unauthorized'));
  await assert.rejects(call('verify', { code: code() }, randomId()), fault('expired'));
  await assert.rejects(call('enrollOptions', {}, first.cookie), fault('unauthorized'));
  await assert.rejects(call('resend', {}, first.cookie), fault('cooldown'));
  await assert.rejects(call('setup', form), fault('cooldown'));
  const confirmed = await call('verify', { code: code() }, first.cookie);
  assert.notEqual(confirmed.cookie, first.cookie);
  assert.deepEqual(confirmed.body, { stage: 'enroll' });
  await assert.rejects(call('verify', { code: code() }, first.cookie), fault('expired'));
  await assert.rejects(call('resend', {}, confirmed.cookie), fault('expired'));
  assert.equal(credentials(await ctx.vault.read()), null);
});

test('메일 검사와 전송 오류를 숨기고 실패한 계정은 폐기한다', async () => {
  for (const failInspect of [true, false]) {
    const { ctx, form } = fixture();
    let sent = false;
    const fail = () => {
      throw Error(form.password);
    };
    const send = () => {
      sent = true;
      fail();
    };
    await assert.rejects(
      handleOwner(ctx, 'setup', form, '', send, failInspect ? fail : async () => {}),
      fault(failInspect ? 'imap_failed' : 'mail_failed'),
    );
    assert.equal(sent, !failInspect);
    assert.equal(JSON.stringify(await ctx.vault.read()).includes(form.password), false);
  }
});

test('인증번호는 5회 실패 또는 5분 경과 시 폐기하며 메일은 15분간 최대 5통이다', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const { call, form, code, mailbox } = fixture();
  const { cookie } = await call('setup', form);
  const wrong = code() === '000000' ? '000001' : '000000';
  for (let i = 1; i <= 5; i++)
    await assert.rejects(
      call('verify', { code: wrong }, cookie),
      fault(i === 5 ? 'expired' : 'invalid_code'),
    );
  await assert.rejects(call('verify', { code: code() }, cookie), fault('expired'));
  t.mock.timers.tick(minute);
  await call('resend', {}, cookie);
  t.mock.timers.tick(5 * minute);
  await assert.rejects(call('verify', { code: code() }, cookie), fault('expired'));
  for (let i = 0; i < 3; i++) {
    await call('resend', {}, cookie);
    t.mock.timers.tick(minute);
  }
  await assert.rejects(call('resend', {}, cookie), fault('cooldown'));
  assert.equal(mailbox.length, 5);
  t.mock.timers.tick(6 * minute);
  await assert.rejects(call('resend', {}, cookie), fault('expired'));
  assert.deepEqual(await call('status', {}, cookie), { body: { stage: 'setup' } });
});

test('등록 중 출처, RP ID, 사용자 확인, 브라우저 세션, 챌린지를 검증한다', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const { call, setup, ctx } = fixture();
  const { options, cookie } = await setup();
  const key = authenticator();
  assert.equal(options.rp.id, host);
  assert.equal(options.authenticatorSelection.userVerification, 'required');
  assert.equal(options.authenticatorSelection.residentKey, 'required');
  for (const other of [
    { client: { origin: 'https://wrong.vercel.app' } },
    { host: 'wrong.vercel.app' },
    { client: { challenge: randomId() } },
    { flags: 0x41 },
    { client: { crossOrigin: true } },
  ]) {
    await assert.rejects(
      call('enroll', { response: key.register(options, other) }, cookie),
      fault('passkey_failed'),
    );
  }
  const response = key.register(options);
  await assert.rejects(call('enroll', { response }, randomId()), fault('expired'));
  t.mock.timers.tick(2 * minute);
  await assert.rejects(call('enroll', { response }, cookie), fault('expired'));
  assert.equal(credentials(await ctx.vault.read()), null);
});

test('등록과 로그인은 1회용이며 복제된 카운터와 잘못된 서명, 계정, 출처, 세션을 거절한다', async () => {
  const { ctx, call, enroll, form, account } = fixture();
  const { key, userHandle, session, recovery } = await enroll();
  const state = await ctx.vault.read();
  assert.deepEqual(credentials(state), account);
  assert.equal(JSON.stringify(state).includes(recovery), false);
  assert.equal(JSON.stringify(state).includes(session), false);
  requireOwner(state, session);
  await assert.rejects(call('setup', form), fault('already_setup'));
  assert.deepEqual(await call('status', {}, session), {
    body: {
      stage: 'ready',
      email: form.email,
      sessionExpires: state.owner.session.end,
      setupEnabled: true,
    },
  });
  assert.deepEqual(await call('status'), { body: { stage: 'login' } });
  const logout = await call('logout', {}, session);
  assert.equal(logout.cookie, '');
  const signedOut = await ctx.vault.read();
  assert.throws(() => requireOwner(signedOut, session), fault('unauthorized'));
  const { body: options, cookie } = await call('loginOptions');
  assert.equal(options.rpId, host);
  assert.equal(options.userVerification, 'required');
  assert.equal(JSON.stringify(options).includes(userHandle), false);
  for (const other of [
    { client: { origin: 'https://wrong.vercel.app' } },
    { host: 'wrong.vercel.app' },
    { client: { challenge: randomId() } },
    { flags: 0x01 },
    { client: { crossOrigin: true } },
    { userHandle: randomId() },
  ]) {
    await assert.rejects(
      call('login', { response: key.login(options, { userHandle, ...other }) }, cookie),
      fault('passkey_failed'),
    );
  }
  const response = key.login(options, { userHandle });
  const invalid = structuredClone(response);
  invalid.response.signature = encode(randomBytes(64));
  await assert.rejects(call('login', { response: invalid }, cookie), fault('passkey_failed'));
  await assert.rejects(call('login', { response }, randomId()), fault('expired'));
  const result = await Promise.allSettled([
    call('login', { response }, cookie),
    call('login', { response }, cookie),
  ]);
  assert.equal(result.filter((r) => r.status === 'fulfilled').length, 1);
  const loggedIn = result.find((r) => r.status === 'fulfilled').value;
  requireOwner(await ctx.vault.read(), loggedIn.cookie);
  await assert.rejects(call('login', { response }, cookie), fault('expired'));
  const next = await call('loginOptions');
  await assert.rejects(
    call('login', { response: key.login(next.body, { userHandle }) }, next.cookie),
    fault('passkey_failed'),
  );
});

test('패스키 복구 후에는 이전 세션과 OAuth 연결, 패스키, 복구 코드가 모두 무효다', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const { call, ctx, enroll } = fixture();
  const { session, recovery, key, userHandle } = await enroll();
  await ctx.vault.change((state) => {
    state.grants = { fixture: true };
  });
  await assert.rejects(call('recover', { code: randomId() }), fault('invalid_recovery'));
  const pending = await call('recover', { code: recovery });
  assert.deepEqual(pending.body, { stage: 'enroll' });
  const opts = await call('enrollOptions', {}, pending.cookie);
  const body = { response: authenticator().register(opts.body) };
  const result = await call('enroll', body, pending.cookie);
  assert.notEqual(result.body.recovery, recovery);
  await assert.rejects(call('enroll', body, pending.cookie), fault('expired'));
  await assert.rejects(call('recover', { code: recovery }), fault('invalid_recovery'));
  const state = await ctx.vault.read();
  assert.deepEqual(state.grants, {});
  assert.throws(() => requireOwner(state, session), fault('unauthorized'));
  requireOwner(state, result.cookie);
  const next = await call('loginOptions');
  await assert.rejects(
    call('login', { response: key.login(next.body, { userHandle }) }, next.cookie),
    fault('passkey_failed'),
  );
  t.mock.timers.tick(15 * minute);
  assert.throws(() => requireOwner(state, result.cookie), fault('unauthorized'));
  assert.deepEqual(await call('status', {}, result.cookie), { body: { stage: 'login' } });
});

test('설치 코드가 제거되면 새 소유자 등록을 거절하고 하루 전체 메일 요청 수를 제한한다', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const { ctx, call, form, mailbox } = fixture();
  ctx.setup = '';
  await assert.rejects(call('setup', { ...form, setup: '' }), fault('invalid_setup'));
  await assert.rejects(call('setup', form), fault('invalid_setup'));
  ctx.setup = form.setup;
  for (let i = 0; i < 10; i++) {
    await call('setup', form);
    t.mock.timers.tick(15 * minute);
  }
  await assert.rejects(call('setup', form), fault('cooldown'));
  assert.equal(mailbox.length, 10);
  t.mock.timers.tick((1440 - 150) * minute);
  await call('setup', form);
  assert.equal(mailbox.length, 11);
});

test('설치 코드를 교체하거나 제거하면 진행하던 등록도 닫고 이미 등록한 소유자는 유지한다', async () => {
  const { ctx, call, setup } = fixture();
  const { cookie, options } = await setup();
  const original = ctx.setup;
  const response = authenticator().register(options);
  for (const next of [randomId(), '']) {
    ctx.setup = next;
    assert.deepEqual(await call('status', {}, cookie), { body: { stage: 'setup' } });
    await assert.rejects(call('enroll', { response }, cookie), fault('expired'));
  }
  ctx.setup = original;
  const owner = await call('enroll', { response }, cookie);
  ctx.setup = '';
  requireOwner(await ctx.vault.read(), owner.cookie);
  assert.deepEqual((await call('recover', { code: owner.body.recovery })).body, {
    stage: 'enroll',
  });
});

test('이메일 확인 뒤 패스키 등록과 교체가 확정된 경우에만 설치·복구 알림을 본인에게 보낸다', async () => {
  const { call, mailbox, form, setup, ctx } = fixture();
  const { options, cookie } = await setup();
  const otp = mailbox[0].text.match(/\d{6}/)[0];
  assert.equal(mailbox.length, 1);
  const data = { response: authenticator().register(options), to: 'other@example.org' };
  const first = await call('enroll', data, cookie);
  assert.equal(first.body.notice, 'sent');
  await assert.rejects(call('enroll', data, cookie));
  assert.equal(mailbox.length, 2);
  assert.match(mailbox[1].subject, /설치/);
  const restore = await call('recover', { code: first.body.recovery });
  const opts = await call('enrollOptions', {}, restore.cookie);
  const second = await call(
    'enroll',
    { response: authenticator().register(opts.body) },
    restore.cookie,
  );
  assert.equal(second.body.notice, 'sent');
  assert.equal(mailbox.length, 3);
  assert.match(mailbox[2].subject, /복구/);
  for (const letter of mailbox.slice(1)) {
    assert.equal(letter.to, form.email);
    assert.match(letter.text, /KST/);
    for (const secret of [
      form.password,
      form.setup,
      otp,
      first.body.recovery,
      second.body.recovery,
      cookie,
      'other@example.org',
    ])
      assert.ok(!JSON.stringify(letter).includes(secret));
  }
  const events = (await ctx.vault.read()).security.events;
  assert.deepEqual(
    events.map((e) => e.kind),
    ['installed', 'recovered'],
  );
});
test('설치 알림의 SMTP 오류가 등록을 취소하거나 복구 코드 표시를 막지 않는다', async () => {
  const { setup, ctx, call } = fixture();
  const { options, cookie } = await setup();
  const result = await handleOwner(
    ctx,
    'enroll',
    { response: authenticator().register(options) },
    cookie,
    async () => {
      throw Error('sensitive details');
    },
  );
  assert.equal(result.body.notice, 'failed');
  assert.ok(result.body.recovery);
  assert.equal((await call('status', {}, result.cookie)).body.stage, 'ready');
  assert.equal((await ctx.vault.read()).security.events[0].delivery, 'failed');
  assert.doesNotMatch(JSON.stringify(result), /sensitive/);
});
