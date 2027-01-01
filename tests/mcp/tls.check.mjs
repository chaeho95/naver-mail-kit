import { lifecycle } from '../../src/app/tls/lifecycle.ts';
import { access, store } from '../../src/features/local-mail/index.ts';
import { inspect, verifyChain } from '../../src/shared/api/acme.ts';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { generateKeyPairSync, X509Certificate } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { get } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { checkServerIdentity } from 'node:tls';
import acme from 'acme-client';

const ip = '203.0.113.9'; // 문서용 주소는 인증서와 Host 검사에만 사용한다.
const bind = '127.0.0.1';
const file = 'tls-' + ip + '.json';
const hour = 3600000;
const { staging, production } = acme.directory.letsencrypt;
const fingerprint = (pair) => new X509Certificate(pair.cert).fingerprint256;

function certificates() {
  const cwd = mkdtempSync(join(tmpdir(), 'nmail-ca-'));
  const write = (file, data) => writeFileSync(join(cwd, file), data, { mode: 0o600 });
  const openssl = (...args) =>
    execFileSync('openssl', args, {
      cwd,
      env: { PATH: process.env.PATH, HOME: cwd },
      encoding: 'utf8',
      stdio: 'pipe',
      timeout: 5000,
    });
  function privateKey(name) {
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const key = privateKey.export({ format: 'pem', type: 'pkcs8' });
    write(name + '.key', key);
    return key;
  }
  function leaf(issuer, serial, days) {
    const key = privateKey('leaf');
    openssl('req', '-new', '-key', 'leaf.key', '-subj', '/CN=Test Server', '-out', 'leaf.csr');
    const cert = openssl(
      'x509',
      '-req',
      '-in',
      'leaf.csr',
      '-CA',
      issuer + '.pem',
      '-CAkey',
      issuer + '.key',
      '-set_serial',
      String(serial),
      '-days',
      String(days),
      '-extfile',
      'leaf.ext',
    );
    return { cert, key };
  }
  try {
    write(
      'ca.cnf',
      '[req]\ndistinguished_name=dn\n[dn]\n[root]\nbasicConstraints=critical,CA:TRUE\nkeyUsage=critical,keyCertSign\n',
    );
    write(
      'leaf.ext',
      'basicConstraints=critical,CA:FALSE\nextendedKeyUsage=serverAuth\nsubjectAltName=IP:' +
        ip +
        '\n',
    );
    function root(name) {
      privateKey(name);
      const pem = openssl(
        'req',
        '-new',
        '-x509',
        '-key',
        name + '.key',
        '-days',
        '10',
        '-subj',
        '/CN=' + name,
        '-config',
        'ca.cnf',
        '-extensions',
        'root',
      );
      write(name + '.pem', pem);
      return pem;
    }
    root('staging');
    return {
      ca: root('production'),
      trial: leaf('staging', 1, 6),
      first: leaf('production', 2, 1),
      next: leaf('production', 3, 6),
    };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

const { ca, trial, first, next } = certificates();

function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), 'nmail-tls-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const state = store(dir);
  const clock = { now: Date.now() };
  const calls = [];
  const services = [];
  t.after(() => {
    for (const service of services) service.close();
  });
  function instance(produce = () => first) {
    const service = lifecycle(
      {
        ip,
        bind,
        httpPort: 0,
        httpsPort: 0,
        state,
        token: access(state, ip),
        credentials: null,
        log: () => {},
      },
      {
        now: () => clock.now,
        verify: (pair, address) => verifyChain(pair, address, ca),
        async request({ directoryUrl, accountKey }) {
          calls.push(directoryUrl);
          const name = directoryUrl === staging ? 'staging' : 'production';
          assert.ok(accountKey === state.read('acme-' + name + '.json'));
          return directoryUrl === staging ? trial : produce();
        },
      },
    );
    services.push(service);
    return service;
  }
  return { state, clock, calls, instance };
}

// 매번 새 TCP 연결을 열어 서버가 실제로 제공하는 인증서의 지문을 확인한다.
async function served(server) {
  const req = get({
    hostname: bind,
    port: server.address().port,
    headers: { Host: ip },
    path: '/agent-mcp',
    agent: false,
    servername: '',
    ca,
    rejectUnauthorized: true,
    checkServerIdentity: (_host, peer) => checkServerIdentity(ip, peer),
  });
  req.setTimeout(3000, () => req.destroy(Error('HTTPS_TIMEOUT')));
  const [res] = await once(req, 'response');
  const peer = res.socket.getPeerCertificate();
  res.resume();
  await once(res, 'end');
  assert.equal(res.statusCode, 401);
  assert.match(res.headers['www-authenticate'], /^Bearer /);
  return peer.fingerprint256;
}

