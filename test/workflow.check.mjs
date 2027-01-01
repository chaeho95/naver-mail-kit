import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { approvals } from '../src/approval.ts';
import { perform, inspectTarget } from '../src/actions.ts';
import { access, store } from '../src/state.ts';
import { cloudKey, cloudHandler } from '../src/vercel.ts';
import { registerDevice, receive, ticketFor } from '../src/handoff.ts';
const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
const letter = { to: 'test@example.org', subject: '자료 전달', text: '첨부 없는 발송 시험' };
function setup(t) {
  const home = mkdtempSync(join(tmpdir(), 'demo-actions-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const run = (...args) =>
    execFileSync(process.execPath, [cli, ...args], {
      env: { HOME: home },
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  const state = store(join(home, '.nmail-ip'));
  const q = approvals(state, 'demo');
  const execute = (id) => q.execute(id, (a) => perform(state, null, a));
  return { home, run, state, q, execute };
}
const request = async (client, name, args = {}) => {
  const r = await client.callTool({ name, arguments: args });
  assert.ok(!r.isError, r.content[0].text);
  return JSON.parse(r.content[0].text);
};
test(
  'stdio 쓰기 요청은 미리보기만 생성하고 승인 이후 이동, 읽음, 원복과 발송 연습을 적용한다',
  { timeout: 30000 },
  async (t) => {
    const { state, q, execute, home, run } = setup(t);
    const config = JSON.parse(run('config', '--write')).mcpServers['naver-mail'];
    const client = new Client({ name: 'local', version: '1' });
    const call = (name, args) => request(client, name, args);
    try {
      await client.connect(
        new StdioClientTransport({
          command: config.command,
          args: config.args,
          env: { HOME: home },
        }),
      );
      const tools = (await client.listTools()).tools;
      assert.equal(tools.length, 7);
      assert.deepEqual(tools.map((t) => t.name).sort(), config.enabledTools);
      assert.equal(tools.filter((t) => !t.annotations.readOnlyHint).length, 3);
      const [first] = (await call('select_messages')).messages;
      assert.equal(first.seen, false);
      const ref = first.ref;
      assert.match((await call('get_message', { ref })).text, /회의실/);
      const read = await call('prepare_read', { ref, seen: true });
      assert.equal(read.status, 'pending_owner_approval');
      assert.equal((await call('select_messages')).messages[0].seen, false);
      assert.equal((await inspectTarget(state, null, q.get(read.id))).subject, first.subject);
      const undo = await execute(read.id);
      assert.equal((await call('select_messages')).messages[0].seen, true);
      await execute(undo.undoId);
      assert.equal((await call('select_messages')).messages[0].seen, false);
      await assert.rejects(execute(read.id));
      const move = await call('prepare_move', { ref, destination: '업무' });
      const undoMove = await execute(move.id);
      assert.equal((await call('list_folders')).folders[0].messages, 5);
      assert.equal(
        (await call('select_messages', { folder: '업무' })).messages[0].subject,
        first.subject,
      );
      assert.equal(
        (await client.callTool({ name: 'get_message', arguments: { ref } })).isError,
        true,
      );
      await execute(undoMove.undoId);
      assert.equal((await call('list_folders')).folders[0].messages, 6);
      assert.equal((await call('recent_messages')).messages[0].subject, first.subject);
      const draft = await call('prepare_send', letter);
      const pending = run('pending');
      assert.ok(pending.includes(draft.id));
      assert.ok(!pending.includes(letter.to));
      assert.throws(() => run('review', '--id', draft.id), /대화형/);
      assert.deepEqual(q.get(draft.id), { type: 'send', ...letter });
      run('cancel', '--id', draft.id);
      await assert.rejects(execute(draft.id));
      const send = await call('prepare_send', letter);
      assert.deepEqual(await execute(send.id), {});
      assert.equal((await call('select_messages', { folder: 'Sent' })).messages.length, 1);
      await assert.rejects(execute(send.id));
      for (const input of [
        { ...letter, to: 'test@example.org,b@example.org' },
        { ...letter, subject: '제목\nBcc: b@example.org' },
        { ...letter, confirm: true },
      ]) {
        assert.equal(
          (await client.callTool({ name: 'prepare_send', arguments: input })).isError,
          true,
        );
      }
      await assert.rejects(call('approve', { id: send.id }), { code: -32602 });
    } finally {
      await client.close();
    }
  },
);
test('Vercel 요청은 등록한 기기에서 한 번 가져오고 별도 승인 후 한 번만 실행한다', async (t) => {
  const { state, q, execute } = setup(t);
  const secret = randomBytes(32).toString('hex');
  const { hash, token, expires } = cloudKey('', secret);
  registerDevice(state, 'demo', secret, expires);
  const env = {
    VERCEL_ENV: 'production',
    NMAIL_MODE: 'demo',
    NMAIL_HOST: 'fixture.vercel.app',
    NMAIL_KEY_SHA256: hash,
    NMAIL_EXPIRES: expires,
    NMAIL_REVIEW_SECRET: secret,
  };
  const handler = cloudHandler(env);
  const url = 'https://fixture.vercel.app/api/agent-mcp';
  const headers = { authorization: 'Bearer ' + token };
  const client = new Client({ name: 'remote', version: '1' });
  try {
    await client.connect(
      new StreamableHTTPClientTransport(new URL(url), {
        fetch: async (resource, init) => handler(new Request(resource, init)),
        requestInit: { headers },
      }),
    );
    const receipt = await request(client, 'prepare_send', letter);
    assert.equal(receipt.status, 'requires_local_import');
    assert.equal(q.pending().length, 0);
    assert.throws(() => receive(state, 'demo', 'x' + receipt.code, q.propose));
    assert.throws(() => receive(state, randomUUID(), receipt.code, q.propose));
    const id = receive(state, 'demo', receipt.code, q.propose);
    assert.deepEqual(q.get(id), { type: 'send', ...letter });
    assert.throws(() => receive(state, 'demo', receipt.code, q.propose));
    assert.deepEqual(await execute(id), {});
    await assert.rejects(execute(id));
    assert.equal(
      (
        await cloudHandler({ ...env, NMAIL_REVIEW_SECRET: undefined })(
          new Request(url, { headers }),
        )
      ).status,
      401,
    );
  } finally {
    await client.close();
  }
});
test('전달 코드 15분 만료, 기기 키 교체 및 읽기 전용 HTTPS 키의 쓰기 전환 거부', (t) => {
  const { state, q } = setup(t);
  const secret = randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + 3600000).toISOString();
  registerDevice(state, 'demo', secret, expires);
  const code = ticketFor(secret, { type: 'send', ...letter });
  t.mock.method(Date, 'now', () => 0);
  const old = ticketFor(secret, { type: 'send', ...letter });
  Date.now.mock.restore();
  assert.throws(() => receive(state, 'demo', old, q.propose));
  registerDevice(state, 'demo', randomBytes(32).toString('hex'), expires);
  assert.throws(() => receive(state, 'demo', code, q.propose));
  const ro = access(state, '127.0.0.1'),
    rw = access(state, '127.0.0.1', 'demo', true);
  assert.equal(rw.accepts('Bearer ' + ro.rotate()), false);
  assert.equal(ro.accepts('Bearer ' + rw.rotate()), false);
  assert.equal(q.pending().length, 0);
});
