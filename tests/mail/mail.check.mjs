import { readMail, recentRange } from '../../src/entities/mailbox/index.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ImapFlow } from 'imapflow';

const fake = { login: 'mockreader', password: 'only-for-mock' };
const hidden = '[민감 정보 보호]';

// 실제 연결을 만드는 진입점을 항상 교체한다. 계정이나 환경변수에 의존하지 않는다.
function mockImap(t, overrides = {}) {
  const defaults = {
    connect: async function () {
      this.usable = true;
    },
    list: async () => [],
    status: async () => false,
    mailboxOpen: async () => ({ exists: 0, readOnly: true }),
    fetchAll: async () => [],
    logout: async () => {},
    close: () => {},
  };
  return Object.fromEntries(
    Object.entries({ ...defaults, ...overrides }).map(([key, method]) => [
      key,
      t.mock.method(ImapFlow.prototype, key, method).mock,
    ]),
  );
}

test('합성 모드는 독립된 데이터만 반환하고 네트워크에 연결하지 않는다', async (t) => {
  const m = mockImap(t);
  const list = await readMail(null, 'list_folders', {});
  const inbox = await readMail(null, 'recent_messages');
  assert.equal(list.mode, 'demo');
  assert.equal(inbox.mode, 'demo');
  assert.equal(inbox.messages.length, 5);
  assert.equal(inbox.messages[1].subject, '로그인 인증번호 ' + hidden);
  assert.equal((await readMail(null, 'recent_messages', { limit: 1 })).messages.length, 1);
  assert.equal(
    (await readMail(null, 'recent_messages', { limit: 10 })).messages.length,
    list.folders[0].messages,
  );
  list.folders[0].messages = -1;
  assert.ok((await readMail(null, 'list_folders')).folders[0].messages > 0);
  assert.equal(m.connect.callCount(), 0);
});

test('허용되지 않는 도구, 인자, 불완전한 계정은 연결 전 거부한다', async (t) => {
  const m = mockImap(t);
  for (const limit of [0, -1, 11, 2.5, '3', true, NaN, Infinity, null, undefined]) {
    await assert.rejects(readMail(fake, 'recent_messages', { limit }), /1~10/);
  }
  for (const [name, args] of [
    ['list_folders', { limit: 1 }],
    ['recent_messages', { folder: 'Sent' }],
    ['recent_messages', { host: 'localhost' }],
    ['list_folders', null],
    ['list_folders', []],
    ['send_message', {}],
    ['move', {}],
    ['delete', {}],
  ])
    await assert.rejects(readMail(fake, name, args));
  for (const bad of [undefined, {}, { ...fake, login: ' ' }, { ...fake, password: 'x\ny' }]) {
    await assert.rejects(readMail(bad, 'list_folders'), /비밀번호/);
  }
  assert.equal(m.connect.callCount(), 0);
});

test('폴더 목록은 선택 가능한 폴더의 정규화된 이름과 집계값만 내보낸다', async (t) => {
  const counts = {
    INBOX: { messages: 10, unseen: 0, uidValidity: 7n },
    건강검진: { messages: -1, unseen: NaN },
  };
  const m = mockImap(t, {
    list: async () => [
      { path: 'INBOX' },
      { path: '개인\u202e\t 폴더' },
      { path: '그룹', flags: new Set(['\\Noselect']) },
      { path: '' },
      { path: '가'.repeat(1025) },
      { path: '건강검진' },
    ],
    status: async (path) => {
      if (path.startsWith('개인')) throw new Error(fake.password);
      return counts[path] ?? false;
    },
  });
  assert.deepEqual(await readMail(fake, 'list_folders', {}), {
    mode: 'naver',
    truncated: false,
    folders: [
      { name: 'INBOX', messages: 10, unseen: 0 },
      { name: '개인 폴더', messages: null, unseen: null },
      { name: '(이름 없음)', messages: null, unseen: null },
      { name: hidden, messages: null, unseen: null },
      { name: '건강검진', messages: null, unseen: null },
    ],
  });
  assert.deepEqual(m.list.calls[0].arguments, []);
  assert.deepEqual(m.status.calls[0].arguments, ['INBOX', { messages: true, unseen: true }]);
  assert.equal(m.status.callCount(), 5);
  assert.equal(m.connect.callCount(), 1);
  assert.equal(m.mailboxOpen.callCount(), 0);
  assert.equal(m.fetchAll.callCount(), 0);
  assert.equal(m.close.callCount(), 1);
});

