import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomId, hasGrant } from '../../src/entities/mailbox/index.ts';
import { metadata, manage, access } from '../../src/features/manage-access/index.ts';
import {
  origin,
  google,
  claude,
  chatgpt,
  dynamic,
  fixture,
  scope,
  register,
  fake,
  request,
} from './oauth-fixture.mjs';

test('등록된 공급자만 허용하고 DCR의 이름, 외부 링크와 미등록 주소를 신뢰하지 않는다', async () => {
  const as = metadata(origin);
  assert.equal(as.issuer, origin);
  assert.equal(as.authorization_response_iss_parameter_supported, true);
  assert.deepEqual(as.code_challenge_methods_supported, ['S256']);
  for (const [label, redirect_uris] of [
    ['Gemini', google],
    ['Claude', [claude]],
    ['ChatGPT', [chatgpt]],
    ['ChatGPT', [dynamic]],
  ]) {
    const { ctx, authorize, consent, client_id } = await fixture({ redirect_uris });
    for (const redirect_uri of redirect_uris) {
      const { act } = await consent({ redirect_uri, scope });
      assert.deepEqual(await act('consent'), {
        client: label,
        redirect: redirect_uri,
        scopes: scope.split(' '),
      });
      const target = new URL((await act('deny')).redirect);
      assert.equal(target.searchParams.get('error'), 'access_denied');
      assert.equal(target.searchParams.get('iss'), origin);
      assert.equal(target.searchParams.has('code'), false);
      await assert.rejects(act('allow'), { code: 'consent_expired' });
    }
    for (const redirect_uri of [dynamic + 'x', google[0] + 'x', claude + '?next=1']) {
      const rejected = await authorize({ redirect_uri });
      assert.equal(rejected.status, 400);
      assert.equal(rejected.headers.get('location'), null);
    }
    assert.equal((await authorize({ client_id: client_id + 'x' })).status, 400);
    assert.deepEqual((await ctx.vault.read()).grants.active, []);
  }
  const { ctx } = await fixture();
  for (const uris of [
    [],
    [claude, chatgpt],
    [claude + '#'],
    [claude + '@not.example'],
    ['https://chatgpt.com:443/connector_platform_oauth_redirect'],
    ['https://chatgpt.com/connector/oauth/id%2Fextra'],
    ['https://oauth-redirect.googleusercontent.com/r/another-project'],
    ['http://localhost/'],
    ['https://not.example/'],
  ])
    assert.equal((await register(ctx, { redirect_uris: uris })).status, 400);
  assert.equal((await register(ctx, { grant_types: ['client_credentials'] })).status, 400);
  assert.equal((await register(ctx, { scope: 'mail:any' })).status, 400);
});

test('소유자 세션, 브라우저, 요청 범위를 모두 검증하고 동의 1회만 처리한다', async () => {
  const { ctx, authorize, consent, exchange, client_id } = await fixture({ scope: 'mail:read' });
  for (const invalid of [
    { resource: '' },
    { resource: origin },
    { response_type: 'token' },
    { code_challenge: 'short' },
    { code_challenge_method: 'plain' },
    { scope },
    { state: '' },
  ]) {
    assert.equal((await authorize(invalid)).status, 400);
  }
  const { act, id } = await consent();
  await assert.rejects(manage(ctx, 'allow', { id }, 'unknown'), { code: 'unauthorized' });
  await assert.rejects(act('allow', {}, randomId()), { code: 'consent_expired' });
  await assert.rejects(act('allow', { prepare: true }), { code: 'invalid_scope' });
  const callback = await act('allow');
  await assert.rejects(act('allow'), { code: 'consent_expired' });
  const code = new URL(callback.redirect).searchParams.get('code');
  const wrongId = (await (await register(ctx)).json()).client_id;
  assert.notEqual(client_id, wrongId);
  for (const args of [
    { client_id: wrongId },
    { redirect_uri: chatgpt },
    { code_verifier: randomId() },
    { resource: origin },
    { scope },
    { grant_type: 'password' },
  ]) {
    assert.equal((await exchange(code, args)).status, 400);
  }
  const issued = await exchange(code);
  assert.equal(issued.status, 200);
  assert.match(issued.headers.get('cache-control'), /no-store/);
  const token = await issued.json();
  assert.equal(token.scope, 'mail:read');
  assert.equal(token.expires_in, 900);
  assert.equal(hasGrant(await ctx.vault.read(), id), false);
  assert.equal((await exchange(code)).status, 400);
  assert.equal(await access(ctx, 'Bearer ' + token.access_token), undefined);
});

test('인증 방식과 시크릿을 고정하고 받은 토큰으로 해당 연결만 폐기한다', async () => {
  for (const mode of ['client_secret_post', 'client_secret_basic']) {
    const { ctx, post, exchange, allow, client_id, client_secret } = await fixture({
      token_endpoint_auth_method: mode,
    });
    const { code } = await allow();
    const basic = {
      authorization: 'Basic ' + Buffer.from(client_id + ':' + client_secret).toString('base64'),
    };
    const secret = { client_secret };
    const useBasic = mode === 'client_secret_basic';
    const fields = useBasic ? {} : secret;
    const headers = useBasic ? basic : {};
    assert.equal((await exchange(code)).status, 401);
    assert.equal((await exchange(code, { client_secret: randomId() })).status, 401);
    assert.equal((await exchange(code, secret, basic)).status, 401);
    assert.equal((await exchange(code, useBasic ? secret : {}, useBasic ? {} : basic)).status, 401);
    const response = await exchange(code, fields, headers);
    assert.equal(response.status, 200);
    const token = await response.json();
    assert.ok(await access(ctx, 'Bearer ' + token.access_token));
    assert.equal(
      (await post({ client_id, ...fields, token: token.refresh_token }, 'revoke', headers)).status,
      200,
    );
    assert.equal(await access(ctx, 'Bearer ' + token.access_token), undefined);
  }
});

