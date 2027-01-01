import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { auth, Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { ImapFlow } from 'imapflow';
import { webHandler } from '../src/web.ts';
import { cloudHandler, resourceHandler } from '../src/vercel.ts';
import { access, manage, metadata, oauthRequest, hasGrant } from '../src/grants.ts';
import { randomId, digest, memoryVault } from '../src/vault.ts';

const origin = 'https://fixture.vercel.app';
const resource = origin + '/api/agent-mcp';
const claude = 'https://claude.ai/api/mcp/auth_callback';
const chatgpt = 'https://chatgpt.com/connector_platform_oauth_redirect';
const dynamic = 'https://chatgpt.com/connector/oauth/id-0001';
const google = ['', '-test', '-sandbox'].flatMap((host) =>
  ['r', 'a'].map(
    (path) =>
      'https://oauth-redirect' +
      host +
      '.googleusercontent.com/' +
      path +
      '/user_bound_custom-mcp-fixture',
  ),
);
const fake = { login: 'fixture', password: 'fake-secret' };
const scope = 'mail:read mail:prepare';
const request = (ctx, path, init, notify) =>
  oauthRequest(new Request(origin + '/api/' + path, init), ctx, notify);
const register = (ctx, options = {}) =>
  request(ctx, 'register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      client_name: 'untrusted',
      redirect_uris: [claude],
      grant_types: ['authorization_code', 'refresh_token'],
      token_endpoint_auth_method: 'none',
      ...options,
    }),
  });
async function fixture(options = {}, notify) {
  const secret = randomId(),
    session = randomId(),
    vault = memoryVault();
  const ctx = {
    origin,
    vault,
    sign: (input) => createHmac('sha256', secret).update(input).digest('base64url'),
  };
  await vault.change((s) => {
    s.owner = {
      active: { account: fake },
      session: { token: digest(session), end: Date.now() + 900000 },
    };
  });
  const response = await register(ctx, options);
  assert.equal(response.status, 201);
  const client = await response.json();
  const { client_id, client_secret, redirect_uris } = client;
  const code_verifier = randomId(),
    redirect_uri = redirect_uris[0];
  const state = randomId().repeat(32);
  const params = {
    response_type: 'code',
    client_id,
    resource,
    redirect_uri,
    state,
    code_challenge_method: 'S256',
    code_challenge: digest(code_verifier),
  };
  async function authorize(overrides = {}) {
    return request(ctx, 'authorize?' + new URLSearchParams({ ...params, ...overrides }));
  }
  async function consent(overrides = {}) {
    const response = await authorize(overrides);
    assert.equal(response.status, 302);
    const id = new URL(response.headers.get('location')).searchParams.get('consent');
    const cookie = response.headers.get('set-cookie');
    assert.match(
      cookie,
      /^__Host-nmail-flow=[A-Za-z0-9_-]{43}; HttpOnly; Secure; Path=\/; SameSite=Lax; Max-Age=300$/,
    );
    const flow = cookie.split(';')[0].split('=')[1];
    const act = (action, data = {}, browser = flow) =>
      manage(ctx, action, { id, ...data }, session, browser);
    return { act, id };
  }
  async function allow(prepare = false) {
    const { act, id } = await consent();
    const callback = new URL((await act('allow', { prepare })).redirect);
    assert.equal(callback.origin + callback.pathname, redirect_uri);
    assert.equal(callback.searchParams.get('iss'), origin);
    assert.equal(callback.searchParams.get('state'), state);
    const code = callback.searchParams.get('code');
    return { id, code };
  }
  async function post(fields, endpoint = 'token', headers = {}) {
    return request(
      ctx,
      endpoint,
      { method: 'POST', body: new URLSearchParams(fields), headers },
      notify,
    );
  }
  const exchange = (code, changes = {}, headers = {}) =>
    post(
      {
        client_id,
        grant_type: 'authorization_code',
        resource,
        code_verifier,
        redirect_uri,
        code,
        ...changes,
      },
      'token',
      headers,
    );
  const refresh = (refresh_token, changes = {}) =>
    post({ client_id, grant_type: 'refresh_token', resource, refresh_token, ...changes });
  return {
    ctx,
    allow,
    exchange,
    authorize,
    consent,
    post,
    client_id,
    client_secret,
    session,
    refresh,
  };
}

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