test('선택 가능한 101번째 폴더가 발견될 때까지만 순회한다', async (t) => {
  const rows = Array.from({ length: 100 }, () => ({ path: '업무' }));
  rows.push({ flags: new Set(['\\Noselect']) });
  mockImap(t, { list: async () => rows });
  const exact = await readMail(fake, 'list_folders');
  assert.equal(exact.folders.length, 100);
  assert.equal(exact.truncated, false);
  rows.push(
    { path: '다음' },
    {
      get flags() {
        throw new Error('불필요한 순회');
      },
    },
  );
  const result = await readMail(fake, 'list_folders');
  assert.equal(result.folders.length, 100);
  assert.equal(result.truncated, true);
});

test('폴더가 많으면 연결 네 개로 나눠 세고 한 번씩만 묻는다', async (t) => {
  const paths = Array.from({ length: 93 }, (_, i) => '폴더 ' + i);
  const used = new Map();
  let active = 0;
  let most = 0;
  const m = mockImap(t, {
    list: async () => paths.map((path) => ({ path })),
    status: async function (path) {
      most = Math.max(most, ++active);
      await new Promise((resolve) => setImmediate(resolve));
      active--;
      used.set(this, [...(used.get(this) ?? []), path]);
      return { messages: paths.indexOf(path) + 1, unseen: 0 };
    },
  });
  const { folders } = await readMail(fake, 'list_folders');
  assert.deepEqual(
    folders,
    paths.map((name, i) => ({ name, messages: i + 1, unseen: 0 })),
  );
  assert.deepEqual([...used.values()].flat().sort(), [...paths].sort());
  assert.equal(used.size, 4);
  assert.equal(most, 4);
  assert.equal(m.connect.callCount(), 4);
  assert.equal(m.close.callCount(), 4);
  assert.equal(m.list.callCount(), 1);
  for (const { this: client } of m.connect.calls) {
    assert.equal(client.options.host, 'imap.naver.com');
    assert.equal(client.options.tls.rejectUnauthorized, true);
  }
  paths.length = 15;
  await readMail(fake, 'list_folders');
  assert.equal(m.connect.callCount(), 5);
});

test('추가 연결이 거절되거나 도중에 끊겨도 기본 연결이 나머지를 모두 센다', async (t) => {
  const paths = Array.from({ length: 40 }, (_, i) => '폴더 ' + i);
  let connections = 0;
  const main = [];
  mockImap(t, {
    connect: async function () {
      if (connections++ > 1) throw new Error(fake.password);
      main.push(this);
      this.usable = true;
    },
    list: async () => paths.map((path) => ({ path })),
    status: async function () {
      await new Promise((resolve) => setImmediate(resolve));
      if (this !== main[0]) {
        this.usable = false;
        return false;
      }
      return { messages: 1, unseen: 1 };
    },
  });
  const { folders } = await readMail(fake, 'list_folders');
  assert.equal(connections, 4);
  assert.deepEqual(
    folders,
    paths.map((name) => ({ name, messages: 1, unseen: 1 })),
  );
});

test('기본 연결이 끊기면 일부만 센 목록을 정상 결과로 내보내지 않는다', async (t) => {
  let calls = 0;
  const main = [];
  mockImap(t, {
    connect: async function () {
      main.push(this);
      this.usable = true;
    },
    list: async () => Array.from({ length: 60 }, (_, i) => ({ path: '폴더 ' + i })),
    status: async function () {
      await new Promise((resolve) => setImmediate(resolve));
      calls++;
      if (this === main[0]) this.usable = false;
      return this === main[0] ? false : { messages: 1, unseen: 0 };
    },
  });
  await assert.rejects(readMail(fake, 'list_folders'), /조회에 실패/);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.ok(calls < 20);
});

