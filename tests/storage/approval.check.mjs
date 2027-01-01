import { store, approvals, resumeApprovals } from '../../src/features/local-mail/index.ts';
import { Usage } from '../../src/shared/lib/usage.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import {
  mkdirSync,
  existsSync,
  readFileSync,
  chmodSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ref = { folder: 'INBOX', uidValidity: '123', uid: 45 };
const read = { type: 'read', ref, seen: true };
const move = { type: 'move', ref, destination: '프로젝트' };
const send = {
  type: 'send',
  to: 'recipient@example.com',
  subject: '테스트',
  text: '합성 문장\n두 번째 줄',
};

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'approval-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const open = (id = 'demo') => approvals(store(dir), id);
  const files = () =>
    readdirSync(dir, { recursive: true })
      .filter((f) => f.endsWith('.db'))
      .map((f) => join(dir, f));
  return { dir, queue: open(), open, files };
}

test('계정별 대기열은 재시작해도 서로 분리되고 DB는 소유자만 읽을 수 있다', async (t) => {
  const { queue, open, files } = fixture(t);
  const owner = randomUUID();
  const user = open(owner);
  const input = { ...send };
  const id = user.propose(input);
  input.text = '변경';
  user.get(id).text = '수정';
  assert.deepEqual(
    open(owner)
      .pending()
      .map(({ id, action }) => ({ id, action })),
    [{ id, action: send }],
  );
  assert.equal(files().length, 1);
  assert.equal(statSync(files()[0]).mode & 0o777, 0o600);
  for (const other of [queue, open(randomUUID())]) {
    assert.deepEqual(other.pending(), []);
    assert.throws(() => other.get(id), Usage);
    assert.throws(() => other.cancel(id), Usage);
    await assert.rejects(
      other.execute(id, async () => assert.fail()),
      Usage,
    );
  }
  assert.throws(() => open('../demo'), Usage);
  user.cancel(id);
  assert.deepEqual(files(), []);
  assert.throws(() => user.get(id), Usage);
  const next = user.propose(move);
  assert.throws(() => user.cancel(id), Usage);
  assert.deepEqual(user.get(next), move);
});

test('허용된 메일 작업과 올바른 UID, 수신 주소, 제목, 본문만 저장한다', (t) => {
  const { queue, files } = fixture(t);
  for (const action of [
    null,
    { type: 'delete', ref },
    { ...read, seen: 'yes' },
    { ...read, ref: { ...ref, uid: 0 } },
    { ...move, ref: { ...ref, uid: 4294967296 } },
    { ...move, ref: { ...ref, uidValidity: '0' } },
    { ...move, ref: { ...ref, uidValidity: '4294967296' } },
    { ...move, ref: { ...ref, folder: '\n' } },
    { ...move, destination: 'INBOX' },
    { ...send, to: 'one@example.com,two@example.com' },
    { ...send, to: 'x@example.com\r\nCc: y@example.com' },
    { ...send, subject: 'x\r\nBcc: a@example.com' },
    { ...send, text: '\x1b[33m' },
    { ...send, text: ' '.repeat(10) },
    { ...send, text: 'x'.repeat(4001) },
    { ...send, subject: 'x'.repeat(121) },
    { ...send, bcc: 'sample@example.com' },
  ])
    assert.throws(() => queue.propose(action), Usage);
  assert.deepEqual(files(), []);
});

test('15분이 지나면 요청을 제거하고 만료 전까지 계정별로 최대 50건만 저장한다', async (t) => {
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const { queue, open, files } = fixture(t);
  const id = queue.propose(send);
  for (let i = 1; i < 50; i++) queue.propose(read);
  assert.throws(() => queue.propose(move), /50/);
  const other = open(randomUUID());
  other.propose(send);
  assert.equal(files().length, 2);
  now += 900000 - 1;
  assert.deepEqual(queue.get(id), send);
  now += 1;
  await assert.rejects(
    queue.execute(id, async () => assert.fail()),
    /만료/,
  );
  assert.deepEqual(queue.pending(), []);
  assert.deepEqual(other.pending(), []);
  assert.deepEqual(files(), []);
  assert.ok(queue.propose(move));
});

test('되돌리기 역시 새로운 승인 요청이며 원래 ID는 즉시 소비한다', async (t) => {
  const { queue, open } = fixture(t);
  const id = queue.propose(move);
  const reverse = {
    type: 'move',
    ref: { folder: move.destination, uidValidity: '200', uid: 301 },
    destination: 'INBOX',
  };
  const actions = [];
  const { undoId } = await queue.execute(id, async (action) => {
    actions.push(action);
    assert.throws(() => open().get(id), Usage);
    return reverse;
  });
  assert.ok(undoId);
  assert.notEqual(id, undoId);
  assert.deepEqual(actions, [move]);
  assert.deepEqual(
    open()
      .pending()
      .map(({ id, action }) => ({ id, action })),
    [{ id: undoId, action: reverse }],
  );
  assert.deepEqual(
    await open().execute(undoId, async (action) => {
      actions.push(action);
    }),
    {},
  );
  assert.deepEqual(actions, [move, reverse]);
  assert.deepEqual(queue.pending(), []);
});

