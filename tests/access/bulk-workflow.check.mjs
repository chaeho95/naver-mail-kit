import assert from 'node:assert/strict';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { ImapFlow } from 'imapflow';
import { test } from 'node:test';
import { cloudHandler } from '../../src/app/http/agent.ts';
import { webHandler } from '../../src/app/http/owner.ts';
import { organize } from '../../src/features/organize-mail/index.ts';
import { fixture, scope, origin, resource } from './oauth-fixture.mjs';

test('가이드에 적은 일상 조회의 모의 Redis 명령 수가 일치한다', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2027, 0, 2, 12) });
  const { ctx, session, allow, exchange } = await fixture({ scope });
  const { code, id } = await allow();
  const { access_token } = await (await exchange(code)).json();
  const env = { NMAIL_AUTH: 'builtin' };
  const mcp = cloudHandler(env, ctx);
  const web = webHandler(env, ctx);
  const send = async (handler, path, headers, body) => {
    const response = await handler(
      new Request(origin + path, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: JSON.stringify(body),
      }),
    );
    assert.equal(response.status, 200);
  };
  const request = () =>
    send(
      mcp,
      '/api/agent-mcp',
      {
        accept: 'application/json, text/event-stream',
        authorization: 'Bearer ' + access_token,
        'mcp-protocol-version': '2025-06-18',
      },
      { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} },
    );
  const dashboard = async () => {
    for (const action of ['status', 'connections', 'pending'])
      await send(
        web,
        '/api/owner',
        { origin, cookie: '__Host-nmail-owner=' + session },
        { action },
      );
  };
  const page = async () => ({
    messages: [{ uid: 1, uidValidity: '1', subject: '배송 안내', sender: '', seen: false }],
    next: null,
  });
  const commands = async (run) => {
    const before = (await ctx.vault.usage()).commands;
    await run();
    // Exclude the usage query itself from the workload.
    return (await ctx.vault.usage()).commands - before - 2;
  };
  t.mock.timers.tick(60_000);
  assert.equal(await commands(request), 5);
  const regular = await commands(request);
  assert.equal(regular, 4);
  assert.equal(regular + (await commands(() => organize(ctx, id, {}, page))), 16);
  assert.equal(await commands(dashboard), 14);
});

