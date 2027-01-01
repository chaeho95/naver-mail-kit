import { credentials, store } from '../../src/features/local-mail/index.ts';
import { Usage } from '../../src/shared/lib/usage.ts';
import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import {
  chmodSync,
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { promisify } from 'node:util';

const stateURL = JSON.stringify(
  new URL('../../src/features/local-mail/index.ts', import.meta.url).href,
);
const profile = { login: 'fixture.account', password: 'sample-private-password', id: randomUUID() };
const review = {
  owner: profile.id,
  secret: randomBytes(32).toString('hex'),
  expires: Date.now() + 60000,
};
const name = 'account.json';
const database = 'approvals-' + profile.id + '.db';
const payload = Buffer.from('SQLite format 3\0synthetic-approval-body').toString('base64');
const examples = {
  [name]: profile,
  'naver-review.json': review,
  'demo-review.json': { ...review, owner: 'demo' },
  'naver-token.json': {
    owner: profile.id,
    ip: '127.0.0.1',
    write: true,
    hash: '1'.repeat(64),
    expires: review.expires,
  },
  'acme-production.json': 'private-production-key',
  'acme-staging.json': 'private-staging-key',
  'tls-203.0.113.5.json': { cert: 'synthetic-certificate', key: 'private-tls-key' },
  'demo-mail.json': [
    {
      folder: 'INBOX',
      uid: 1,
      uidValidity: '1',
      text: 'synthetic-demo-content',
      subject: 'synthetic-demo-subject',
      seen: false,
      receivedAt: '2026-01-01T00:00:00Z',
    },
  ],
};

function fixture(t) {
  const home = mkdtempSync(join(tmpdir(), 'nmail-private-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const dir = join(home, '.nmail-ip');
  mkdirSync(dir, { mode: 0o700 });
  const keyDir = join(home, '.nmail-keys');
  const key = join(keyDir, 'local-v1.key');
  const marker = join(dir, '.local-v1');
  const file = (name) => join(dir, name);
  const write = (name, bytes) => writeFileSync(file(name), bytes, { mode: 0o600 });
  return { home, dir, key, keyDir, marker, file, write };
}
const mode = (file) => statSync(file).mode & 0o7777;

test('계정·인증 키·TLS·합성 데이터·승인 DB는 재시작 후에도 복구되며 저장할 때마다 암호문이 바뀐다', (t) => {
  const { dir, key, keyDir, file } = fixture(t);
  const state = store(dir);
  assert.equal(state.read(name), undefined);
  assert.ok(!existsSync(keyDir));
  assert.deepEqual(readdirSync(dir), []);
  for (const [id, data] of Object.entries({ ...examples, [database]: payload })) {
    state.save(id, data);
    const first = readFileSync(file(id));
    assert.equal(mode(file(id)), 0o600);
    for (const clear of [
      JSON.stringify(data),
      profile.login,
      profile.password,
      profile.id,
      review.secret,
      'private-production-key',
      'private-staging-key',
      'private-tls-key',
      'synthetic-demo-content',
      'synthetic-demo-subject',
      'SQLite format 3',
      'synthetic-approval-body',
      payload,
    ]) {
      assert.equal(first.includes(clear), false);
    }
    assert.deepEqual(store(dir).read(id), data);
    state.save(id, data);
    assert.notDeepEqual(readFileSync(file(id)), first);
    assert.deepEqual(store(dir).read(id), data);
  }
  assert.equal(mode(keyDir), 0o700);
  assert.equal(mode(key), 0o600);
  assert.equal(readFileSync(key).length, 32);
  assert.deepEqual(readdirSync(keyDir), ['local-v1.key']);
  assert.ok(!readdirSync(dir).some((n) => n.startsWith('new-')));
  assert.throws(() => state.save('job-' + randomUUID() + '.json', {}), Usage);
  assert.throws(() => state.save('mail.json', { text: 'private-body' }), Usage);
  assert.throws(() => state.save(name, { ...profile, text: 'private-body' }), Usage);
  assert.throws(() => state.save('approvals-abc.db', payload), Usage);
  assert.throws(() => state.save(database, payload + '!'), Usage);
  assert.equal(state.read(database), payload);
  state.remove(database);
  assert.equal(store(dir).read(database), undefined);
});

test('경로를 바꾼 파일, 손상된 암호문과 평문 덮어쓰기를 거부한다', (t) => {
  const { dir, file, write } = fixture(t);
  const state = store(dir);
  state.save(name, profile);
  const bytes = readFileSync(file(name));
  for (const n of [0, 16, Math.floor(bytes.length / 2), bytes.length - 1]) {
    const corrupt = Buffer.from(bytes);
    corrupt[n] ^= 1;
    write(name, corrupt);
    assert.throws(() => store(dir).read(name), Usage);
  }
  write(name, JSON.stringify(profile));
  assert.throws(() => store(dir).read(name), Usage);
  write(name, bytes);
  assert.deepEqual(credentials(state), profile);
  state.save('naver-review.json', review);
  write('demo-review.json', readFileSync(file('naver-review.json')));
  assert.throws(() => state.read('demo-review.json'), Usage);
  state.save(database, payload);
  write('approvals-demo.db', readFileSync(file(database)));
  assert.throws(() => state.read('approvals-demo.db'), Usage);
  write(database, Buffer.alloc(8 * 1024 * 1024 + 1));
  assert.throws(() => state.read(database), Usage);
  assert.throws(
    () => state.save(database, Buffer.alloc(8 * 1024 * 1024).toString('base64')),
    Usage,
  );
});

test('원본 키가 없거나 바뀌면 다른 파일 저장도 중단하고 새 키를 만들지 않는다', (t) => {
  const { dir, key, keyDir, file, marker } = fixture(t);
  const state = store(dir);
  state.save(name, profile);
  const initial = readFileSync(file(name));
  const original = readFileSync(key);
  const refuse = () => {
    assert.throws(() => state.read(name), Usage);
    assert.throws(() => store(dir).save('naver-review.json', review), Usage);
    assert.deepEqual(readFileSync(file(name)), initial);
    assert.ok(!existsSync(file('naver-review.json')));
  };
  writeFileSync(key, randomBytes(32));
  refuse();
  writeFileSync(key, 'short');
  refuse();
  rmSync(key);
  refuse();
  assert.ok(!existsSync(key));
  rmSync(keyDir, { recursive: true });
  refuse();
  assert.ok(!existsSync(keyDir));
  rmSync(marker);
  assert.throws(() => store(dir), Usage);
  assert.ok(!existsSync(keyDir));
  mkdirSync(keyDir, { mode: 0o700 });
  writeFileSync(key, original, { mode: 0o600 });
  assert.deepEqual(credentials(store(dir)), profile);
});

test('키 폴더와 파일 권한, 심볼릭 링크, 하드 링크를 확인하고 임시 저장소를 격리한다', (t) => {
  const { dir, key, keyDir, home } = fixture(t);
  const state = store(dir);
  state.save(name, profile);
  const deny = () => {
    assert.throws(() => state.read(name), Usage);
    assert.throws(() => state.save(name, profile), Usage);
  };
  chmodSync(keyDir, 0o755);
  deny();
  chmodSync(keyDir, 0o700);
  chmodSync(key, 0o640);
  deny();
  chmodSync(key, 0o600);
  const other = join(home, 'other');
  linkSync(key, other);
  deny();
  rmSync(key);
  symlinkSync(other, key);
  deny();
  rmSync(keyDir, { recursive: true });
  symlinkSync(home, keyDir);
  deny();
  const separate = join(home, 'isolated-fixture');
  store(separate).save(name, profile);
  assert.equal(mode(join(separate, '.nmail-keys', 'local-v1.key')), 0o600);
  assert.deepEqual(credentials(store(separate)), profile);
});

test('첫 실행에서 이전 설정 전체를 검사한 뒤 한 번만 옮기고 암호화되지 않은 DB는 거부한다', (t) => {
  const { dir, keyDir, file, write } = fixture(t);
  for (const [id, data] of Object.entries(examples)) write(id, JSON.stringify(data));
  write(database, JSON.stringify(payload));
  assert.throws(() => store(dir), Usage);
  assert.equal(readFileSync(file(name), 'utf8'), JSON.stringify(profile));
  assert.ok(!existsSync(keyDir));
  rmSync(file(database));
  write('acme-staging.json', 'malformed-private-key');
  assert.throws(
    () => store(dir),
    (e) => e instanceof Usage && !e.message.includes('malformed-private-key'),
  );
  assert.equal(readFileSync(file(name), 'utf8'), JSON.stringify(profile));
  write('acme-staging.json', JSON.stringify(examples['acme-staging.json']));
  chmodSync(file(name), 0o644);
  assert.throws(() => store(dir), Usage);
  chmodSync(file(name), 0o600);
  const migrated = store(dir);
  for (const [id, data] of Object.entries(examples)) {
    const encrypted = readFileSync(file(id));
    assert.ok(!encrypted.includes(JSON.stringify(data)));
    assert.deepEqual(migrated.read(id), data);
    assert.deepEqual(store(dir).read(id), data);
    assert.deepEqual(readFileSync(file(id)), encrypted);
  }
  write('naver-review.json', JSON.stringify(review));
  assert.throws(() => store(dir).read('naver-review.json'), Usage);
});

test('강제 종료로 잠금이 풀리고 이미 암호화한 파일은 같은 키로 검증한 뒤 변환을 이어 간다', (t) => {
  const { dir, home, key, marker, file, write } = fixture(t);
  store(dir).save(name, profile);
  const before = readFileSync(key);
  rmSync(marker);
  write('naver-review.json', JSON.stringify(review));
  const lock = file('local-migration.lock');
  const source =
    'import { withFileLock } from ' +
    stateURL +
    '; withFileLock(process.argv[1], () => process.exit(33))';
  const child = spawnSync(process.execPath, ['--input-type=module', '--eval', source, lock], {
    env: { HOME: home },
  });
  assert.equal(child.status, 33);
  assert.equal(statSync(lock).size, 0);
  const state = store(dir);
  assert.deepEqual(state.read(name), profile);
  assert.deepEqual(state.read('naver-review.json'), review);
  assert.deepEqual(readFileSync(key), before);
  assert.ok(!readFileSync(file('naver-review.json')).includes(review.secret));
});

test(
  '여러 프로세스가 같은 새 홈에서 동시에 처음 실행해도 하나의 키로 읽는다',
  { timeout: 15000 },
  async (t) => {
    const { dir, home, keyDir } = fixture(t);
    const source =
      'import { store } from ' +
      stateURL +
      '; store().save(process.argv[1], {cert: "synthetic-cert", key: process.argv[1]})';
    const files = [1, 2, 3, 4].map((n) => 'tls-203.0.113.' + n + '.json');
    await Promise.all(
      files.map((file) =>
        promisify(execFile)(process.execPath, ['--input-type=module', '--eval', source, file], {
          env: { HOME: home },
        }),
      ),
    );
    const state = store(dir);
    assert.deepEqual(readdirSync(keyDir), ['local-v1.key']);
    for (const file of files)
      assert.deepEqual(state.read(file), { cert: 'synthetic-cert', key: file });
  },
);