test('갱신마다 갱신 토큰을 교체하며 재사용과 소유자 연결 해제는 즉시 반영한다', async (t) => {
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const { ctx, allow, exchange, refresh, session } = await fixture();
  const { code, id } = await allow(true);
  const first = await (await exchange(code)).json();
  const authorization = await access(ctx, 'Bearer ' + first.access_token);
  assert.deepEqual(authorization, { id, scopes: scope.split(' '), credentials: fake });
  assert.equal(hasGrant(await ctx.vault.read(), id), true);
  assert.equal(await access(ctx, 'Bearer ' + first.refresh_token), undefined);
  assert.equal((await refresh(first.access_token)).status, 400);
  assert.equal((await refresh(first.refresh_token, { resource: origin })).status, 400);
  const second = await (await refresh(first.refresh_token)).json();
  assert.notEqual(first.refresh_token, second.refresh_token);
  for (const { access_token } of [first, second])
    assert.deepEqual(await access(ctx, 'Bearer ' + access_token), authorization);
  const other = await allow();
  const third = await (await exchange(other.code)).json();
  now += 30000;
  assert.equal((await refresh(first.refresh_token)).status, 400);
  assert.equal((await refresh(second.refresh_token)).status, 400);
  for (const { access_token } of [first, second])
    assert.equal(await access(ctx, 'Bearer ' + access_token), undefined);
  assert.equal(hasGrant(await ctx.vault.read(), id), false);
  const { connections, notices } = await manage(ctx, 'connections', {}, session);
  assert.deepEqual(connections, [{ id: other.id, client: 'Claude', scopes: ['mail:read'] }]);
  assert.equal(notices.length, 1);
  assert.equal((await refresh(third.refresh_token, { scope })).status, 400);
  assert.ok(await access(ctx, 'Bearer ' + third.access_token));
  await manage(ctx, 'disconnect', { id: other.id }, session);
  assert.equal(await access(ctx, 'Bearer ' + third.access_token), undefined);
  assert.equal((await refresh(third.refresh_token)).status, 400);
});

test('5분 동의, 60초 인가 코드, 15분 액세스, 30일 갱신 만료를 연장하지 않는다', async (t) => {
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const { ctx, allow, consent, exchange, refresh } = await fixture();
  const { act } = await consent();
  now += 300000;
  await assert.rejects(act('allow'), { code: 'consent_expired' });
  await assert.rejects(allow(), { code: 'unauthorized' });
  await ctx.vault.change((s) => {
    s.owner.session.end = now + 900000;
  });
  const expired = await allow();
  now += 60000;
  assert.equal((await exchange(expired.code)).status, 400);
  const { code } = await allow();
  const item = await (await exchange(code)).json();
  now += 900000;
  assert.equal(await access(ctx, 'Bearer ' + item.access_token), undefined);
  const next = await (await refresh(item.refresh_token)).json();
  assert.ok(await access(ctx, 'Bearer ' + next.access_token));
  now += 30 * 86400000 - 900000;
  assert.equal((await refresh(next.refresh_token)).status, 400);
  const stateless = await fixture({ grant_types: ['authorization_code'] });
  const result = await (await stateless.exchange((await stateless.allow()).code)).json();
  assert.equal(result.refresh_token, undefined);
  assert.ok(result.access_token);
});

test('미등록 호스트, 잘못된 요청 형식, 변조한 토큰은 저장소 접근 없이 거절한다', async () => {
  const { ctx, allow, exchange, refresh } = await fixture();
  const { code } = await allow();
  const { access_token, refresh_token } = await (await exchange(code)).json();
  ctx.vault = {};
  assert.equal((await register(ctx)).status, 201);
  for (const token of [
    '',
    access_token.slice(1),
    access_token + 'x',
    'a.' + randomId() + '.' + randomId() + '.' + randomId(),
  ]) {
    assert.equal(await access(ctx, 'Bearer ' + token), undefined);
  }
  assert.equal(
    await access({ ...ctx, origin: 'https://other.vercel.app' }, 'Bearer ' + access_token),
    undefined,
  );
  assert.equal(
    (await exchange('c.' + randomId() + '.' + randomId() + '.' + randomId())).status,
    400,
  );
  assert.equal((await refresh(refresh_token.slice(0, -2) + '??')).status, 400);
  assert.equal((await request(ctx, 'token')).status, 405);
  assert.equal((await request(ctx, 'authorize?code=a&code=b')).status, 400);
  assert.equal((await request(ctx, 'register', { method: 'POST', body: '{}' })).status, 415);
  assert.equal((await register(ctx, { client_name: 'a'.repeat(8192) })).status, 413);
  assert.equal(
    (await request(ctx, 'register', { method: 'POST', headers: { host: 'other.example' } })).status,
    400,
  );
});
