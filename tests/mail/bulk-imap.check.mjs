import {
  changeBatch,
  checkedBatch,
  inspectBatch,
  pageMail,
} from '../../src/entities/mailbox/index.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ImapFlow } from 'imapflow';

const user = { login: 'synthetic', password: 'test-only' };
const folder = 'INBOX';
const change = { type: 'move', destination: '보관' };
const batch = (uids, action = change) => ({
  type: 'batch',
  folder,
  uidValidity: '72',
  uids,
  change: action,
});
const cursor = (before) => ({ uidValidity: '72', before });
const source = () => [4, 41, 67, 98, 114, 193];

// 실제 계정과 네트워크 없이 매 EXAMINE 시점의 순번을 UID와 별도로 계산한다.
function fixture(t, ids = source(), overrides = {}) {
  const seen = new Set();
  const moved = [];
  const row = (uid, seq) => ({
    uid,
    seq,
    flags: new Set(seen.has(uid) ? ['\\Seen'] : []),
    envelope: { subject: '회\r\n의\u202e일정', from: [{ address: 'from@example.org' }] },
    internalDate: new Date(0),
  });
  const methods = {
    async connect() {
      this.capabilities.set('MOVE', true);
    },
    async mailboxOpen(path, { readOnly }) {
      assert.equal(path, folder);
      return { path, readOnly, exists: ids.length, uidValidity: 72n };
    },
    async fetchOne(n, query, options) {
      assert.deepEqual(query, { uid: true });
      const index = options?.uid ? ids.indexOf(n) : n - 1;
      return ids[index] ? { seq: index + 1, uid: ids[index] } : false;
    },
    async fetchAll(range, query, options) {
      assert.equal(query.source, undefined);
      assert.equal(query.bodyParts, undefined);
      if (options?.uid) {
        assert.ok(Array.isArray(range));
        return range
          .filter((id) => ids.includes(id))
          .map((uid) => row(uid, ids.indexOf(uid) + 1))
          .reverse();
      }
      const [first, last] = range.split(':').map(Number);
      assert.ok(first >= 1 && last - first < 100 && last <= ids.length);
      return ids.slice(first - 1, last).map((id, i) => row(id, i + first));
    },
    async messageMove(uids, destination, options) {
      assert.equal(destination, change.destination);
      assert.deepEqual(options, { uid: true });
      const uidMap = new Map();
      for (const uid of uids) {
        const index = ids.indexOf(uid);
        assert.notEqual(index, -1);
        moved.push(...ids.splice(index, 1));
        uidMap.set(uid, moved.length);
      }
      return { uidMap, uidValidity: 3n };
    },
    async messageFlagsAdd(uids, flags, options) {
      assert.deepEqual(options, { uid: true });
      assert.deepEqual(flags, ['\\Seen']);
      uids.forEach((uid) => seen.add(uid));
      return true;
    },
    async messageFlagsRemove(uids, flags, options) {
      assert.deepEqual(options, { uid: true });
      assert.deepEqual(flags, ['\\Seen']);
      uids.forEach((uid) => seen.delete(uid));
      return true;
    },
    async messageDelete() {
      assert.fail('no delete');
    },
    async messageCopy() {
      assert.fail('no copy');
    },
    async download() {
      assert.fail('no body');
    },
    async logout() {},
    close() {},
    ...overrides,
  };
  const calls = Object.fromEntries(
    Object.entries(methods).map(([key, value]) => [
      key,
      t.mock.method(ImapFlow.prototype, key, value).mock,
    ]),
  );
  return { calls, ids, moved, seen };
}