test('갱신마다 기존 토큰을 교체하며 재사용과 소유자 연결 해제는 즉시 반영한다', async () => {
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
  assert.equal(await access(ctx, 'Bearer ' + first.access_token), undefined);
  assert.ok(await access(ctx, 'Bearer ' + second.access_token));
  const other = await allow();
  const third = await (await exchange(other.code)).json();
  assert.equal((await refresh(first.refresh_token)).status, 400);
  assert.equal((await refresh(second.refresh_token)).status, 400);
  assert.equal(await access(ctx, 'Bearer ' + second.access_token), undefined);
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

test('실제 MCP SDK의 자동 등록, PKCE, 토큰 교환과 갱신 후 권한별 도구 목록까지 외부 통신 없이 확인한다', async () => {
  const env = {
    NMAIL_AUTH: 'builtin',
    VERCEL_ENV: 'production',
    VERCEL_PROJECT_PRODUCTION_URL: new URL(origin).host,
    NMAIL_VAULT_KEY: Buffer.from(randomId(), 'base64url').toString('hex'),
    UPSTASH_REDIS_REST_URL: 'https://fixture.upstash.io',
    UPSTASH_REDIS_REST_TOKEN: randomId(),
  };
  const { ctx, session } = await fixture();
  const notices = [];
  const web = webHandler(env, ctx, undefined, async (_, letter) => {
      notices.push(letter);
      throw Error('smtp unavailable');
    }),
    mcp = cloudHandler(env, ctx),
    discovery = resourceHandler(env);
  async function fetchFn(input, init) {
    const req = new Request(input, init);
    assert.equal(new URL(req.url).origin, origin);
    if (req.url === resource) return mcp(req);
    if (req.url.includes('/.well-known/oauth-protected-resource')) return discovery(req);
    return web(req);
  }
  for (const [redirect_uris, method, prepare] of [
    [[claude], 'none', true],
    [[chatgpt], 'client_secret_post', false],
    [google, 'client_secret_basic', true],
    [[dynamic], undefined, false],
  ]) {
    const stored = {};
    const state = method ? randomId() : null;
    const provider = {
      redirectUrl: redirect_uris[0],
      clientMetadata: { redirect_uris, token_endpoint_auth_method: method },
      ...(state ? { state: () => state } : {}),
      clientInformation: () => stored.client,
      saveClientInformation: (value) => {
        stored.client = value;
      },
      codeVerifier: () => stored.verifier,
      saveCodeVerifier: (value) => {
        stored.verifier = value;
      },
      discoveryState: () => stored.discovery,
      saveDiscoveryState: (value) => {
        stored.discovery = value;
      },
      tokens: () => stored.tokens,
      saveTokens: (value) => {
        stored.tokens = value;
      },
      redirectToAuthorization: (value) => {
        stored.url = value;
      },
    };
    const options = { serverUrl: resource, fetchFn };
    assert.equal(await auth(provider, options), 'REDIRECT');
    assert.equal(stored.url.searchParams.get('scope'), scope);
    assert.equal(stored.url.searchParams.get('resource'), resource);
    const consent = await fetchFn(stored.url);
    assert.equal(consent.status, 302);
    const id = new URL(consent.headers.get('location')).searchParams.get('consent');
    const flow = consent.headers.get('set-cookie').split(';')[0];
    const allow = await fetchFn(origin + '/api/owner', {
      method: 'POST',
      headers: {
        origin,
        'content-type': 'application/json',
        cookie: flow + '; __Host-nmail-owner=' + session,
      },
      body: JSON.stringify({ action: 'allow', id, prepare }),
    });
    assert.equal(allow.status, 200);
    assert.equal(notices.length, 1);
    const letter = notices.pop();
    assert.equal(letter.to, fake.login + '@naver.com');
    assert.ok(!JSON.stringify(letter).includes(fake.password));
    assert.ok(!JSON.stringify(letter).includes(id));
    const params = new URL((await allow.json()).redirect).searchParams;
    assert.equal(params.get('state'), state);
    assert.equal(
      await auth(provider, {
        ...options,
        authorizationCode: params.get('code'),
        iss: params.get('iss'),
      }),
      'AUTHORIZED',
    );
    const first = stored.tokens.access_token;
    const priorRefresh = stored.tokens.refresh_token;
    assert.equal(await auth(provider, options), 'AUTHORIZED');
    assert.notEqual(stored.tokens.access_token, first);
    const client = new Client({ name: 'mcp-oauth-check', version: '1' });
    try {
      await client.connect(
        new StreamableHTTPClientTransport(new URL(resource), {
          fetch: fetchFn,
          authProvider: provider,
        }),
      );
      const { tools } = await client.listTools();
      const folders = tools.find((tool) => tool.name === 'list_folders');
      assert.ok(folders);
      for (const name of ['make_calendar_file', 'make_map_link']) {
        const helper = tools.find((tool) => tool.name === name);
        assert.ok(helper);
        assert.equal(helper.annotations.readOnlyHint, true);
        assert.equal(helper.annotations.destructiveHint, false);
        assert.equal(helper.annotations.openWorldHint, false);
        assert.deepEqual(helper._meta.securitySchemes, folders._meta.securitySchemes);
      }
      const link = await client.callTool({ name: 'make_map_link', arguments: { query: '서울역' } });
      assert.ok(!link.isError);
      assert.ok(
        link.content[0].text.includes('nmap://search?query=' + encodeURIComponent('서울역')),
      );
      const draft = await client.callTool({
        name: 'make_calendar_file',
        arguments: {
          title: '회의',
          start: '2027-01-12T14:00:00+09:00',
          end: '2027-01-12T15:00:00+09:00',
        },
      });
      assert.ok(!draft.isError);
      assert.equal(draft.content[1].resource.mimeType, 'text/calendar');
      assert.match(draft.content[1].resource.text, /DTSTART:20270112T050000Z/);
      const page = tools.find((tool) => tool.name === 'organize_page');
      const batch = tools.find((tool) => tool.name === 'prepare_batch');
      assert.equal(page?.annotations.destructiveHint, false);
      assert.ok(page._meta.securitySchemes[0].scopes.includes('mail:read'));
      assert.equal(Boolean(batch), prepare);
      const plan = tools.find((tool) => tool.name === 'prepare_sort');
      assert.equal(Boolean(plan), prepare);
      if (plan) {
        assert.equal(plan.annotations.readOnlyHint, false);
        assert.equal(plan.inputSchema.properties.autoApprove, undefined);
        assert.ok(plan._meta.securitySchemes[0].scopes.includes('mail:prepare'));
      }
      if (prepare) {
        assert.equal(batch.annotations.readOnlyHint, false);
        assert.ok(batch._meta.securitySchemes[0].scopes.includes('mail:prepare'));
      } else {
        await assert.rejects(client.callTool({ name: 'prepare_batch', arguments: {} }), {
          code: -32602,
        });
      }
      assert.equal(
        tools.some((tool) => tool.name.includes('send')),
        prepare,
      );
      assert.ok(!JSON.stringify(tools).includes(fake.password));
    } finally {
      await client.close();
    }
    if (method === 'none') {
      const replay = await fetchFn(origin + '/api/token', {
        method: 'POST',
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          resource,
          client_id: stored.client.client_id,
          refresh_token: priorRefresh,
        }),
      });
      assert.equal(replay.status, 400);
      assert.equal(notices.length, 1);
      assert.equal(notices.pop().to, fake.login + '@naver.com');
      assert.equal(await access(ctx, 'Bearer ' + stored.tokens.access_token), undefined);
    }
  }
});

