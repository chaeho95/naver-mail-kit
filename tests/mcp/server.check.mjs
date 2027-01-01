import { cloudHandler } from '../../src/app/http/agent.ts';
import { cloudKey } from '../../src/app/http/keys.ts';
import { secureServer } from '../../src/app/mcp/https.ts';
import { store, access, approvals } from '../../src/features/local-mail/index.ts';
import { listen } from '../../src/shared/api/acme.ts';
import { publicIP } from '../../src/shared/lib/public-ip.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  chmodSync,
  linkSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:https';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';

const ip = '127.0.0.1';
function folder(t) {
  const dir = mkdtempSync(join(tmpdir(), 'mail-test-'));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  return dir;
}

test('문서용, 사설, CGNAT 경계와 특수 용도 IPv4를 제외한다', () => {
  for (const invalid of [
    '127.1.2.3',
    '1.2.3.4:443',
    '::1',
    '10.1.1.1',
    '100.64.0.0',
    '100.127.255.255',
    '0.1.1.1',
    '169.254.100.2',
    '172.16.0.1',
    '172.31.255.255',
    '192.0.0.9',
    '192.0.2.7',
    '192.168.1.10',
    '192.88.99.2',
    '198.18.1.1',
    '198.19.1.1',
    '198.51.100.5',
    '203.0.113.9',
    '224.1.1.1',
    '255.255.255.255',
    '127.0.0.1\n',
    'example.com',
    '012.1.1.1',
    undefined,
  ])
    assert.equal(publicIP(invalid), false, invalid);
  for (const valid of ['100.63.255.255', '100.128.0.1', '172.15.1.1', '172.32.1.1', '1.1.1.1'])
    assert.equal(publicIP(valid), true);
});

test('키는 IP와 계정에 귀속되며 재발급, 계정 변경, 폐기, 만료가 즉시 반영된다', (t) => {
  const dir = folder(t),
    state = store(dir),
    demo = access(state, ip);
  const key = demo.rotate(),
    file = join(dir, 'demo-token.json');
  assert.equal(statSync(file).mode & 0o777, 0o600);
  assert.ok(!readFileSync(file, 'utf8').includes(key));
  assert.equal(access(state, '127.0.0.2').current(), null);
  assert.ok(demo.accepts('Bearer ' + key));
  const second = demo.rotate();
  assert.ok(!demo.accepts('Bearer ' + key));
  const r = demo.current();
  state.save('demo-token.json', { ...r, expires: Date.now() - 1 });
  assert.ok(!demo.accepts('Bearer ' + second));
  const user = { login: 'fixture', password: 'sample-test', id: randomUUID() };
  state.save('account.json', user);
  const token = access(state, ip, user.id);
  const auth = 'Bearer ' + token.rotate();
  assert.ok(token.accepts(auth));
  state.save('account.json', { ...user, id: randomUUID() });
  assert.ok(!token.accepts(auth));
  token.revoke();
  assert.equal(token.current(), null);
  const active = 'Bearer ' + demo.rotate();
  chmodSync(file, 0o644);
  assert.ok(!demo.accepts(active));
  chmodSync(file, 0o600);
  linkSync(file, join(dir, 'link'));
  assert.ok(!demo.accepts(active));
  rmSync(file);
  symlinkSync(join(dir, 'link'), file);
  assert.ok(!demo.accepts(active));
  chmodSync(dir, 0o755);
  assert.throws(() => store(dir));
  chmodSync(dir, 0o700);
});

async function roundtrip(url, fetcher, authorization) {
  const client = new Client({ name: 'test-client', version: '1' });
  try {
    await client.connect(
      new StreamableHTTPClientTransport(new URL(url), {
        fetch: fetcher,
        requestInit: { headers: { authorization } },
      }),
    );
    assert.deepEqual((await client.listTools()).tools.map((t) => t.name).sort(), [
      'list_folders',
      'recent_messages',
    ]);
    const answer = await client.callTool({ name: 'recent_messages', arguments: { limit: 2 } });
    assert.equal(JSON.parse(answer.content[0].text).messages.length, 2);
    await assert.rejects(client.callTool({ name: 'send_message', arguments: {} }), {
      code: -32602,
    });
  } finally {
    await client.close();
  }
}