test('UID가 불연속인 10,017통을 101페이지로 나누고 이동해도 중복, 누락, 본문 다운로드가 없다', async (t) => {
  const ids = Array.from({ length: 10017 }, (_, i) => i * 302113 + 11);
  ids[ids.length - 1] = 0xffffffff;
  const expected = [...ids].reverse();
  const { calls, moved } = fixture(t, ids);
  let next = cursor(2 ** 32);
  do {
    const page = await pageMail(user, folder, 100, next);
    assert.ok(page.messages.length > 0 && page.messages.length <= 100);
    assert.equal(page.messages[0].sender, 'from@example.org');
    const part = batch(page.messages.map((m) => m.uid));
    await changeBatch(user, part);
    next = page.next;
  } while (next);
  assert.deepEqual(moved, expected);
  assert.equal(ids.length, 0);
  assert.equal(calls.messageMove.callCount(), 101);
  assert.equal(calls.fetchAll.callCount(), 202);
  assert.equal(calls.fetchOne.callCount(), 200);
  assert.equal(calls.download.callCount(), 0);
  assert.equal(calls.connect.callCount(), calls.close.callCount());
});

test('10만 통에서 이전 UID가 사라지고 세 통이 도착해도 네 번 이내로 경계를 찾는다', async (t) => {
  const older = 99_997;
  const before = 4_000 + older + 1;
  const ids = Array.from({ length: 100_000 }, (_, i) => 4_001 + i + (i >= older ? 1 : 0));
  const { calls } = fixture(t, ids);
  const page = await pageMail(user, folder, 100, cursor(before));
  assert.deepEqual(
    page.messages.map((item) => item.uid),
    ids.slice(older - 100, older).reverse(),
  );
  assert.deepEqual(page.next, cursor(ids[older - 100]));
  assert.equal(calls.fetchAll.callCount(), 1);
  assert.ok(calls.fetchOne.callCount() <= 4, String(calls.fetchOne.callCount()));
});

test('경계 UID 조회 중 삭제가 발생하면 다음 순번을 읽기 전에 중단한다', async (t) => {
  const { calls } = fixture(t, source(), {
    async fetchOne(seq, query, options) {
      assert.deepEqual(options, { uid: true });
      this.emit('expunge', { seq: 2 });
      return false;
    },
  });
  await assert.rejects(pageMail(user, folder, 2, cursor(115)));
  assert.equal(calls.fetchOne.callCount(), 1);
  assert.equal(calls.fetchAll.callCount(), 0);
});

test('이전 UID가 남거나 삭제된 경우 모두 새 메일을 제외하고 재개한다', async (t) => {
  const { ids, calls } = fixture(t);
  const first = await pageMail(user, folder, 2);
  assert.deepEqual(
    first.messages.map((m) => m.uid),
    [193, 114],
  );
  assert.deepEqual(first.next, cursor(114));
  ids.push(205, 262);
  const second = await pageMail(user, folder, 2, first.next);
  assert.deepEqual(
    second.messages.map((m) => m.uid),
    [98, 67],
  );
  ids.splice(ids.indexOf(67), 1);
  const third = await pageMail(user, folder, 2, structuredClone(second.next));
  assert.deepEqual(
    third.messages.map((m) => m.uid),
    [41, 4],
  );
  assert.equal(third.next, null);
  assert.deepEqual(await pageMail(user, folder, 100, cursor(1)), { messages: [], next: null });
  assert.deepEqual(await pageMail(user, folder, 100, cursor(3)), { messages: [], next: null });
  assert.equal(calls.fetchAll.callCount(), 3);
  ids.length = 0;
  assert.deepEqual(await pageMail(user, folder, 100), { messages: [], next: null });
  await assert.rejects(pageMail(user, folder, 100, { ...first.next, uidValidity: '9' }));
});

test('잘못된 페이지 경계, 서버 응답 누락, 중복, 순번 변경은 이어서 처리하지 않는다', async (t) => {
  const rows = [
    { uid: 4, seq: 1, flags: new Set() },
    { uid: 41, seq: 2, flags: new Set() },
  ];
  const results = [rows.slice(0, 1), [rows[0], { ...rows[1], uid: 4 }], rows];
  const { calls } = fixture(t, [4, 41], {
    async fetchAll() {
      if (results.length === 1) this.emit('expunge', { seq: 1 });
      return results.shift();
    },
  });
  for (const bad of [
    null,
    cursor(0),
    cursor(-1),
    cursor('1'),
    cursor(2 ** 32 + 1),
    cursor(1.5),
    { before: 23, uidValidity: '0' },
  ])
    await assert.rejects(pageMail(user, folder, 1, bad));
  for (const size of [0, 101, 1.5, '2']) await assert.rejects(pageMail(user, folder, size));
  assert.equal(calls.connect.callCount(), 0);
  for (let i = 0; i < 3; i++) await assert.rejects(pageMail(user, folder, 2));
});

