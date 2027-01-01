import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { approvals } from '../src/approval.ts';
import { receive, registerDevice } from '../src/handoff.ts';
import { store } from '../src/state.ts';
import { cloudHandler, cloudKey, oauthReviewSecret, resourceHandler } from '../src/vercel.ts';

const host = 'fixture.vercel.app';
const origin = 'https://' + host;
const resource = origin + '/api/agent-mcp';
const root = origin + '/.well-known/oauth-protected-resource';
const discovery = root + '/api/agent-mcp';
const issuer = 'local-test.us.auth0.com';
const tenant = 'https://' + issuer + '/';
const owner = 'auth0|local-user';
const allowed = 'local-client';
const other = 'second-client';
const secret = randomBytes(32).toString('hex');
const expires = new Date(Date.now() + 3600000).toISOString();
const config = {
  VERCEL_ENV: 'production',
  NMAIL_AUTH: 'oauth',
  NMAIL_MODE: 'demo',
  NMAIL_HOST: host,
  NMAIL_EXPIRES: expires,
  NMAIL_OAUTH_ISSUER: tenant,
  NMAIL_OAUTH_SUBJECT: owner,
  NMAIL_OAUTH_CLIENT_ID: allowed + ', ' + other,
};
const withReview = { ...config, NMAIL_REVIEW_SECRET: oauthReviewSecret('', expires, secret) };
const key = await generateKeyPair('RS256');
const publicKey = {
  ...(await exportJWK(key.publicKey)),
  use: 'sig',
  alg: 'RS256',
  kid: 'fixture-key',
};
const now = Math.floor(Date.now() / 1000);
function sign(claims = {}, header = {}, privateKey = key.privateKey) {
  return new SignJWT({
    iss: tenant,
    sub: owner,
    aud: resource,
    azp: allowed,
    iat: now - 10,
    exp: now + 300,
    scope: 'mail:read',
    ...claims,
  })
    .setProtectedHeader({ alg: 'RS256', kid: publicKey.kid, typ: 'JWT', ...header })
    .sign(privateKey);
}

// 실제 외부 요청을 허용하지 않는다. 인증 헤더를 키 서버에 전달하지 않는지도 검사한다.
function fixture(t, response = () => Response.json({ keys: [publicKey] })) {
  const calls = t.mock.method(globalThis, 'fetch', async () => response());
  t.after(() => {
    for (const {
      arguments: [url, options],
    } of calls.mock.calls) {
      assert.equal(url, tenant + '.well-known/jwks.json');
      assert.equal(options.method, 'GET');
      assert.equal(options.redirect, 'manual');
      assert.equal(options.headers.has('authorization'), false);
      assert.equal(options.headers.has('cookie'), false);
    }
  });
  return calls.mock;
}

function request(token, url = resource, headers = {}) {
  return new Request(url, {
    method: 'POST',
    headers: { ...(token ? { authorization: 'Bearer ' + token } : {}), ...headers },
  });
}
async function session(handler, token, run) {
  const client = new Client({ name: 'oauth-test', version: '1' });
  try {
    await client.connect(
      new StreamableHTTPClientTransport(new URL(resource), {
        fetch: async (input, init) => handler(new Request(input, init)),
        requestInit: { headers: { authorization: 'Bearer ' + token } },
      }),
    );
    await run(client);
  } finally {
    await client.close();
  }
}

test('RFC 9728 공개 메타데이터와 챌린지는 두 경로에서 최소 정보만 제공한다', async (t) => {
  const network = fixture(t);
  const routes = JSON.parse(
    readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'),
  ).rewrites;
  const settings = {
    ...withReview,
    NMAIL_MODE: 'naver',
    NMAIL_LOGIN: 'test-only',
    NMAIL_APP_PASSWORD: 'mock-secret',
    NMAIL_REVIEW_SECRET: oauthReviewSecret('test-only', expires, secret),
  };
  const serve = resourceHandler(settings);
  const handle = cloudHandler(settings);
  for (const url of [root, discovery, origin + '/api/resource']) {
    if (url !== origin + '/api/resource')
      assert.ok(
        routes.some((rule) => origin + rule.source === url && rule.destination === '/api/resource'),
      );
    const response = serve(new Request(url));
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /application\/json/);
    assert.deepEqual(await response.json(), {
      resource,
      authorization_servers: [tenant],
      scopes_supported: ['mail:read', 'mail:prepare'],
      bearer_methods_supported: ['header'],
    });
    assert.equal(serve(request(null, url)).status, 405);
    assert.equal((await handle(request(null, url))).status, 404);
  }
  assert.equal(serve(new Request(resource)).status, 404);
  assert.equal(serve(new Request(discovery + '?access_token=invalid')).status, 404);
  assert.equal(
    serve(new Request(discovery, { headers: { host: 'unexpected.vercel.app' } })).status,
    404,
  );
  assert.equal((await handle(request(null, resource + '?access_token=invalid'))).status, 404);
  const unauthorized = await handle(request());
  assert.equal(unauthorized.status, 401);
  const challenge = unauthorized.headers.get('www-authenticate');
  assert.ok(challenge.includes('resource_metadata="' + discovery + '"'));
  assert.match(challenge, /^Bearer realm="nmail-vercel"/);
  assert.match(challenge, /scope="mail:read mail:prepare"/);
  assert.doesNotMatch(challenge, /error=|test-only|local-user|mock-secret|local-client/);
  assert.ok(!challenge.includes(secret));
  assert.equal(await unauthorized.text(), '');
  assert.equal(network.callCount(), 0);
});

