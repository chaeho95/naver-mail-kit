import {
  approvals,
  receive,
  registerDevice,
  ticketFor,
  store,
} from '../../src/features/local-mail/index.ts';
import { Usage } from '../../src/shared/lib/usage.ts';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

const at = (minute) => 1_800_000_000_000 + minute * 60_000;
const database = 'approvals-demo.db';
const header = 'SQLite format 3\0';
const first = {
  type: 'send',
  to: 'first@example.org',
  subject: '재시작 시험용 첫 요청',
  text: 'Synthetic body for the earlier request.',
};
const second = {
  type: 'send',
  to: 'second@example.org',
  subject: '재시작 시험용 다음 요청',
  text: 'Synthetic body for the later request.',
};

// 매 단계마다 새 프로세스에서 기본 HOME 경로로 열고, 메일 실행은 모의 함수로 한정한다.
async function worker({ minute, op, id, code, action }) {
  Date.now = () => at(minute);
  const state = store();
  const queue = approvals(state, 'demo');
  const accept = () =>
    receive(state, 'demo', code, (item, expiresAt) => queue.propose(item, expiresAt));
  switch (op) {
    case 'propose':
      return queue.propose(action);
    case 'issue': {
      const secret = randomBytes(32).toString('hex');
      registerDevice(state, 'demo', secret, new Date(at(60)).toISOString());
      return ticketFor(secret, first);
    }
    case 'import':
      return accept();
    case 'replay':
      assert.throws(accept, { message: 'TICKET' });
      return queue.pending();
    case 'pending':
      return queue.pending();
    case 'execute': {
      const calls = [];
      await queue.execute(id, async (item) => {
        calls.push(item);
      });
      return calls;
    }
    case 'tampered':
    case 'unavailable': {
      let calls = 0;
      await assert.rejects(
        queue.execute(id, async () => {
          calls++;
        }),
        Usage,
      );
      assert.equal(calls, 0);
      assert.throws(() => queue.get(id), Usage);
      if (op === 'tampered') {
        assert.throws(() => queue.pending(), Usage);
        assert.throws(() => queue.propose(second), Usage);
        return null;
      }
      return queue.pending();
    }
    default:
      throw Error('Unknown restart test operation');
  }
}

function fixture(t) {
  const home = mkdtempSync(join(tmpdir(), 'restart-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const dir = join(home, '.nmail-ip');
  const path = join(dir, database);
  function run(minute, op, input = {}) {
    const result = execFileSync(process.execPath, [import.meta.filename, '--restart-worker'], {
      cwd: home,
      env: { HOME: home },
      input: JSON.stringify({ minute, op, ...input }),
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout: 15_000,
    });
    return JSON.parse(result);
  }
  function inspect(expected, removed = []) {
    const sensitive = [header, 'U1FMaXRlIGZvcm1hdCAz', ...removed];
    for (const { id, action } of expected)
      sensitive.push(id, action.to, action.subject, action.text);
    assert.equal(statSync(path).mode & 0o777, 0o600);
    assert.equal(statSync(join(dir, 'approvals.lock')).size, 0);
    for (const entry of readdirSync(home, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const raw = readFileSync(join(entry.parentPath, entry.name));
      for (const value of sensitive)
        assert.ok(!raw.includes(value), '평문 자료가 디스크에 남았습니다.');
    }
    // 큐 API와 별개로 복호화한 직렬화 바이트와 실제 SQLite 행을 확인한다.
    const bytes = Buffer.from(store(dir).read(database), 'base64');
    const db = new DatabaseSync(':memory:', { defensive: true });
    try {
      assert.ok(bytes.subarray(0, header.length).equals(Buffer.from(header)));
      for (const value of removed) assert.ok(!bytes.includes(value));
      db.deserialize(bytes);
      assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
      const rows = db.prepare('SELECT id, created, entry FROM pending ORDER BY created').all();
      assert.deepEqual(
        rows.map(({ id, created, entry }) => ({ id, created, data: JSON.parse(entry) })),
        expected.map(({ id, created, action }) => ({
          id,
          created,
          data: { id, created, action, owner: 'demo' },
        })),
      );
    } finally {
      bytes.fill(0);
      db.close();
    }
  }
  return { path, run, inspect };
}

if (process.argv[2] === '--restart-worker') {
  process.stdout.write(JSON.stringify(await worker(JSON.parse(readFileSync(0, 'utf8')))));
} else {
  test('10분 뒤 재시작해 대기 요청을 복구하고 한 번 실행하면 다시 승인할 수 없다', (t) => {
    const { run, path, inspect } = fixture(t);
    const id = run(0, 'propose', { action: first });
    inspect([{ id, created: at(0), action: first }]);
    assert.deepEqual(run(10, 'pending'), [{ id, action: first, expiresAt: at(15) }]);
    assert.deepEqual(run(10, 'execute', { id }), [first]);
    assert.ok(!existsSync(path));
    assert.deepEqual(run(10, 'unavailable', { id }), []);
  });

  test('프로세스가 꺼진 동안 만료된 요청은 재시작 직후 바로 실행해도 거부하고 삭제한다', (t) => {
    const { run, path } = fixture(t);
    const id = run(0, 'propose', { action: first });
    assert.ok(existsSync(path));
    assert.deepEqual(run(15, 'unavailable', { id }), []);
    assert.ok(!existsSync(path));
  });

  test('Vercel에서 발급 10분 뒤 가져와도 15분에 해당 행만 삭제하고 나중 요청은 유지한다', (t) => {
    const { run, path, inspect } = fixture(t);
    const code = run(0, 'issue');
    const id = run(10, 'import', { code });
    assert.deepEqual(run(10, 'replay', { code }), [{ id, action: first, expiresAt: at(15) }]);
    const later = run(10, 'propose', { action: second });
    const keep = { id: later, created: at(10), action: second };
    inspect([{ id, created: at(0), action: first }, keep], [code]);
    assert.deepEqual(run(15, 'unavailable', { id }), [
      { id: later, action: second, expiresAt: at(25) },
    ]);
    inspect([keep], [id, first.to, first.subject, first.text, code]);
    assert.deepEqual(run(25, 'unavailable', { id: later }), []);
    assert.ok(!existsSync(path));
  });

  test('재시작할 때 손상된 암호문을 발견하면 조회, 실행과 덮어쓰기를 차단한다', (t) => {
    const { run, path } = fixture(t);
    const id = run(0, 'propose', { action: first });
    const bytes = readFileSync(path);
    bytes[Math.floor(bytes.length / 2)] ^= 1;
    writeFileSync(path, bytes);
    assert.equal(run(10, 'tampered', { id }), null);
    assert.ok(readFileSync(path).equals(bytes));
  });
}