test('OAuth와 MCP로 10,100통을 정리할 때 허용한 1만 통까지만 자동 이동하고 나머지는 직접 승인한다', async (t) => {
  const inbox = Array.from({ length: 10100 }, (_, i) => 3 * i + 1);
  const expected = inbox.toReversed();
  const moved = [];
  const subject = '업무 회의 안내';
  const row = (uid, seq) => ({
    uid,
    seq,
    flags: new Set(),
    envelope: { subject, from: [{ address: 'worker@example.org' }] },
  });
  // IMAP 경계만 대체한다. 이동 후 바뀌는 순번과 사라진 UID를 그대로 반영한다.
  const imap = {
    async connect() {
      this.capabilities.set('MOVE', true);
    },
    async mailboxOpen(path, { readOnly }) {
      assert.equal(path, 'INBOX');
      return { path, readOnly, uidValidity: 72n, exists: inbox.length };
    },
    async fetchAll(range, query, options) {
      assert.equal(query.source, undefined);
      assert.equal(query.bodyParts, undefined);
      if (options?.uid)
        return range
          .filter((uid) => inbox.includes(uid))
          .map((uid) => row(uid, inbox.indexOf(uid) + 1));
      const [first, last] = range.split(':').map(Number);
      return inbox.slice(first - 1, last).map((uid, i) => row(uid, first + i));
    },
    async fetchOne(id, query, options) {
      const index = options?.uid ? inbox.indexOf(id) : id - 1;
      return inbox[index] ? row(inbox[index], index + 1) : false;
    },
    async messageMove(uids, destination, options) {
      assert.equal(destination, '보관');
      assert.equal(options.uid, true);
      assert.deepEqual(uids, inbox.slice(-100).reverse());
      moved.push(...inbox.splice(-100).reverse());
      return { uidValidity: 100n, uidMap: new Map(uids.map((uid) => [uid, uid + 10])) };
    },
    async logout() {},
    close() {},
  };
  for (const [method, fn] of Object.entries(imap)) t.mock.method(ImapFlow.prototype, method, fn);

  const { ctx, session, allow, exchange } = await fixture({ scope });
  const { code, id } = await allow(true);
  const token = await (await exchange(code)).json();
  assert.equal(token.scope, scope);
  const env = { NMAIL_AUTH: 'builtin' };
  const web = webHandler(env, ctx);
  const mcp = cloudHandler(env, ctx);
  const owner = async (action, data = {}) => {
    const response = await web(
      new Request(origin + '/api/owner', {
        method: 'POST',
        headers: {
          origin,
          cookie: '__Host-nmail-owner=' + session,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ action, ...data }),
      }),
    );
    assert.equal(response.status, 200);
    return response.json();
  };
  await owner('policy', {
    id,
    policy: { moves: [{ from: 'INBOX', to: '보관' }], read: [], send: [], max: 10000, hours: 1 },
  });
  const client = new Client({ name: 'bulk-check', version: '1' });
  t.after(() => client.close());
  await client.connect(
    new StreamableHTTPClientTransport(new URL(resource), {
      fetch: (input, init) => mcp(new Request(input, init)),
      requestInit: { headers: { authorization: 'Bearer ' + token.access_token } },
    }),
  );
  const tool = async (name, args) => {
    const result = await client.callTool({ name, arguments: args });
    assert.ok(!result.isError, name);
    return JSON.parse(result.content[0].text);
  };
  let pageKey;
  const baseline = (await ctx.vault.usage()).commands;
  for (let i = 0; i <= 100; i++) {
    const page = await tool('organize_page', {
      compact: true,
      ...(pageKey ? { step: 'next', pageKey } : { step: 'start' }),
    });
    assert.equal(page.status, 'preview_only');
    assert.equal(page.hasMore, i < 100);
    assert.equal(page.messages, undefined);
    assert.deepEqual(page.groups.work, expected.slice(i * 100, (i + 1) * 100));
    pageKey = page.pageKey;
    const input = {
      folder: page.folder,
      uidValidity: page.uidValidity,
      uids: page.groups.work,
      change: { type: 'move', destination: '보관' },
    };
    const result = await tool('prepare_batch', { ...input, autoApprove: true });
    if (i < 100) {
      assert.equal(result.status, 'auto_executed');
      assert.equal(result.count, 100);
      continue;
    }
    assert.equal(result.status, 'not_allowed');
    // 101번의 조회와 실행 요청에 대시보드 재조회나 메일별 저장이 끼지 않도록 한다.
    // 사용량 조회 명령 2회와 분당 창 갱신 한 번까지 허용한다.
    const commands = (await ctx.vault.usage()).commands - baseline;
    assert.ok(commands <= 101 * 28 + 2 + 1, String(commands));
    assert.equal(moved.length, 10000);
    assert.equal(inbox.length, 100);
    assert.equal((await owner('connections')).connections[0].policy.remaining, 0);
    assert.deepEqual((await owner('pending')).items, []);
    const pending = await tool('prepare_batch', input);
    assert.equal(pending.status, 'pending_owner_approval');
    const review = await owner('preview', { id: pending.id });
    assert.deepEqual(
      review.mails.map((mail) => mail.uid),
      page.groups.work,
    );
    assert.ok(review.mails.every((mail) => mail.subject.includes(subject)));
    assert.deepEqual(review.request, { type: 'move', folder: page.folder, destination: '보관' });
    assert.equal(moved.length, 10000);
    const approval = await owner('approve', { id: pending.id, receipt: review.receipt });
    assert.equal(approval.message, 'approved');
    assert.deepEqual(approval.items, []);
  }
  assert.equal((await tool('organize_page', { step: 'finish', pageKey })).status, 'finished');
  assert.deepEqual(moved, expected);
  assert.equal(inbox.length, 0);
});
