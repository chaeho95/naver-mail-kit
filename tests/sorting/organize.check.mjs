import { webHandler } from '../../src/app/http/owner.ts';
import { webWorkflow } from '../../src/app/http/workflow.ts';
import { digest, memoryVault, randomId } from '../../src/entities/mailbox/index.ts';
import { manage } from '../../src/features/manage-access/index.ts';
import { organize, suggest } from '../../src/features/organize-mail/index.ts';
import { review } from '../../src/features/web-review/index.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const scopes = ['mail:read', 'mail:prepare'];
const target = { from: 'INBOX', to: '보관' };
const rules = { moves: [target], read: ['INBOX'], send: ['user@example.org'], max: 100, hours: 1 };
const batch = {
  type: 'batch',
  folder: 'INBOX',
  uidValidity: '8',
  uids: [55, 53],
  change: { type: 'move', destination: '보관' },
};
const letter = {
  type: 'send',
  to: 'user@example.org',
  subject: 'synthetic subject',
  text: 'synthetic text',
};
const ref = { folder: 'INBOX', uidValidity: '8', uid: 51 };
const read = { type: 'read', ref, seen: true };
async function fixture() {
  const ctx = { vault: memoryVault(), origin: 'https://fixture.vercel.app', sign: digest };
  const id = randomId(),
    session = randomId();
  await ctx.vault.change((s) => {
    s.owner = {
      active: { account: { login: 'fixture', password: randomId() } },
      session: { token: digest(session), end: Date.now() + 900000 },
    };
    s.grants.active = [{ id, scopes, access: 'active', expires: Date.now() + 86400000 }];
  });
  const executions = [];
  const record = async (_, v) => executions.push(v);
  const services = {
    sendMail: record,
    changeMail: record,
    changeBatch: record,
    inspectBatch: async (_, a) =>
      a.uids.map((uid) => ({ uid, from: 'test@example.org', subject: '안내 ' + uid })),
  };
  const flow = webWorkflow(ctx, id, scopes, services);
  const set = (policy) => manage(ctx, 'policy', { id, policy }, session);
  const check = (kind, data, mail = services) => review(ctx, kind, data, session, mail);
  return { ctx, id, session, services, executions, flow, set, check };
}
const page = async () => ({
  messages: [
    { uidValidity: '8', uid: 55, subject: '배송 내일', sender: 'example@shop.test' },
    { uidValidity: '8', uid: 53, subject: '회의 검토', sender: 'admin@shop.test' },
  ],
  next: { uidValidity: '8', before: 53 },
});
test('발신자와 도메인은 정확히 일치할 때만 추천하며 충돌이나 민감한 제목은 확인 대상으로 남긴다', () => {
  const rules = [
    { sender: 'n@example.org', category: 'work' },
    { domain: 'shop.test', category: 'delivery' },
  ];
  assert.equal(suggest('안내', 'n@example.org', rules), 'work');
  assert.equal(suggest('안내', 'n@example.org.test', rules), 'review');
  assert.equal(suggest('안내', 'n@SHOP.TEST', rules), 'delivery');
  assert.equal(suggest('안내', 'n@sender.shop.test', rules), 'review');
  assert.equal(suggest('회의', 'n@shop.test', rules), 'review');
  assert.equal(suggest('[민감 정보 보호]', 'n@shop.test', rules), 'review');
  assert.equal(suggest('회의 배송'), 'review');
  assert.equal(suggest('[광고] 할인'), 'promotion');
});
test('중단 후 같은 위치부터 읽고 이전 키와 동시 변경을 차단하며 목록의 내용은 보관하지 않는다', async () => {
  const { ctx, id, session } = await fixture();
  const first = await organize(ctx, id, { compact: true, limit: 2 }, page);
  assert.equal(first.messages, undefined);
  assert.deepEqual(first.groups, { work: [53], delivery: [55], promotion: [], review: [] });
  const data = JSON.stringify(await ctx.vault.read());
  assert.doesNotMatch(data, /shop\.test|배송 내일|회의 검토/);
  const next = { step: 'next', pageKey: first.pageKey };
  await assert.rejects(
    organize(ctx, id, next, async () => {
      throw Error('offline');
    }),
  );
  const resumed = await organize(
    { ...ctx },
    id,
    { compact: false },
    async (_, folder, n, cursor) => {
      assert.equal(n, 2);
      assert.equal(folder, 'INBOX');
      assert.deepEqual(cursor, { uidValidity: '8', before: 56 });
      return page();
    },
  );
  assert.equal(resumed.messages.length, 2);
  assert.equal((await organize(ctx, id, next, page)).status, 'stale_page');
  assert.equal((await organize(ctx, id, { ...next, folder: '보관' }, page)).status, 'stale_page');
  const advance = () =>
    organize(ctx, id, { step: 'next', pageKey: resumed.pageKey }, async (_, folder, n, cursor) => {
      assert.equal(cursor.before, 53);
      return { messages: [{ uid: 48, uidValidity: '8', subject: '남은 메일' }], next: null };
    });
  const both = await Promise.allSettled([advance(), advance()]);
  const result = both.find((v) => v.status === 'fulfilled').value;
  assert.equal(both.find((v) => v.status === 'rejected').reason.code, 'conflict');
  assert.equal(result.hasMore, false);
  assert.equal((await manage(ctx, 'connections', {}, session)).connections[0].scans.length, 1);
  assert.equal(
    (await organize(ctx, id, { step: 'finish', pageKey: result.pageKey }, page)).status,
    'finished',
  );
  assert.deepEqual((await ctx.vault.read()).scans, {});
});
test('수동 일괄 승인은 정확히 미리 본 목록 한 건을 한 번만 소비하고 남은 요청을 반환한다', async () => {
  const { flow, check, executions, set } = await fixture();
  await set(rules);
  const job = await flow.queue(batch);
  assert.equal(job.status, 'pending_owner_approval');
  assert.equal(job.count, 2);
  await assert.rejects(flow.queue({ ...batch, uids: [53, 55] }), { code: 'duplicate' });
  const other = await flow.queue(read);
  await assert.rejects(check('approve', { id: job.id, receipt: randomId() }), {
    code: 'preview_required',
  });
  await assert.rejects(
    check('preview', { id: job.id }, { inspectBatch: async () => [{ uid: 55 }] }),
    { code: 'changed' },
  );
  const preview = await check('preview', { id: job.id });
  assert.deepEqual(
    preview.mails.map((mail) => mail.uid),
    [55, 53],
  );
  const approved = { id: job.id, receipt: preview.receipt };
  await assert.rejects(check('approve', { ...approved, id: other.id }), {
    code: 'preview_required',
  });
  const result = await check('approve', approved);
  assert.deepEqual(
    result.items.map((i) => i.id),
    [other.id],
  );
  await assert.rejects(check('approve', approved), { code: 'expired' });
  assert.deepEqual((await check('reject', { id: other.id })).items, []);
  assert.deepEqual(executions, [batch]);
});
test('패스키 세션과 웹 관리 권한을 확인하고 다른 연결, 만료, 와일드카드, 예산 초과를 거부한다', async () => {
  const { ctx, id, flow, set, executions, services } = await fixture();
  assert.equal((await flow.queue(batch, true)).status, 'not_allowed');
  await assert.rejects(set({ ...rules, send: ['*@example.org'] }), { code: 'invalid_policy' });
  await assert.rejects(set({ ...rules, max: 10001 }), { code: 'invalid_policy' });
  await assert.rejects(set({ ...rules, hours: 25 }), { code: 'invalid_policy' });
  await assert.rejects(set({ ...rules, moves: [{ from: '*', to: '보관' }] }), {
    code: 'invalid_policy',
  });
  await assert.rejects(manage(ctx, 'policy', { id, policy: rules }, randomId()), {
    code: 'unauthorized',
  });
  await set({ ...rules, max: 3 });
  await assert.rejects(webWorkflow(ctx, id, ['mail:read'], services).queue(read, true), {
    code: 'unauthorized',
  });
  assert.equal((await flow.queue({ ...batch, folder: '다른 폴더' }, true)).status, 'not_allowed');
  assert.equal((await flow.queue({ ...letter, to: 'u@example.org' }, true)).status, 'not_allowed');
  assert.equal((await flow.queue(batch, true)).status, 'auto_executed');
  assert.equal((await flow.queue({ ...batch, uids: [42, 43] }, true)).status, 'not_allowed');
  assert.equal((await flow.queue(read, true)).status, 'auto_executed');
  assert.equal((await flow.queue(letter, true)).status, 'not_allowed');
  assert.equal(executions.length, 2);
  await set(rules);
  assert.equal((await flow.queue({ ...batch, uids: [53, 55] }, true)).status, 'duplicate_blocked');
  assert.equal(
    (await flow.queue({ ...batch, uids: [51], change: { type: 'read', seen: true } }, true)).status,
    'duplicate_blocked',
  );
  const other = randomId();
  await ctx.vault.change((s) => {
    s.grants.active.push({ ...s.grants.active[0], id: other });
    s.owner.session.end = Date.now() + 599000;
  });
  assert.equal(
    (await webWorkflow(ctx, other, scopes, services).queue(letter, true)).status,
    'not_allowed',
  );
  await assert.rejects(set(rules), { code: 'recent_login' });
  await set(null);
  assert.equal((await flow.queue(letter, true)).status, 'not_allowed');
});
test('동시 자동 발송과 결과 미확인 재시도는 한 번만 처리하고 24시간 발송 상한을 유지한다', async () => {
  const { ctx, id, set, services, executions, flow } = await fixture();
  await set(rules);
  const slow = webWorkflow(ctx, id, scopes, {
    ...services,
    sendMail: async () => {
      throw Error('timeout');
    },
  });
  const pair = await Promise.all([slow.queue(letter, true), slow.queue(letter, true)]);
  assert.deepEqual(pair.map((v) => v.status).sort(), ['duplicate_blocked', 'result_unknown']);
  assert.doesNotMatch(JSON.stringify(await ctx.vault.read()), /synthetic subject|synthetic text/);
  for (let i = 0; i < 9; i++)
    assert.equal((await flow.queue({ ...letter, text: String(i) }, true)).status, 'auto_executed');
  await set(null);
  await set(rules);
  assert.equal((await flow.queue({ ...letter, text: 'one more' }, true)).status, 'limit_reached');
  assert.equal(executions.length, 9);
});
test('웹 본인 화면에서만 규칙을 저장하고 회수할 수 있으며 해제 시 진행 위치도 삭제한다', async () => {
  const { ctx, id, session, flow } = await fixture();
  const notices = [];
  const server = webHandler({}, ctx, undefined, async (_, letter) => notices.push(letter));
  const submit = (origin, action = 'policy') =>
    server(
      new Request(ctx.origin + '/api/owner', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin,
          cookie: '__Host-nmail-owner=' + session,
        },
        body: JSON.stringify({ action, id, policy: rules }),
      }),
    );
  assert.equal((await submit('https://other.test')).status, 403);
  assert.equal((await submit(ctx.origin)).status, 200);
  assert.equal(notices.length, 1);
  assert.equal(notices[0].to, 'fixture@naver.com');
  const page1 = await organize(ctx, id, {}, page);
  await ctx.vault.change((s) => {
    s.automation.policies[id].expires = Date.now() - 1;
    Object.values(s.scans)[0].at -= 7 * 86400000;
  });
  assert.equal((await flow.queue(read, true)).status, 'not_allowed');
  assert.equal(
    (await organize(ctx, id, { step: 'next', pageKey: page1.pageKey }, page)).status,
    'stale_page',
  );
  await organize(ctx, id, {}, page);
  await submit(ctx.origin);
  assert.equal((await submit(ctx.origin, 'disconnect')).status, 200);
  const state = await ctx.vault.read();
  assert.deepEqual(state.scans, {});
  assert.deepEqual(state.automation.policies, {});
  await assert.rejects(flow.queue(batch, true), { code: 'unauthorized' });
  await assert.rejects(organize(ctx, id, {}, page), { code: 'unauthorized' });
});

test('재개할 때 번호만 보는 설정을 보존하고 더 작은 조회 범위를 지킨다', async () => {
  const { ctx, id } = await fixture();
  await organize(ctx, id, { compact: true, limit: 100 }, page);
  const result = await organize(ctx, id, { limit: 1 }, async (_, folder, n) => {
    assert.equal(folder, 'INBOX');
    assert.equal(n, 1);
    const { messages } = await page();
    return { messages: messages.slice(0, n), next: { uidValidity: '8', before: 55 } };
  });
  assert.equal(result.messages, undefined);
  assert.deepEqual(result.groups.delivery, [55]);
  assert.doesNotMatch(JSON.stringify(result), /shop\.test|배송 내일/);
});