test(
  'TLS 검증을 켠 상태에서 MCP SDK 연결과 조회, 토큰 교체 및 HTTP 경계를 검사한다',
  { timeout: 20000 },
  async (t) => {
    const dir = folder(t);
    execFileSync(
      'openssl',
      [
        'req',
        '-newkey',
        'ec',
        '-pkeyopt',
        'ec_paramgen_curve:prime256v1',
        '-x509',
        '-nodes',
        '-days',
        '2',
        '-subj',
        '/CN=fixture',
        '-addext',
        'subjectAltName=IP:' + ip,
        '-addext',
        'basicConstraints=critical,CA:FALSE',
        '-keyout',
        'key',
        '-out',
        'cert',
      ],
      { cwd: dir, stdio: 'pipe' },
    );
    const cert = readFileSync(join(dir, 'cert')),
      key = readFileSync(join(dir, 'key'));
    const token = access(store(dir), ip);
    const authorization = 'Bearer ' + token.rotate();
    let end = Date.now() + 300000;
    let s = await listen(
      secureServer({ pair: { cert, key }, ip, token, credentials: null, validUntil: () => end }),
      ip,
      0,
    );
    t.after(() => {
      s.close();
      s.closeAllConnections();
    });
    const url = 'https://' + ip + '/agent-mcp';
    async function fetcher(resource, opts) {
      const req = new Request(resource, opts);
      const body = await req.text();
      const dest = new URL(req.url);
      assert.equal(dest.origin, 'https://' + ip);
      const headers = { host: ip, ...Object.fromEntries(req.headers) };
      return new Promise((resolve, reject) => {
        const q = request(
          {
            host: ip,
            port: s.address().port,
            path: dest.pathname + dest.search,
            method: req.method,
            ca: cert,
            servername: '',
            headers,
            agent: false,
            rejectUnauthorized: true,
            signal: AbortSignal.timeout(7000),
          },
          (res) => {
            assert.equal(res.socket.authorized, true);
            assert.equal(res.headers['cache-control'], 'no-store');
            const chunks = [];
            res.on('data', (p) => chunks.push(p));
            res.on('end', () =>
              resolve(
                new Response(chunks.length ? Buffer.concat(chunks) : null, {
                  status: res.statusCode,
                  headers: res.headers,
                }),
              ),
            );
          },
        );
        q.on('error', reject);
        q.end(body);
      });
    }
    await roundtrip(url, fetcher, authorization);
    const status = async (headers = {}, payload = '{}', target = url, method = 'POST') =>
      (
        await fetcher(target, {
          method,
          headers: {
            accept: 'application/json, text/event-stream',
            'content-type': 'application/json',
            authorization,
            ...headers,
          },
          body: method === 'POST' ? payload : undefined,
        })
      ).status;
    assert.equal(await status({ authorization: '' }), 401);
    assert.equal(await status({ host: 'invalid.example' }), 400);
    assert.equal(await status({ origin: 'https://invalid.example' }), 403);
    assert.equal(await status({}, '', url + '?secret=x'), 404);
    assert.equal(await status({}, '', url, 'GET'), 405);
    assert.equal(await status({ accept: 'application/json' }), 406);
    assert.equal(await status({ 'content-type': 'text/plain' }), 415);
    assert.equal(await status({ 'mcp-protocol-version': '0000' }), 400);
    assert.equal(await status({ 'mcp-session-id': 'unsupported' }), 400);
    assert.equal(await status({}, 'broken'), 400);
    assert.equal(await status({}, 'x'.repeat(16385)), 413);
    token.rotate();
    assert.equal(await status(), 401);
    end = 0;
    assert.equal(await status(), 503);
    await new Promise((resolve) => s.close(resolve));
    const state = store(dir);
    const rw = access(state, ip, 'demo', true);
    const writeAuth = 'Bearer ' + rw.rotate();
    s = await listen(
      secureServer({
        pair: { cert, key },
        ip,
        token: rw,
        credentials: null,
        validUntil: () => Date.now() + 5000,
        flow: { state, owner: 'demo' },
      }),
      ip,
      0,
    );
    const owner = new Client({ name: 'write-client', version: '1' });
    try {
      await owner.connect(
        new StreamableHTTPClientTransport(new URL(url), {
          fetch: fetcher,
          requestInit: { headers: { authorization: writeAuth } },
        }),
      );
      assert.equal((await owner.listTools()).tools.length, 7);
      const res = await owner.callTool({
        name: 'prepare_move',
        arguments: { ref: { folder: 'INBOX', uidValidity: '1', uid: 7 }, destination: '업무' },
      });
      const draft = JSON.parse(res.content[0].text);
      assert.equal(draft.status, 'pending_owner_approval');
      assert.equal(approvals(state, 'demo').get(draft.id).destination, '업무');
      await assert.rejects(owner.callTool({ name: 'approve', arguments: { id: draft.id } }), {
        code: -32602,
      });
    } finally {
      await owner.close();
    }
  },
);

function remote() {
  const { token, hash, expires } = cloudKey();
  const host = 'fixture.vercel.app';
  const env = {
    VERCEL_ENV: 'production',
    NMAIL_MODE: 'demo',
    NMAIL_HOST: host,
    NMAIL_KEY_SHA256: hash,
    NMAIL_EXPIRES: expires,
  };
  const url = 'https://' + host + '/api/agent-mcp';
  return { env, url, authorization: 'Bearer ' + token };
}

test('Vercel 기본 주소에서 웹 표준 Request를 통해 합성 메일을 조회한다', async () => {
  const { env, url, authorization } = remote();
  const handler = cloudHandler(env);
  await roundtrip(
    url,
    async (resource, init) => {
      const response = await handler(new Request(resource, init));
      assert.match(response.headers.get('cache-control'), /no-store/);
      return response;
    },
    authorization,
  );
});

test('Vercel 미설정, 미리보기, 잘못된 호스트와 만료된 키는 메일에 접근하지 못한다', async () => {
  const { env, url, authorization } = remote();
  const status = async (changes = {}, headers = {}, target = url, method = 'POST') =>
    (
      await cloudHandler({ ...env, ...changes })(
        new Request(target, { method, headers: { authorization, ...headers } }),
      )
    ).status;
  assert.equal(await status({ VERCEL_ENV: 'preview' }), 503);
  assert.equal(await status({ NMAIL_KEY_SHA256: '' }), 503);
  assert.equal(await status({ NMAIL_MODE: 'naver' }), 503);
  assert.equal(
    await status({ NMAIL_MODE: 'naver', NMAIL_LOGIN: 'test', NMAIL_APP_PASSWORD: 'sample' }),
    401,
  );
  assert.equal(await status({ NMAIL_EXPIRES: new Date(0).toISOString() }), 503);
  assert.equal(await status({}, {}, url + '?q=1'), 404);
  assert.equal(await status({}, {}, url.replace('fixture', 'another')), 404);
  assert.equal(await status({}, { origin: 'null' }), 403);
  assert.equal(await status({}, { authorization: 'Bearer test' }), 401);
  assert.equal(await status({}, {}, url, 'GET'), 405);
  assert.equal(
    await status({}, { 'content-type': 'application/json', 'content-length': '20000' }),
    413,
  );
});
