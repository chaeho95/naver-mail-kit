import { mailServer } from '../../src/app/mcp/server.ts';
import {
  approvals,
  clearPolicy,
  readPolicy,
  reserve,
  setPolicy,
  store,
} from '../../src/features/local-mail/index.ts';
import { Usage } from '../../src/shared/lib/usage.ts';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { InMemoryTransport } from '@modelcontextprotocol/server';

const cli = fileURLToPath(new URL('../../src/cli.ts', import.meta.url));
const letter = { to: 'owner@example.org', subject: '연습 발송', text: '자동 승인 연습만 합니다.' };
const rules = {
  owner: 'demo',
  moves: [{ from: 'INBOX', to: '업무' }],
  read: ['INBOX'],
  recipients: [letter.to],
};
const send = { type: 'send', ...letter };
const request = { ...letter, autoApprove: true };
function fixture(t) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'nmail-policy-')));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  return { home, state: store(join(home, '.nmail-ip')) };
}

async function call(client, name, args) {
  const result = await client.callTool({ name, arguments: args });
  assert.ok(!result.isError, result.content[0].text);
  const data = JSON.parse(result.content[0].text);
  assert.equal(data.mode, 'demo');
  return data;
}

async function open(home) {
  const client = new Client({ name: 'policy-test', version: '1' });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [cli, 'stdio', '--write'],
      cwd: home,
      env: { HOME: home, USERPROFILE: home },
      stderr: 'pipe',
    }),
  );
  return client;
}

test(
  'MCP는 사전 등록한 작업과 명시적인 실행 요청이 모두 있어야 이동, 읽음과 발송을 실행한다',
  { timeout: 30000 },
  async (t) => {
    const { state, home } = fixture(t);
    const client = await open(home);
    const run = (name, args) => call(client, name, args);
    const list = async (folder) => (await run('select_messages', { folder })).messages;
    const manual = async (name, args) => {
      const result = await run(name, args);
      assert.equal(result.status, 'pending_owner_approval');
      return result.id;
    };
    try {
      const { tools } = await client.listTools();
      assert.deepEqual(
        tools
          .filter((tool) => !tool.annotations.readOnlyHint)
          .map((tool) => tool.name)
          .sort(),
        ['prepare_move', 'prepare_read', 'prepare_send'],
      );
      for (const tool of tools.filter((tool) => tool.name.startsWith('prepare_'))) {
        assert.equal(tool.annotations.destructiveHint, true);
        assert.equal(tool.inputSchema.properties.autoApprove.type, 'boolean');
      }
      await assert.rejects(client.callTool({ name: 'set_policy', arguments: rules }), {
        code: -32602,
      });
      const pending = await manual('prepare_send', request);
      setPolicy(state, rules, null);
      const first = (await list('INBOX'))[0];
      const work = (await list('업무'))[0];
      const ref = first.ref;
      await manual('prepare_send', letter);
      await manual('prepare_send', { ...letter, autoApprove: false });
      await manual('prepare_send', { ...request, to: 'Owner@example.org' });
      await manual('prepare_send', { ...request, to: 'owner@sub.example.org' });
      await manual('prepare_move', { ref, destination: 'Sent', autoApprove: true });
      await manual('prepare_move', { ref: work.ref, destination: 'INBOX', autoApprove: true });
      await manual('prepare_read', { ref: work.ref, seen: false, autoApprove: true });
      for (const args of [
        { ...request, autoApprove: 'true' },
        { ...request, policy: rules },
        { ...request, to: 'owner@example.org,b@example.org' },
      ]) {
        assert.equal(
          (await client.callTool({ name: 'prepare_send', arguments: args })).isError,
          true,
        );
      }
      assert.deepEqual(await list('Sent'), []);
      assert.deepEqual((await list('업무'))[0], work);
      const read = await run('prepare_read', { ref, seen: true, autoApprove: true });
      assert.equal(read.status, 'auto_executed');
      assert.equal((await list('INBOX'))[0].seen, true);
      const queue = approvals(state, 'demo');
      assert.deepEqual(queue.get(read.undoId), { type: 'read', ref, seen: false });
      const move = await run('prepare_move', { ref, destination: '업무', autoApprove: true });
      assert.equal(move.status, 'auto_executed');
      const moved = (await list('업무'))[0];
      assert.equal(moved.subject, first.subject);
      assert.deepEqual(queue.get(move.undoId), {
        type: 'move',
        ref: moved.ref,
        destination: 'INBOX',
      });
      const sent = await run('prepare_send', request);
      assert.equal(sent.status, 'auto_executed');
      assert.equal(sent.delivery, 'simulated');
      assert.equal((await list('Sent')).length, 1);
      assert.deepEqual(queue.get(pending), send);
      clearPolicy(state, 'demo', rules);
      await manual('prepare_send', { ...request, subject: '추가 연습' });
      assert.equal((await list('Sent')).length, 1);
    } finally {
      await client.close();
    }
  },
);