test('순번 범위는 빈 메일함과 상하한, 잘못된 인자를 구분한다', () => {
  assert.equal(recentRange(0), null);
  assert.equal(recentRange(1), '1:1');
  assert.equal(recentRange(5), '1:5');
  assert.equal(recentRange(10, 10), '1:10');
  assert.equal(recentRange(1_000), '996:1000');
  assert.equal(recentRange(100_000, 1), '100000:100000');
  for (const exists of [
    -1,
    0.5,
    NaN,
    Infinity,
    null,
    undefined,
    '3',
    Number.MAX_SAFE_INTEGER + 1,
  ]) {
    assert.throws(() => recentRange(exists, 1), /크기/);
  }
  for (const limit of [0, 11, 1.5, '5']) assert.throws(() => recentRange(0, limit), /1~10/);
});

test('메일 수 변동과 조회 한도별로 실제 조회 결과가 같은 시점의 전체 수집 후 선별과 같다', async (t) => {
  let exists = 0;
  const m = mockImap(t, {
    mailboxOpen: async () => ({ exists, readOnly: true }),
    fetchAll: async (range) => {
      const [first, last] = range.split(':').map(Number);
      assert.ok(first >= 1 && first <= last && last <= exists && last - first < 10);
      // 서버가 순번대로 응답한다는 가정을 두지 않는다.
      return Array.from({ length: last - first + 1 }, (_, i) => ({
        seq: first + i,
        envelope: { subject: '회의' },
        internalDate: new Date(first + i),
      })).reverse();
    },
  });
  for (exists of [0, 1, 5, 10, 1_000, 100_000, 9, 11, 4, 6, 0]) {
    const full = Array.from({ length: exists }, (_, i) => i + 1).reverse();
    for (const limit of [1, 5, 10]) {
      const before = m.fetchAll.callCount();
      const result = await readMail(fake, 'recent_messages', { limit });
      assert.equal(m.fetchAll.callCount() - before, exists === 0 ? 0 : 1);
      assert.deepEqual(
        result.messages,
        full.slice(0, limit).map((seq) => ({
          subject: '회의',
          receivedAt: new Date(seq).toISOString(),
        })),
      );
    }
  }
});

test('TLS 전용으로 INBOX를 읽기 전용으로 열고 최신 범위의 메타데이터만 반환한다', async (t) => {
  const m = mockImap(t, {
    mailboxOpen: async () => ({ exists: 500, readOnly: true }),
    fetchAll: async () => [
      {
        seq: 499,
        envelope: { subject: '  회의\r\n일정', to: [fake.login] },
        uid: 9,
        source: 'private',
      },
      {
        seq: 500,
        envelope: { subject: '안\u0000내\u202e문', from: ['private'] },
        internalDate: new Date('2026-12-31T10:00:00+09:00'),
      },
    ],
  });
  const result = await readMail(fake, 'recent_messages', { limit: 2 });
  assert.deepEqual(result, {
    mode: 'naver',
    folder: 'INBOX',
    messages: [
      { subject: '안 내문', receivedAt: '2026-12-31T01:00:00.000Z' },
      { subject: '회의 일정', receivedAt: null },
    ],
  });
  const options = m.connect.calls[0].this.options;
  assert.equal(options.host, 'imap.naver.com');
  assert.equal(options.port, 993);
  assert.equal(options.secure, true);
  assert.equal(options.tls.rejectUnauthorized, true);
  assert.equal(options.logger, false);
  assert.equal(options.emitLogs, false);
  assert.equal(options.logRaw, false);
  assert.deepEqual(m.mailboxOpen.calls[0].arguments, ['INBOX', { readOnly: true }]);
  assert.deepEqual(m.fetchAll.calls[0].arguments, [
    '499:500',
    { envelope: true, internalDate: true },
  ]);
  assert.equal(m.logout.callCount(), 1);
  assert.equal(m.close.callCount(), 1);
});

