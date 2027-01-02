import {
  changeBatch,
  inspectRemaining,
  pageMail,
  snapshotMail,
} from '../../src/entities/mailbox/index.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ImapFlow } from 'imapflow';

const account = { login: 'fixture', password: 'test-only' };
const batch = {
  type: 'batch',
  folder: 'INBOX',
  uidValidity: '38',
  uids: [49, 7, 2],
  change: { type: 'move', destination: '광고' },
};
const row = (path, messages = 3, extra = {}) => ({
  path,
  delimiter: '/',
  flags: new Set(),
  status: { path, messages, uidNext: 50, uidValidity: 38n },
  ...extra,
});
function fixture(t, options = {}) {
  const calls = {
    async connect() {
      this.capabilities.set('MOVE', true);
    },
    async list() {
      return [row('INBOX'), row('광고', 0)];
    },
    async mailboxOpen(path, { readOnly }) {
      return { path, readOnly, uidValidity: 38n, exists: 3 };
    },
    async fetchAll(uids) {
      return uids.map((uid) => ({ uid, flags: new Set() }));
    },
    async messageMove(uids) {
      return { uidMap: new Map(uids.map((uid, i) => [uid, i + 1])) };
    },
    async logout() {},
    close() {},
    ...options,
  };
  return Object.fromEntries(
    Object.entries(calls).map(([k, fn]) => [k, t.mock.method(ImapFlow.prototype, k, fn).mock]),
  );
}

test('한 연결에서 LIST로 원본의 UIDNEXT를 고정하고 민감한 이름과 특수 폴더를 제외한다', async (t) => {
  const all = ['INBOX', '금융', '쇼핑', '뉴스레터', '광고', '업무', '보관'];
  const skipped = [
    '보낸메일함',
    '임시 보관함',
    '내게쓴메일함',
    '수신확인',
    '휴지통',
    '스팸메일함',
    '중요메일함',
    '전체메일',
    'Sent Items',
    'Trash/old',
    'Junk E-mail',
    'Drafts',
    'Trash',
    'Outbox',
    '로그인 정보',
    '계좌',
    'fixture',
    '[민감 정보 보호]',
  ];
  const calls = fixture(t, {
    async list() {
      return [
        ...all.map((name) => row(name)),
        ...skipped.map((name) => row(name)),
        row('선택 불가', 1, { flags: new Set(['\\Noselect']) }),
        row('별칭', 1, { specialUse: '\\Trash' }),
        row('별칭/과거'),
        row('중요 별칭', 1, { flags: new Set(['\\Flagged']) }),
        row('Archive', 1, { specialUse: '\\Archive' }),
        row('비어 있음', 0),
      ];
    },
  });
  assert.deepEqual(
    await snapshotMail(account, undefined, ['비어 있음', 'Archive', '광고', '광고']),
    all.map((folder) => ({ folder, total: 3, before: 50, uidValidity: '38' })),
  );
  assert.equal(calls.connect.callCount(), 1);
  assert.equal(calls.close.callCount(), 1);
  assert.equal(calls.mailboxOpen.callCount(), 0);
  assert.equal(calls.fetchAll.callCount(), 0);
  assert.deepEqual(calls.list.calls[0].arguments, [
    { statusQuery: { messages: true, uidNext: true, uidValidity: true } },
  ]);
  // 민감한 이름의 폴더는 전체 정리에서 빠지지만 이름을 직접 지정하면 정리할 수 있다.
  for (const name of ['계좌', '로그인 정보'])
    assert.deepEqual(
      (await snapshotMail(account, [name], [name])).map(({ folder }) => folder),
      [name],
    );
  for (const name of [
    '없음',
    '보낸메일함',
    '별칭/과거',
    'fixture',
    '[민감 정보 보호]',
    '선택 불가',
    '중요 별칭',
  ]) {
    await assert.rejects(snapshotMail(account, [name]));
    await assert.rejects(snapshotMail(account, ['INBOX'], [name]));
  }
});

test('원본과 대상은 정확한 이름으로 선택하고 빈 원본과 최대 UID 경계를 구분한다', async (t) => {
  const calls = fixture(t, {
    async list() {
      return [
        row('INBOX', 0, { status: { messages: 0, uidNext: 1, uidValidity: 2n } }),
        row('고객', 3, { status: { messages: 3, uidNext: 2 ** 32, uidValidity: 0xffffffffn } }),
      ];
    },
  });
  for (const names of [[], ['INBOX', 'INBOX'], ['*'], ['고객 '], ['INBOX', '\n']])
    await assert.rejects(snapshotMail(account, names));
  assert.equal(calls.connect.callCount(), 0);
  assert.deepEqual(await snapshotMail(account, ['고객', 'INBOX'], ['고객']), [
    { folder: '고객', total: 3, before: 2 ** 32, uidValidity: '4294967295' },
    { folder: 'INBOX', total: 0, before: 1, uidValidity: '2' },
  ]);
  await assert.rejects(snapshotMail(account, ['inbox']));
});