test('승인한 Auth0 클라이언트와 계정으로 읽기 전용 MCP에 연결하며 검증 키만 재사용한다', async (t) => {
  const network = fixture(t);
  const handle = cloudHandler(config);
  const tokens = [
    await sign(),
    await sign(
      {
        azp: undefined,
        client_id: other,
        nbf: now - 5,
        aud: [resource, tenant + 'userinfo'],
        scope: 'openid mail:read mail:prepare',
      },
      { typ: 'at+jwt' },
    ),
  ];
  for (const token of tokens) {
    await session(handle, token, async (client) => {
      const { tools } = await client.listTools();
      for (const tool of tools)
        assert.deepEqual(tool._meta?.securitySchemes, [{ type: 'oauth2', scopes: ['mail:read'] }]);
      assert.deepEqual(tools.map((tool) => tool.name).sort(), [
        'list_folders',
        'make_calendar_file',
        'make_map_link',
        'recent_messages',
      ]);
      const data = await client.callTool({ name: 'recent_messages', arguments: { limit: 1 } });
      assert.equal(JSON.parse(data.content[0].text).mode, 'demo');
    });
  }
  assert.equal(network.callCount(), 1);
  assert.equal((await handle(request())).status, 401);
});

test('쓰기는 두 범위와 연결한 검토 기기가 필요하고 서버에서 승인할 수 없다', async (t) => {
  const home = mkdtempSync(join(tmpdir(), 'oauth-device-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const state = store(home);
  const queue = approvals(state, 'demo');
  registerDevice(state, 'demo', secret, expires);
  const network = fixture(t);
  const handle = cloudHandler(withReview);
  for (const scope of [
    undefined,
    'mail:read',
    'mail:prepare',
    'mail:read mail:prepare-more',
    ['mail:read', 'mail:prepare'],
  ]) {
    const response = await handle(request(await sign({ scope })));
    assert.equal(response.status, 403);
    assert.match(response.headers.get('www-authenticate'), /error="insufficient_scope"/);
    assert.match(response.headers.get('www-authenticate'), /scope="mail:read mail:prepare"/);
  }
  const access = await sign({ scope: 'mail:prepare mail:read' });
  await session(handle, access, async (client) => {
    const { tools } = await client.listTools();
    assert.equal(tools.length, 9);
    for (const tool of tools)
      assert.deepEqual(tool._meta?.securitySchemes, [
        { type: 'oauth2', scopes: ['mail:read', 'mail:prepare'] },
      ]);
    const draft = { to: 'user@example.org', subject: 'Local test', text: 'Practice' };
    const result = await client.callTool({ name: 'prepare_send', arguments: draft });
    const ticket = JSON.parse(result.content[0].text);
    assert.equal(ticket.status, 'requires_local_import');
    assert.ok(!result.content[0].text.includes(secret));
    assert.ok(!result.content[0].text.includes(access));
    assert.deepEqual(queue.pending(), []);
    assert.throws(() => receive(state, randomUUID(), ticket.code, queue.propose));
    const id = receive(state, 'demo', ticket.code, queue.propose);
    assert.deepEqual(queue.get(id), { type: 'send', ...draft });
    assert.throws(() => receive(state, 'demo', ticket.code, queue.propose));
    await assert.rejects(client.callTool({ name: 'approve', arguments: { id } }), { code: -32602 });
  });
  assert.equal(network.callCount(), 1);
});

test('인증 서버, 대상, 소유자, 클라이언트, 유효 기간, 서명과 키를 매 요청마다 검증한다', async (t) => {
  const network = fixture(t);
  const handle = cloudHandler(config);
  const wrongKey = await generateKeyPair('RS256');
  const tokens = [
    cloudKey().token,
    'invalid.jwt.contents',
    await sign({}, {}, wrongKey.privateKey),
    await sign({}, { kid: 'unknown-key' }),
    await sign({}, { kid: undefined }),
    await sign({}, { typ: 'id+jwt' }),
    await sign({}, { jku: 'https://unexpected.invalid/keys' }),
    await sign({}, { alg: 'HS256' }, randomBytes(32)),
  ];
  for (const changes of [
    { iss: tenant.slice(0, -1) },
    { sub: 'auth0|someone-else' },
    { aud: origin },
    { aud: resource + '/' },
    { aud: [resource, 'https://other.invalid'] },
    { aud: allowed },
    { azp: undefined },
    { azp: 'unknown' },
    { azp: allowed, client_id: other },
    { client_id: null },
    { iat: undefined },
    { iat: now + 60 },
    { nbf: now + 60 },
    { exp: undefined },
    { exp: now - 1 },
    { gty: 'client-credentials' },
    { cnf: { jkt: 'not-a-bearer' } },
  ])
    tokens.push(await sign(changes));
  for (const token of tokens) {
    const response = await handle(request(token));
    assert.equal(response.status, 401);
    assert.match(response.headers.get('www-authenticate'), /error="invalid_token"/);
    assert.equal(await response.text(), '');
  }
  assert.equal(network.callCount(), 1);
});

test('잘못된 설정, 다른 계정·기한의 검토 키와 인증 방식 혼용을 거부한다', async (t) => {
  const network = fixture(t);
  const fixed = cloudKey();
  const legacy = {
    ...config,
    NMAIL_AUTH: undefined,
    NMAIL_OAUTH_ISSUER: undefined,
    NMAIL_OAUTH_SUBJECT: undefined,
    NMAIL_OAUTH_CLIENT_ID: undefined,
    NMAIL_KEY_SHA256: fixed.hash,
    NMAIL_EXPIRES: fixed.expires,
  };
  for (const changes of [
    { NMAIL_AUTH: 'unknown' },
    { NMAIL_AUTH: undefined },
    { VERCEL_ENV: 'preview' },
    { NMAIL_KEY_SHA256: fixed.hash },
    { NMAIL_OAUTH_ISSUER: undefined },
    { NMAIL_OAUTH_ISSUER: 'http://' + issuer + '/' },
    { NMAIL_OAUTH_ISSUER: tenant + 'other/' },
    { NMAIL_OAUTH_ISSUER: 'https://auth0.com.invalid/' },
    { NMAIL_OAUTH_ISSUER: 'https://user@tenant.auth0.com/' },
    { NMAIL_OAUTH_SUBJECT: '' },
    { NMAIL_OAUTH_SUBJECT: allowed + '@clients' },
    { NMAIL_OAUTH_CLIENT_ID: undefined },
    { NMAIL_OAUTH_CLIENT_ID: allowed + ',' },
    { NMAIL_REVIEW_SECRET: secret },
    { NMAIL_REVIEW_SECRET: oauthReviewSecret('other', expires, secret) },
    { NMAIL_EXPIRES: new Date(Date.now() + 400000).toISOString() },
    { NMAIL_EXPIRES: new Date(0).toISOString() },
    { NMAIL_MODE: 'naver', NMAIL_LOGIN: 'demo', NMAIL_APP_PASSWORD: 'test-only' },
    { ...legacy, NMAIL_REVIEW_SECRET: undefined, NMAIL_OAUTH_SUBJECT: owner },
    { ...legacy, NMAIL_REVIEW_SECRET: withReview.NMAIL_REVIEW_SECRET },
  ]) {
    const env = { ...withReview, ...changes };
    assert.equal((await cloudHandler(env)(request(fixed.token))).status, 503);
    assert.equal(resourceHandler(env)(new Request(discovery)).status, 404);
  }
  assert.equal(resourceHandler(legacy)(new Request(root)).status, 404);
  assert.equal((await cloudHandler(legacy)(request(await sign()))).status, 401);
  await session(cloudHandler(legacy), fixed.token, async (client) => {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((tool) => tool.name).sort(), [
      'list_folders',
      'make_calendar_file',
      'make_map_link',
      'recent_messages',
    ]);
    for (const tool of tools) assert.equal(tool._meta?.securitySchemes, undefined);
  });
  assert.equal(network.callCount(), 0);
});

test('키 서버 응답이 올바르지 않으면 원격 접근을 허용하지 않는다', async (t) => {
  const network = fixture(t, () => new Response('internal fixture error', { status: 503 }));
  const response = await cloudHandler(config)(request(await sign()));
  assert.equal(response.status, 401);
  assert.equal(await response.text(), '');
  assert.equal(network.callCount(), 1);
});

test('키 교체 시 짧은 대기 동안 반복 조회를 막고 새 키 목록을 받은 뒤 이전 키를 거부한다', async (t) => {
  const replacement = await generateKeyPair('RS256');
  const nextKey = {
    ...(await exportJWK(replacement.publicKey)),
    use: 'sig',
    alg: 'RS256',
    kid: 'replacement',
  };
  let current = publicKey;
  const network = fixture(t, () => Response.json({ keys: [current] }));
  const handle = cloudHandler(config);
  const first = await sign();
  const second = await sign({}, { kid: nextKey.kid }, replacement.privateKey);
  const probe = async (token) =>
    (await handle(new Request(resource, { headers: { authorization: 'Bearer ' + token } }))).status;
  // 인증된 GET은 POST만 허용하는 MCP 엔드포인트에서 405를 반환한다.
  assert.equal(await probe(first), 405);
  current = nextKey;
  assert.equal(await probe(second), 401);
  assert.equal(network.callCount(), 1);
  const afterCooldown = Date.now() + 31_000;
  t.mock.method(Date, 'now', () => afterCooldown);
  assert.equal(await probe(second), 405);
  assert.equal(await probe(first), 401);
  assert.equal(network.callCount(), 2);
});