test('동시 코드 교환과 갱신은 한 번만 성공하고 재사용된 연결을 닫는다', async () => {
  const { ctx, allow, exchange, refresh } = await fixture();
  const { code } = await allow();
  const codes = await Promise.all([exchange(code), exchange(code)]);
  assert.deepEqual(codes.map((r) => r.status).sort(), [200, 400]);
  const first = await codes.find((r) => r.ok).json();
  assert.equal(await access(ctx, 'Bearer ' + first.access_token), undefined);
  const { refresh_token } = await (await exchange((await allow()).code)).json();
  const refreshed = await Promise.all([refresh(refresh_token), refresh(refresh_token)]);
  assert.deepEqual(refreshed.map((r) => r.status).sort(), [200, 400]);
  const second = await refreshed.find((r) => r.ok).json();
  assert.equal(await access(ctx, 'Bearer ' + second.access_token), undefined);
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

test('인가 코드와 갱신 토큰 재사용 시 먼저 권한을 폐기하고 본인에게 한 번만 알린다', async () => {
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

test('OAuth와 MCP로 10,100통을 정리할 때 허용한 1만 통까지만 자동 이동하고 나머지는 직접 승인한다', async (t) => {
  const inbox = Array.from({ length: 10100 }, (_, i) => 3 * i + 1);
  const expected = inbox.toReversed();
  const moved = [];
  const subject = '업무 회의 안내';
  const row = (uid, seq) => ({
    uid,
    seq,
    flags: new Set(),
    envelope: { subject, from: [{ address: 'worker@example.org' }] },
  });
  // IMAP 경계만 대체한다. 이동 후 바뀌는 순번과 사라진 UID를 그대로 반영한다.
  const imap = {
    async connect() {
      this.capabilities.set('MOVE', true);
    },
    async mailboxOpen(path, { readOnly }) {
      assert.equal(path, 'INBOX');
      return { path, readOnly, uidValidity: 72n, exists: inbox.length };
    },
    async fetchAll(range, query, options) {
      assert.equal(query.source, undefined);
      assert.equal(query.bodyParts, undefined);
      if (options?.uid)
        return range
          .filter((uid) => inbox.includes(uid))
          .map((uid) => row(uid, inbox.indexOf(uid) + 1));
      const [first, last] = range.split(':').map(Number);
      return inbox.slice(first - 1, last).map((uid, i) => row(uid, first + i));
    },
    async fetchOne(id, query, options) {
      const index = options?.uid ? inbox.indexOf(id) : id - 1;
      return inbox[index] ? row(inbox[index], index + 1) : false;
    },
    async messageMove(uids, destination, options) {
      assert.equal(destination, '보관');
      assert.equal(options.uid, true);
      assert.deepEqual(uids, inbox.slice(-100).reverse());
      moved.push(...inbox.splice(-100).reverse());
      return { uidValidity: 100n, uidMap: new Map(uids.map((uid) => [uid, uid + 10])) };
    },
    async logout() {},
    close() {},
  };
  for (const [method, fn] of Object.entries(imap)) t.mock.method(ImapFlow.prototype, method, fn);

  const { ctx, session, allow, exchange } = await fixture({ scope });
  const { code, id } = await allow(true);
  const token = await (await exchange(code)).json();
  assert.equal(token.scope, scope);
  const env = { NMAIL_AUTH: 'builtin' };
  const web = webHandler(env, ctx);
  const mcp = cloudHandler(env, ctx);
  const owner = async (action, data = {}) => {
    const response = await web(
      new Request(origin + '/api/owner', {
        method: 'POST',
        headers: {
          origin,
          cookie: '__Host-nmail-owner=' + session,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ action, ...data }),
      }),
    );
    assert.equal(response.status, 200);
    return response.json();
  };
  await owner('policy', {
    id,
    policy: { moves: [{ from: 'INBOX', to: '보관' }], read: [], send: [], max: 10000, hours: 1 },
  });
  const client = new Client({ name: 'bulk-check', version: '1' });
  t.after(() => client.close());
  await client.connect(
    new StreamableHTTPClientTransport(new URL(resource), {
      fetch: (input, init) => mcp(new Request(input, init)),
      requestInit: { headers: { authorization: 'Bearer ' + token.access_token } },
    }),
  );
  const tool = async (name, args) => {
    const result = await client.callTool({ name, arguments: args });
    assert.ok(!result.isError, name);
    return JSON.parse(result.content[0].text);
  };
  let pageKey;
  const baseline = (await ctx.vault.usage()).commands;
  for (let i = 0; i <= 100; i++) {
    const page = await tool('organize_page', {
      compact: true,
      ...(pageKey ? { step: 'next', pageKey } : { step: 'start' }),
    });
    assert.equal(page.status, 'preview_only');
    assert.equal(page.hasMore, i < 100);
    assert.equal(page.messages, undefined);
    assert.deepEqual(page.groups.work, expected.slice(i * 100, (i + 1) * 100));
    pageKey = page.pageKey;
    const input = {
      folder: page.folder,
      uidValidity: page.uidValidity,
      uids: page.groups.work,
      change: { type: 'move', destination: '보관' },
    };
    const result = await tool('prepare_batch', { ...input, autoApprove: true });
    if (i < 100) {
      assert.equal(result.status, 'auto_executed');
      assert.equal(result.count, 100);
      continue;
    }
    assert.equal(result.status, 'not_allowed');
    // 101번의 조회와 실행 요청에 대시보드 재조회나 메일별 저장이 끼지 않도록 한다.
    // 사용량 조회 명령 2회와 분당 창 갱신 한 번까지 허용한다.
    const commands = (await ctx.vault.usage()).commands - baseline;
    assert.ok(commands <= 101 * 28 + 2 + 1, String(commands));
    assert.equal(moved.length, 10000);
    assert.equal(inbox.length, 100);
    assert.equal((await owner('connections')).connections[0].policy.remaining, 0);
    assert.deepEqual((await owner('pending')).items, []);
    const pending = await tool('prepare_batch', input);
    assert.equal(pending.status, 'pending_owner_approval');
    const review = await owner('preview', { id: pending.id });
    assert.equal(review.summary.split(subject).length - 1, 100);
    assert.equal(moved.length, 10000);
    const approval = await owner('approve', { id: pending.id, receipt: review.receipt });
    assert.equal(approval.message, 'approved');
    assert.deepEqual(approval.items, []);
  }
  assert.equal((await tool('organize_page', { step: 'finish', pageKey })).status, 'finished');
  assert.deepEqual(moved, expected);
  assert.equal(inbox.length, 0);
});