test('누락되거나 모순된 STATUS 및 100개를 넘는 원본을 일부만 승인하지 않는다', async (t) => {
  let rows;
  fixture(t, {
    async list() {
      return rows;
    },
  });
  for (const record of [
    { uidNext: 0 },
    { uidNext: 2 ** 32 + 1 },
    { uidNext: 3 },
    { uidNext: 3.5 },
    { uidNext: undefined },
    { messages: -1 },
    { messages: undefined },
    { messages: 0.5 },
    { uidValidity: 0n },
    { uidValidity: undefined },
    { uidValidity: '01' },
    { path: 'other' },
  ]) {
    rows = [row('INBOX'), row('업무', 3, { status: { ...row('업무').status, ...record } })];
    await assert.rejects(snapshotMail(account));
    await assert.rejects(snapshotMail(account, ['INBOX'], ['업무']));
  }
  rows = [row('INBOX'), row('INBOX')];
  await assert.rejects(snapshotMail(account));
  rows = Array.from({ length: 101 }, (_, i) => row('폴더' + i));
  await assert.rejects(snapshotMail(account));
  rows.pop();
  assert.equal((await snapshotMail(account)).length, 100);
});

test('MOVE가 없는 서버에서는 이동 계획과 실행 예약을 모두 거절한다', async (t) => {
  const calls = fixture(t, { async connect() {} });
  await assert.rejects(snapshotMail(account, undefined, ['광고']));
  assert.equal((await snapshotMail(account)).length, 1);
  const reserve = t.mock.fn(async () => {});
  await assert.rejects(changeBatch(account, batch, reserve));
  assert.equal(reserve.mock.callCount(), 0);
  assert.equal(calls.messageMove.callCount(), 0);
});

test('이동 직전에만 한 번 예약하고 취소, UID 변경 또는 사전 확인 실패 시 명령을 보내지 않는다', async (t) => {
  let box;
  let missing = false;
  const calls = fixture(t, {
    async mailboxOpen(path, { readOnly }) {
      box = { path, readOnly, uidValidity: 38n, exists: 3 };
      return box;
    },
    async fetchAll(uids) {
      return missing ? [] : uids.map((uid) => ({ uid, flags: new Set() }));
    },
  });
  const rejected = t.mock.fn(async () => {
    throw Error('cancelled');
  });
  await assert.rejects(changeBatch(account, batch, rejected));
  assert.equal(rejected.mock.callCount(), 1);
  await assert.rejects(
    changeBatch(account, batch, async () => {
      box.uidValidity = 41n;
    }),
  );
  assert.equal(calls.messageMove.callCount(), 0);
  let reserved = 0;
  const reserve = async () => {
    reserved++;
  };
  missing = true;
  await assert.rejects(changeBatch(account, batch, reserve));
  assert.equal(reserved, 0);
  missing = false;
  await changeBatch(account, batch, reserve);
  assert.equal(reserved, 1);
  assert.equal(calls.messageMove.callCount(), 1);
});

test('중단 후 원본에 남은 UID만 읽기 전용으로 대조하고 이동을 반복하지 않는다', async (t) => {
  let returned = [2, 49];
  const calls = fixture(t, {
    async fetchAll() {
      return returned.map((uid) => ({ uid }));
    },
  });
  assert.deepEqual(await inspectRemaining(account, batch), [49, 2]);
  assert.deepEqual(calls.mailboxOpen.calls[0].arguments, ['INBOX', { readOnly: true }]);
  assert.deepEqual(calls.fetchAll.calls[0].arguments, [batch.uids, { uid: true }, { uid: true }]);
  returned = [];
  assert.deepEqual(await inspectRemaining(account, batch), []);
  returned = [7, 7];
  await assert.rejects(inspectRemaining(account, batch));
  returned = [8];
  await assert.rejects(inspectRemaining(account, batch));
  await assert.rejects(inspectRemaining(account, { ...batch, uidValidity: '9' }));
  assert.equal(calls.fetchAll.callCount(), 4);
  assert.equal(calls.messageMove.callCount(), 0);
});

test('원본을 대조하는 도중 UIDVALIDITY가 바뀌거나 삭제 이벤트가 오면 결과를 사용하지 않는다', async (t) => {
  let expire = true;
  const box = { path: 'INBOX', readOnly: true, uidValidity: 38n, exists: 3 };
  fixture(t, {
    async mailboxOpen() {
      return box;
    },
    async fetchAll() {
      if (expire) this.emit('expunge', {});
      else box.uidValidity = 39n;
      return [];
    },
  });
  await assert.rejects(inspectRemaining(account, batch));
  expire = false;
  await assert.rejects(inspectRemaining(account, batch));
});

test('10만 통에서 이전 경계 UID가 사라져도 이진 탐색으로 최신 수신을 제외한다', async (t) => {
  const size = 100000;
  const calls = fixture(t, {
    async mailboxOpen(path, { readOnly }) {
      return { path, readOnly, uidValidity: 38n, exists: size };
    },
    async fetchOne(seq, query, options) {
      return options?.uid ? false : { uid: seq * 3, seq };
    },
    async fetchAll(range) {
      const [first, last] = range.split(':').map(Number);
      return Array.from({ length: last - first + 1 }, (_, i) => ({
        uid: (first + i) * 3,
        seq: first + i,
        flags: new Set(),
      }));
    },
  });
  const result = await pageMail(account, 'INBOX', 100, { uidValidity: '38', before: 150001 });
  assert.equal(result.messages.length, 100);
  assert.equal(result.messages[0].uid, 150000);
  assert.equal(result.messages.at(-1).uid, 149703);
  assert.ok(calls.fetchOne.callCount() <= 2 + Math.ceil(Math.log2(size)));
  assert.equal(calls.fetchAll.callCount(), 1);
});