test('빈 INBOX에서는 FETCH를 생략하고 잘못된 메일함 상태에서는 중단한다', async (t) => {
  const boxes = [{ exists: 0, readOnly: true }, { exists: 1, readOnly: false }, {}];
  const m = mockImap(t, { mailboxOpen: async () => boxes.shift() });
  assert.deepEqual((await readMail(fake, 'recent_messages')).messages, []);
  await assert.rejects(readMail(fake, 'recent_messages'));
  await assert.rejects(readMail(fake, 'recent_messages'));
  assert.equal(m.fetchAll.callCount(), 0);
  assert.equal(m.close.callCount(), 3);
});

test('제목은 그대로 보여 주고 인증번호와 자격증명 값만 가리며 길이를 제한한다', async (t) => {
  const titles = [
    '인\u200b 증 코 드 A1B2C3',
    '１ ２ ３ ４ ５ ６',
    '12,000원 카드 결제 안내',
    '은행 계좌 개설 안내',
    '로그인 https://example.com/session/1',
    fake.login + '님, 안녕하세요',
    fake.password,
    '가'.repeat(1025),
    '📨'.repeat(150),
    null,
  ];
  const m = mockImap(t, {
    mailboxOpen: async () => ({ exists: titles.length, readOnly: true }),
    fetchAll: async () =>
      titles.map((subject, i) => ({ seq: titles.length - i, envelope: { subject } })),
  });
  const { messages } = await readMail(fake, 'recent_messages', { limit: 10 });
  assert.deepEqual(
    messages.map((row) => row.subject),
    [
      '인 증 코 드 ' + hidden,
      hidden,
      '12,000원 카드 결제 안내',
      '은행 계좌 개설 안내',
      '로그인 https://example.com/' + hidden,
      hidden + '님, 안녕하세요',
      hidden,
      hidden,
      '📨'.repeat(120),
      '(제목 없음)',
    ],
  );
  assert.equal(m.fetchAll.calls[0].arguments[0], '1:10');
});

test('연결 예외와 error 이벤트에서 원문을 버리고 항상 소켓을 닫는다', async (t) => {
  let attempts = 0;
  const m = mockImap(t, {
    connect: async function () {
      if (attempts++ === 0) throw new Error(fake.password);
      this.emit('error', new Error(fake.login));
      await new Promise(() => {});
    },
    close: () => {
      throw new Error(fake.password);
    },
  });
  for (let i = 0; i < 2; i++) {
    await assert.rejects(readMail(fake, 'list_folders'), (err) => {
      assert.match(err.message, /조회에 실패/);
      assert.equal(err.cause, undefined);
      assert.doesNotMatch(err.stack, /mockreader|only-for-mock/);
      return true;
    });
  }
  assert.equal(m.close.callCount(), 2);
});

test('응답이 없는 연결도 20초 상한에서 정리한다', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const m = mockImap(t, { connect: () => new Promise(() => {}) });
  const pending = readMail(fake, 'list_folders');
  t.mock.timers.tick(20_000);
  await assert.rejects(pending, /조회에 실패/);
  assert.equal(m.close.callCount(), 1);
});

test('메뉴에서 단축 또는 정규화된 표시 이름을 실제 이동 경로와 혼동하지 않는다', async (t) => {
  const exact = '가'.repeat(120);
  mockImap(t, {
    list: async () =>
      ['INBOX', '기획  팀', '기획 팀', 'Ａ', 'A', '업무\u202e', '보안', exact, exact + 'X'].map(
        (path) => ({ path }),
      ),
  });
  const menu = await readMail(fake, 'list_folders', {}, 'selection');
  assert.deepEqual(
    menu.folders.map((row) => row.name),
    ['INBOX', hidden, '기획 팀', hidden, 'A', hidden, '보안', exact, hidden],
  );
});
