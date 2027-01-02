import assert from 'node:assert/strict';
import { auth, Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { test } from 'node:test';
import { cloudHandler, resourceHandler } from '../../src/app/http/agent.ts';
import { webHandler } from '../../src/app/http/owner.ts';
import { randomId } from '../../src/entities/mailbox/index.ts';
import { access } from '../../src/features/manage-access/index.ts';
import {
  origin,
  fixture,
  resource,
  claude,
  chatgpt,
  google,
  dynamic,
  scope,
  fake,
} from './oauth-fixture.mjs';

test('실제 MCP SDK의 자동 등록, PKCE, 토큰 교환과 갱신 후 권한별 도구 목록까지 외부 통신 없이 확인한다', async (t) => {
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
      const { name, title, icons } = client.getServerVersion();
      assert.deepEqual([name, title], ['naver-mail-mcp', 'Naver Mail Kit']);
      assert.deepEqual(
        icons.map(({ src, mimeType }) => [new URL(src).origin, mimeType]),
        [
          [origin, 'image/png'],
          [origin, 'image/svg+xml'],
        ],
      );
      const { tools } = await client.listTools();
      const readTools = [
        'get_message',
        'list_folders',
        'organize_page',
        'recent_messages',
        'select_messages',
      ];
      const prepareTools = [
        'prepare_batch',
        'prepare_move',
        'prepare_read',
        'prepare_send',
        'prepare_sort',
      ];
      assert.deepEqual(
        tools.map((tool) => tool.name).sort(),
        prepare ? [...readTools, ...prepareTools].sort() : readTools,
      );
      // ChatGPT는 도구 하나의 정규식이라도 읽지 못하면 이 연결의 도구를 모두 거부한다.
      for (const tool of tools)
        assert.doesNotMatch(JSON.stringify(tool.inputSchema), /\\p\{/i, tool.name);
      for (const folder of ['INBOX\u200b', '업무\n', '\u2028']) {
        for (const [name, args] of [
          ['organize_page', { folder }],
          ['select_messages', { folder }],
          ['get_message', { ref: { folder, uidValidity: '1', uid: 1 } }],
        ]) {
          const { isError, content } = await client.callTool({ name, arguments: args });
          assert.equal(isError, true, name);
          assert.match(content[0].text, /^Input validation error/, name);
        }
      }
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
      const later = Date.now() + 30000;
      const clock = t.mock.method(Date, 'now', () => later);
      const replay = await fetchFn(origin + '/api/token', {
        method: 'POST',
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          resource,
          client_id: stored.client.client_id,
          refresh_token: priorRefresh,
        }),
      });
      clock.mock.restore();
      assert.equal(replay.status, 400);
      assert.equal(notices.length, 1);
      assert.equal(notices.pop().to, fake.login + '@naver.com');
      assert.equal(await access(ctx, 'Bearer ' + stored.tokens.access_token), undefined);
    }
  }
});