test('최초 발급은 시험용과 운영용 계정을 나누고 재시작은 검증된 운영 인증서를 재사용한다', async (t) => {
  const { instance, calls, state } = setup(t);
  const initial = instance();
  const server = await initial.start();
  assert.deepEqual(calls, [staging, production]);
  assert.ok(state.read('acme-staging.json') !== state.read('acme-production.json'));
  assert.equal(fingerprint(state.read(file)), fingerprint(first));
  assert.equal(await served(server), fingerprint(first));
  initial.close();
  const restarted = instance();
  assert.equal(await served(await restarted.start()), fingerprint(first));
  assert.deepEqual(calls, [staging, production]);
});

test('운영 발급에서 시험용 체인이 오면 시작을 거부하고 인증서를 저장하지 않는다', async (t) => {
  const { instance, state, calls } = setup(t);
  await assert.rejects(instance(() => trial).start(), /인증서 발급 또는 검증 실패/);
  assert.deepEqual(calls, [staging, production]);
  assert.equal(state.read(file), undefined);
});

test('갱신 실패 시 1, 2, 4시간을 기다리고 갱신 성공 후 새 연결에 교체한 인증서를 제공한다', async (t) => {
  const { instance, calls, state, clock } = setup(t);
  state.save(file, first);
  const failures = [
    () => {
      throw Error('offline');
    },
    () => trial,
    () => ({ cert: next.cert, key: first.key }),
  ];
  const service = instance(() => (failures.length ? failures.shift()() : next));
  const server = await service.start();
  const { renewAt, end } = inspect(first, ip, clock.now);
  assert.equal(end - renewAt, 12 * hour);
  clock.now = renewAt - 1;
  await service.refresh();
  assert.equal(calls.length, 0);
  clock.now = renewAt;
  for (const [index, delay] of [1, 2, 4].entries()) {
    await Promise.all([service.refresh(), service.refresh()]);
    assert.equal(calls.length, index + 1);
    assert.equal(await served(server), fingerprint(first));
    assert.equal(fingerprint(state.read(file)), fingerprint(first));
    clock.now += delay * hour - 1;
    await service.refresh();
    assert.equal(calls.length, index + 1);
    clock.now++;
  }
  await service.refresh();
  assert.deepEqual(calls, Array(4).fill(production));
  assert.notEqual(fingerprint(first), fingerprint(next));
  assert.equal(await served(server), fingerprint(next));
  assert.equal(fingerprint(state.read(file)), fingerprint(next));
});

test('갱신에 실패한 상태에서 만료 시각이 되면 수신을 중단하고 더 이상 재시도하지 않는다', async (t) => {
  const { instance, state, calls, clock } = setup(t);
  state.save(file, first);
  const service = instance(() => {
    throw Error('offline');
  });
  const server = await service.start();
  const { end } = inspect(first, ip, clock.now);
  clock.now = end - 1;
  await service.refresh();
  assert.equal(await served(server), fingerprint(first));
  const closed = once(server, 'close');
  clock.now = end;
  await service.refresh();
  assert.equal(server.listening, false);
  await closed;
  clock.now += 2 * hour;
  await service.refresh();
  assert.deepEqual(calls, [production]);
});

test('잘못된 IP, 키, 만료 시각 및 신뢰하지 않는 루트를 거절하며 손상된 캐시로 시작하지 않는다', async (t) => {
  const { instance, state, calls, clock } = setup(t);
  const wrongIP = '203.0.113.10';
  const wrongKey = { cert: first.cert, key: next.key };
  const { end } = inspect(first, ip, clock.now);
  assert.throws(() => inspect(first, wrongIP), /CERT_INVALID/);
  assert.throws(() => inspect(first, ip, end), /CERT_INVALID/);
  assert.throws(() => inspect(wrongKey, ip), /CERT_INVALID/);
  await assert.rejects(verifyChain(first, wrongIP, ca), /CERT_IP/);
  await assert.rejects(verifyChain(trial, ip, ca), /unable to verify|unable to get local issuer/i);
  state.save(file, wrongKey);
  await assert.rejects(instance().start(), /CERT_INVALID/);
  state.save(file, trial);
  await assert.rejects(instance().start(), /unable to verify|unable to get local issuer/i);
  assert.deepEqual(calls, []);
});