test('미리보기는 한 연결로 지정한 모든 UID의 발신자와 제목을 요청 순서로 반환한다', async (t) => {
  const { calls } = fixture(t);
  const request = batch([67, 4, 41]);
  assert.deepEqual(
    await inspectBatch(user, request),
    request.uids.map((uid) => ({ uid, subject: '회 의 일정', from: 'from@example.org' })),
  );
  assert.deepEqual(calls.mailboxOpen.calls[0].arguments, [folder, { readOnly: true }]);
  assert.deepEqual(calls.fetchAll.calls[0].arguments, [
    [67, 4, 41],
    { uid: true, envelope: true },
    { uid: true },
  ]);
  assert.equal(calls.messageMove.callCount(), 0);
  assert.equal(calls.download.callCount(), 0);
});

test('유일한 발신자를 판별할 수 없는 경우 분류용 주소를 제공하지 않는다', async (t) => {
  const a = { address: 'from@example.org' };
  fixture(t, [4, 41], {
    fetchAll: async () => [
      { uid: 4, seq: 1, flags: new Set(), envelope: { from: [a, a] } },
      {
        uid: 41,
        seq: 2,
        flags: new Set(),
        envelope: { from: [{ address: 'a\r\nb@example.org' }] },
      },
    ],
  });
  const { messages } = await pageMail(user, folder, 2);
  assert.ok(messages.every((m) => !('sender' in m)));
});

test('중복 및 과다 UID, 미지정 필드, 폴더 오염, 잘못된 UIDVALIDITY는 거부한다', async (t) => {
  const { calls } = fixture(t);
  for (const patch of [
    { uids: [] },
    { uids: new Array(2) },
    { uids: [1, 1] },
    { uids: [1, 2 ** 32] },
    { uids: [0] },
    { uids: ['1:*'] },
    { uids: Array.from({ length: 101 }, (_, i) => i + 1) },
    { uidValidity: '072' },
    { uidValidity: '4294967296' },
    { folder: 'INBOX\n' },
    { folder: 'inbox ' },
    { folder: '*' },
    { change: { type: 'read', seen: 'true' } },
    { change: { type: 'send' } },
    { change: { ...change, destination: 'inbox' } },
    { change: { ...change, destination: 'x\u202ey' } },
    { change: { ...change, seen: true } },
    { autoApprove: true },
  ]) {
    const invalid = { ...batch([4, 41]), ...patch };
    assert.throws(() => checkedBatch(invalid));
    await assert.rejects(changeBatch(user, invalid));
    await assert.rejects(inspectBatch(user, invalid));
  }
  assert.equal(calls.connect.callCount(), 0);
  const stale = { ...batch([4, 41]), uidValidity: '71' };
  await assert.rejects(changeBatch(user, stale));
  await assert.rejects(inspectBatch(user, stale));
  assert.equal(calls.fetchAll.callCount(), 0);
  await assert.rejects(changeBatch(user, batch([4, 42])));
  await assert.rejects(inspectBatch(user, batch([4, 42])));
  assert.equal(calls.messageMove.callCount(), 0);
});