test('전송 결과가 불분명해도 예외 원문을 감추고 재시작 후 중복 실행을 거부한다', async (t) => {
  const { queue, open, files } = fixture(t);
  const id = queue.propose(send);
  let calls = 0;
  const perform = async (action) => {
    calls++;
    throw new Error(action.text);
  };
  await assert.rejects(queue.execute(id, perform), (error) => {
    assert.ok(error instanceof Usage);
    assert.ok(!error.message.includes(send.text));
    return true;
  });
  await assert.rejects(open().execute(id, perform), /처리/);
  assert.equal(calls, 1);
  assert.deepEqual(files(), []);
});

test('권한이 잘못되거나 손상된 요청은 실행하거나 오류에 내용을 표시하지 않는다', async (t) => {
  const { queue, files } = fixture(t);
  const id = queue.propose(send);
  const [file] = files();
  let calls = 0;
  const perform = async () => {
    calls++;
  };
  chmodSync(file, 0o644);
  await assert.rejects(queue.execute(id, perform), Usage);
  chmodSync(file, 0o600);
  writeFileSync(file, 'malformed-private-body');
  await assert.rejects(
    queue.execute(id, perform),
    (error) => error instanceof Usage && !error.message.includes('private-body'),
  );
  assert.equal(calls, 0);
});

test(
  '별도 프로세스가 동시에 승인하고 실행 도중 종료돼도 한 번만 처리한다',
  { timeout: 15000 },
  async (t) => {
    const { queue, dir, open } = fixture(t);
    const id = queue.propose(send);
    const source = [
      'import { approvals } from ' +
        JSON.stringify(new URL('../../src/features/local-mail/index.ts', import.meta.url).href),
      'import { Usage } from ' +
        JSON.stringify(new URL('../../src/shared/lib/usage.ts', import.meta.url).href),
      'import { store } from ' +
        JSON.stringify(new URL('../../src/features/local-mail/index.ts', import.meta.url).href),
      'const queue = approvals(store(process.cwd()),"demo")',
      'process.stdout.write("ready")',
      'for await (const _ of process.stdin) break',
      'try { await queue.execute(process.argv[1], async () => process.exit(31)) }',
      'catch (e) { if (!(e instanceof Usage)) process.exit(32) }',
    ].join('\n');
    const children = Array.from({ length: 4 }, () =>
      spawn(process.execPath, ['--input-type=module', '--eval', source, id], {
        cwd: dir,
        env: { HOME: dir },
      }),
    );
    t.after(() => {
      for (const child of children) if (child.exitCode === null) child.kill();
    });
    const done = children.map((child) => once(child, 'exit'));
    await Promise.all(children.map((child) => once(child.stdout, 'data')));
    for (const child of children) child.stdin.end('go');
    const codes = (await Promise.all(done)).map(([exit]) => exit).sort();
    assert.deepEqual(codes, [0, 0, 0, 31]);
    assert.deepEqual(open().pending(), []);
    await assert.rejects(
      open().execute(id, async () => assert.fail()),
      /처리/,
    );
  },
);

test('구버전 대기 요청은 암호화 후에만 옛 파일을 지우고 최초 생성 시각을 유지한다', (t) => {
  const { dir, queue, files } = fixture(t);
  const root = join(dir, 'approvals-demo', 'slot-0');
  mkdirSync(root, { mode: 0o700, recursive: true });
  const created = Date.now() - 600000;
  const id = randomUUID();
  const name = join(root, 'job-' + id + '.json');
  writeFileSync(name, JSON.stringify({ id, created, owner: 'demo', action: send }), {
    mode: 0o600,
  });
  // Simulate an interruption before writing the encrypted snapshot.
  const failing = approvals(
    {
      ...store(dir),
      save() {
        throw Error('SIMULATED');
      },
    },
    'demo',
  );
  assert.throws(() => failing.pending(), Usage);
  assert.ok(existsSync(name));
  resumeApprovals(store(dir));
  assert.deepEqual(queue.pending(), [{ id, action: send, expiresAt: created + 900000 }]);
  assert.equal(existsSync(name), false);
  assert.equal(files().length, 1);
  assert.ok(!readFileSync(files()[0]).includes(send.subject));
  queue.cancel(id);
  assert.equal(files().length, 0);
});

test('열어 둔 앱은 새 요청이나 조회가 없어도 15분에 마지막 DB를 정리한다', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: Date.now() });
  const { queue, files } = fixture(t);
  queue.propose(send);
  t.mock.timers.tick(899999);
  assert.equal(files().length, 1);
  t.mock.timers.tick(1);
  assert.equal(files().length, 0);
});
