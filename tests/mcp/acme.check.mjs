import { issue } from '../../src/shared/api/acme.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, get } from 'node:http';
import { once } from 'node:events';
import {
  createHash,
  createPrivateKey,
  createPublicKey,
  randomBytes,
  verify,
  X509Certificate,
} from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import acme from 'acme-client';

const bind = '127.0.0.1';
const ip = '203.0.113.9'; // Documentation address, used only as data and the Host header.
const identifier = { type: 'ip', value: ip };
const decode = (value) => JSON.parse(Buffer.from(value, 'base64url'));

async function listen(server) {
  server.listen(0, bind);
  await once(server, 'listening');
  return server.address().port;
}

async function probe(port, path) {
  const req = get({ host: bind, port, path, headers: { Host: ip }, agent: false });
  const [res] = await once(req, 'response');
  let body = '';
  for await (const chunk of res) body += chunk;
  return { status: res.statusCode, body };
}

// Issue a disposable leaf for the actual CSR public key. No trusted roots are modified.
async function signCsr(cwd, input) {
  const openssl = (...args) =>
    execFileSync('openssl', args, {
      cwd,
      input,
      encoding: 'utf8',
      stdio: 'pipe',
      env: { ...process.env, HOME: cwd },
    });
  const description = openssl('req', '-inform', 'DER', '-noout', '-text', '-verify');
  const san = description.match(/X509v3 Subject Alternative Name:[^\n]*\n\s*([^\n]+)/);
  assert.equal(san?.[1].trim(), 'IP Address:' + ip);
  await writeFile(join(cwd, 'ca.key'), await acme.crypto.createPrivateEcdsaKey(), { mode: 0o600 });
  await writeFile(join(cwd, 'leaf.ext'), 'subjectAltName=IP:' + ip + '\n');
  openssl('req', '-x509', '-new', '-key', 'ca.key', '-subj', '/CN=Local Test CA', '-out', 'ca.pem');
  return openssl(
    'x509',
    '-req',
    '-inform',
    'DER',
    '-CA',
    'ca.pem',
    '-CAkey',
    'ca.key',
    '-set_serial',
    '1',
    '-days',
    '6',
    '-extfile',
    'leaf.ext',
  );
}

test(
  'ACME shortlived IPv4 order, scoped HTTP-01 and IP SAN (loopback only)',
  { timeout: 15000 },
  async (t) => {
    const dir = await mkdtemp(join(tmpdir(), 'mail-ip-acme-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const accountKey = await acme.crypto.createPrivateEcdsaKey();
    const pub = createPublicKey(accountKey);
    const jwk = acme.crypto.getJwk(accountKey);
    const token = randomBytes(24).toString('base64url');
    const response =
      token + '.' + createHash('sha256').update(JSON.stringify(jwk)).digest('base64url');
    const path = '/.well-known/acme-challenge/' + token;
    let failure,
      pem,
      downloaded = false;
    const ca = createServer((req, res) => {
      handle(req, res).catch((error) => {
        failure ??= error;
        res.writeHead(400).end('Mock ACME request failed');
      });
    });
    const base = 'http://' + bind + ':' + (await listen(ca));
    t.after(() => new Promise((resolve) => ca.close(resolve)));
    const interceptor = acme.axios.interceptors.request.use((config) => {
      assert.equal(new URL(config.url).origin, base);
      return { ...config, proxy: false, maxRedirects: 0 };
    });
    t.after(() => acme.axios.interceptors.request.eject(interceptor));
    const spare = createServer();
    const httpPort = await listen(spare);
    await new Promise((resolve) => spare.close(resolve));
    const challenge = { type: 'http-01', url: base + '/challenge', token, status: 'pending' };
    const order = {
      identifiers: [identifier],
      profile: 'shortlived',
      status: 'pending',
      authorizations: [base + '/authz'],
      finalize: base + '/finalize',
    };

    async function handle(req, res) {
      res.setHeader('Replay-Nonce', randomBytes(18).toString('base64url'));
      const json = (value, status = 200, location) => {
        if (location) res.setHeader('Location', base + location);
        res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(value));
      };
      if (req.url === '/directory')
        return json({
          newNonce: base + '/nonce',
          newAccount: base + '/account',
          newOrder: base + '/new-order',
          meta: { profiles: { shortlived: 'Local test' } },
        });
      if (req.url === '/nonce') return res.writeHead(204).end();
      assert.equal(req.method, 'POST');
      let body = '';
      for await (const chunk of req) body += chunk;
      const jws = JSON.parse(body);
      const header = decode(jws.protected);
      assert.equal(header.url, base + req.url);
      assert.ok(
        verify(
          'sha256',
          Buffer.from(jws.protected + '.' + jws.payload),
          { key: pub, dsaEncoding: 'ieee-p1363' },
          Buffer.from(jws.signature, 'base64url'),
        ),
      );
      const payload = jws.payload ? decode(jws.payload) : null;
      if (req.url === '/account') {
        assert.deepEqual(header.jwk, jwk);
        return json({ status: 'valid' }, 201, '/account/1');
      }
      assert.equal(header.kid, base + '/account/1');
      switch (req.url) {
        case '/new-order':
          assert.deepEqual(payload.identifiers, [identifier]);
          assert.equal(payload.profile, 'shortlived');
          return json(order, 201, '/order');
        case '/order':
          return json(order);
        case '/authz':
          return json({ identifier, status: challenge.status, challenges: [challenge] });
        case '/challenge':
          if (payload) {
            assert.deepEqual(await probe(httpPort, path), { status: 200, body: response });
            for (const denied of ['/', '/mcp', path + 'x']) {
              const result = await probe(httpPort, denied);
              assert.ok(result.status >= 400 && result.status < 500, denied);
              assert.ok(!result.body.includes(response));
            }
            challenge.status = 'valid';
            order.status = 'ready';
          }
          return json(challenge);
        case '/finalize':
          assert.equal(order.status, 'ready');
          pem = await signCsr(dir, Buffer.from(payload.csr, 'base64url'));
          order.status = 'valid';
          order.certificate = base + '/cert';
          return json(order);
        case '/cert':
          assert.ok(pem);
          downloaded = true;
          return res
            .writeHead(200, { 'Content-Type': 'application/pem-certificate-chain' })
            .end(pem);
        default:
          assert.fail(req.url);
      }
    }

    const { key, cert } = await issue({
      ip,
      accountKey,
      directoryUrl: base + '/directory',
      bind,
      httpPort,
    }).catch((error) => {
      throw failure ?? error;
    });
    if (failure) throw failure;
    assert.ok(downloaded);
    assert.equal(String(cert).trim(), pem.trim());
    const leaf = new X509Certificate(cert);
    assert.equal(leaf.checkIP(ip), ip);
    assert.ok(leaf.checkPrivateKey(createPrivateKey(key)));
    assert.ok(!leaf.checkPrivateKey(createPrivateKey(accountKey)));
  },
);