test('읽음 변경은 필요한 UID만 한 번 수정하고 모든 결과를 다시 확인한다', async (t) => {
  const { seen, calls } = fixture(t);
  seen.add(4);
  const request = batch([4, 67, 41], { type: 'read', seen: true });
  await changeBatch(user, request);
  await changeBatch(user, request);
  assert.equal(calls.messageFlagsAdd.callCount(), 1);
  assert.deepEqual(calls.messageFlagsAdd.calls[0].arguments[0], [67, 41]);
  await changeBatch(user, batch([4, 41], { type: 'read', seen: false }));
  assert.deepEqual([...seen], [67]);
  assert.equal(calls.messageFlagsRemove.callCount(), 1);
  assert.equal(calls.fetchAll.callCount(), 5);
});

test('읽음 변경 후 일부만 반영되면 성공으로 처리하거나 다시 시도하지 않는다', async (t) => {
  const { calls } = fixture(t, source(), { messageFlagsAdd: async () => true });
  await assert.rejects(changeBatch(user, batch([4, 67], { type: 'read', seen: true })));
  assert.equal(calls.messageFlagsAdd.callCount(), 1);
});

test('지원되지 않는 MOVE는 COPY와 삭제로 대체하지 않는다', async (t) => {
  const { calls } = fixture(t, source(), {
    async connect() {
      this.capabilities.clear();
    },
  });
  await assert.rejects(changeBatch(user, batch([4, 41])));
  for (const method of ['messageMove', 'messageCopy', 'messageDelete'])
    assert.equal(calls[method].callCount(), 0);
});

test('이동 요청 값은 비동기 처리 전 고정하고 UIDPLUS가 없을 때 원본 잔류를 검사한다', async (t) => {
  const { ids, calls } = fixture(t, source(), {
    async messageMove() {
      if (ids.length === 6) ids.splice(0, 2);
      return {};
    },
  });
  const target = batch([4, 41], { ...change });
  const action = changeBatch(user, target);
  target.uids[1] = 98;
  target.change.destination = '다른 폴더';
  await action;
  assert.deepEqual(calls.messageMove.calls[0].arguments, [[4, 41], '보관', { uid: true }]);
  await assert.rejects(changeBatch(user, batch([67, 98])));
  assert.equal(calls.messageMove.callCount(), 2);
});

test('일부 이동, 중복 UID 매핑, 통신 오류는 재시도 없이 결과 확인을 요구한다', async (t) => {
  const maps = [
    new Map([[4, 10]]),
    new Map([
      [4, 10],
      [41, 10],
    ]),
  ];
  const { calls } = fixture(t, source(), {
    async messageMove() {
      if (!maps.length) throw new Error(user.password);
      return { uidMap: maps.shift() };
    },
  });
  for (let i = 0; i < 3; i++) {
    await assert.rejects(
      changeBatch(user, batch([4, 41])),
      (err) => !err.stack.includes(user.password),
    );
  }
  assert.equal(calls.messageMove.callCount(), 3);
});

test('읽기 전용으로 10,017통을 순회할 때 다음 쪽마다 UID 한 건과 해당 쪽만 조회한다', async (t) => {
  const ids = Array.from({ length: 10017 }, (_, i) => i * 302113 + 11);
  const { calls } = fixture(t, ids);
  const all = [];
  let next;
  do {
    const page = await pageMail(user, folder, 100, next);
    all.push(...page.messages.map((m) => m.uid));
    next = structuredClone(page.next);
  } while (next);
  assert.deepEqual(all, ids.toReversed());
  assert.equal(calls.fetchOne.callCount(), 100);
  assert.equal(calls.fetchAll.callCount(), 101);
  assert.equal(calls.messageMove.callCount(), 0);
});

test('기한이 지나 사전 검사가 완료되면 뒤늦게 일괄 이동하지 않는다', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const started = Promise.withResolvers();
  const pending = Promise.withResolvers();
  const { calls } = fixture(t, source(), {
    async fetchAll() {
      started.resolve();
      return pending.promise;
    },
  });
  const result = changeBatch(user, batch([4, 41]));
  await started.promise;
  t.mock.timers.tick(20000);
  await assert.rejects(result);
  pending.resolve([4, 41].map((uid) => ({ uid, flags: new Set() })));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(calls.messageMove.callCount(), 0);
});