test(
  '두 MCP 프로세스에서 동시에 요청해도 한 번만 시도하며 재시작해도 중복을 차단한다',
  { timeout: 30000 },
  async (t) => {
    const { state, home } = fixture(t);
    setPolicy(state, rules);
    const clients = [];
    try {
      clients.push(await open(home));
      clients.push(await open(home));
      const results = await Promise.all(
        clients.map((client) => call(client, 'prepare_send', request)),
      );
      assert.deepEqual(results.map((r) => r.status).sort(), ['auto_executed', 'duplicate_blocked']);
    } finally {
      await Promise.all(clients.map((c) => c.close()));
    }
    const client = await open(home);
    try {
      assert.equal((await call(client, 'prepare_send', request)).status, 'duplicate_blocked');
      assert.equal((await call(client, 'select_messages', { folder: 'Sent' })).messages.length, 1);
      const stale = {
        ref: { folder: 'INBOX', uid: 9876, uidValidity: '1' },
        seen: true,
        autoApprove: true,
      };
      assert.equal((await call(client, 'prepare_read', stale)).status, 'result_unknown');
      assert.equal((await call(client, 'prepare_read', stale)).status, 'duplicate_blocked');
      for (const file of ['demo-policy.json', 'demo-claims.json']) {
        const path = state.path(file);
        const bytes = readFileSync(path);
        for (const value of Object.values(letter)) assert.equal(bytes.includes(value), false);
        const corrupted = Buffer.from(bytes);
        corrupted[corrupted.length - 1] ^= 1;
        writeFileSync(path, corrupted);
        assert.equal(
          (
            await client.callTool({
              name: 'prepare_send',
              arguments: { ...request, subject: '수정된 연습' },
            })
          ).isError,
          true,
        );
        writeFileSync(path, bytes);
      }
      assert.equal((await call(client, 'select_messages', { folder: 'Sent' })).messages.length, 1);
    } finally {
      await client.close();
    }
  },
);

test('서버리스 MCP에서는 autoApprove를 요청해도 암호화된 전달 코드만 받는다', async () => {
  const server = mailServer(null, { secret: randomBytes(32).toString('hex') });
  const client = new Client({ name: 'cloud-test', version: '1' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  try {
    await server.connect(a);
    await client.connect(b);
    const result = await call(client, 'prepare_send', request);
    assert.equal(result.status, 'requires_local_import');
    assert.ok(result.code);
    assert.ok(!JSON.stringify(result).includes(letter.to));
  } finally {
    await client.close();
    await server.close();
  }
});

test('설정 편집 중 저장, 삭제 또는 계정 전환 시 이전 값으로 덮어쓸 수 없다', (t) => {
  const { state } = fixture(t);
  const account = { id: randomUUID(), login: 'fixture', password: randomUUID() };
  state.save('account.json', account);
  const live = { ...rules, owner: account.id };
  const newer = { ...live, recipients: [] };
  setPolicy(state, live, null);
  assert.equal(reserve(state, 'demo', send), 'manual');
  assert.throws(() => setPolicy(state, newer, null), Usage);
  setPolicy(state, newer, structuredClone(live));
  assert.throws(() => clearPolicy(state, account.id, live), Usage);
  assert.throws(() => setPolicy(state, live, live), Usage);
  assert.deepEqual(readPolicy(state, account.id), newer);
  clearPolicy(state, account.id, newer);
  assert.throws(() => setPolicy(state, live, newer), Usage);
  setPolicy(state, live, null);
  const next = randomUUID();
  state.save('account.json', { ...account, id: next });
  assert.throws(() => reserve(state, account.id, send), Usage);
  assert.throws(() => reserve(state, next, send), Usage);
  assert.throws(() => clearPolicy(state, account.id), Usage);
  assert.throws(() => setPolicy(state, live), Usage);
});

test('중복 판정은 최초 시도에서 15분 동안만 유지되고 시계가 뒤로 가면 거부한다', (t) => {
  const { state } = fixture(t);
  setPolicy(state, rules);
  const start = Date.now();
  let offset = 0;
  t.mock.method(Date, 'now', () => start + offset);
  assert.equal(reserve(state, 'demo', send), 'allowed');
  offset = -1;
  assert.throws(() => reserve(state, 'demo', send), Usage);
  offset = 899999;
  assert.equal(reserve(state, 'demo', send), 'duplicate');
  offset = 900000;
  assert.equal(reserve(state, 'demo', send), 'allowed');
});

test('최초 실행 때 평문 규칙과 평문 중복 기록을 가져오지 않는다', (t) => {
  for (const [name, plain] of [
    ['demo-policy.json', rules],
    ['demo-claims.json', { owner: 'demo', entries: [] }],
  ]) {
    const { home, state } = fixture(t);
    writeFileSync(state.path(name), JSON.stringify(plain), { mode: 0o600 });
    assert.throws(() => store(join(home, '.nmail-ip')), Usage);
  }
});

test('최근 500건이 모두 유효하면 기록을 덮어쓰지 않고 새 요청만 직접 승인으로 전환한다', (t) => {
  const { state } = fixture(t);
  setPolicy(state, rules);
  const created = Date.now();
  const entries = Array.from({ length: 500 }, (_, i) => ({
    hash: i.toString(16).padStart(64, '0'),
    created,
  }));
  state.save('demo-claims.json', { owner: 'demo', entries });
  assert.equal(reserve(state, 'demo', send), 'manual');
  assert.deepEqual(state.read('demo-claims.json'), { owner: 'demo', entries });
});
