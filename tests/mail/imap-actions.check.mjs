import {
  changeMail,
  inspectMail,
  messageText,
  selectMail,
} from '../../src/entities/mailbox/index.ts';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import { ImapFlow } from 'imapflow';
import { getMessage } from '../../src/features/local-mail/index.ts';

const account = { login: 'test-only', password: 'mock-only' };
const ref = { folder: 'INBOX', uid: 21, uidValidity: '72' };
const move = { type: 'move', destination: '보관' };
const read = { type: 'read', seen: true };
const plain = { type: 'text/plain' };

// 실제 연결을 만드는 connect와 모든 조회 및 변경 메서드를 교체한다.
function mockImap(t, overrides = {}) {
  let seen = false;
  const methods = {
    connect: async function () {
      this.capabilities.set('MOVE', true);
    },
    mailboxOpen: async (path, { readOnly }) => ({ path, readOnly, uidValidity: 72n, exists: 145 }),
    fetchAll: async () => [],
    fetchOne: async () => ({
      uid: 21,
      flags: new Set(seen ? ['\\Seen'] : []),
      bodyStructure: plain,
    }),
    messageFlagsAdd: async () => {
      seen = true;
      return true;
    },
    messageFlagsRemove: async () => {
      seen = false;
      return true;
    },
    messageMove: async () => ({
      destination: '보관',
      uidValidity: 100n,
      uidMap: new Map([[21, 39]]),
    }),
    messageCopy: async () => assert.fail('복사 금지'),
    messageDelete: async () => assert.fail('삭제 금지'),
    download: async () => ({
      meta: { contentType: 'text/plain' },
      content: Readable.from([Buffer.from('안녕하세요')]),
    }),
    logout: async () => {},
    close: () => {},
    ...overrides,
  };
  return Object.fromEntries(
    Object.entries(methods).map(([key, method]) => [
      key,
      t.mock.method(ImapFlow.prototype, key, method).mock,
    ]),
  );
}

test('목록 조회는 EXAMINE과 지정한 개수의 메타데이터만 사용한다', async (t) => {
  const m = mockImap(t, {
    fetchAll: async () => [
      {
        seq: 144,
        uid: 350,
        flags: new Set(),
        envelope: { subject: '지난 회의', from: ['private'] },
      },
      { seq: 145, uid: 460, flags: new Set(['\\Seen']), internalDate: new Date(0) },
    ],
  });
  assert.deepEqual(await selectMail(account, '업무', 2), [
    {
      uid: 460,
      uidValidity: '72',
      folder: '업무',
      seen: true,
      subject: '',
      receivedAt: new Date(0).toISOString(),
    },
    {
      uid: 350,
      uidValidity: '72',
      folder: '업무',
      seen: false,
      subject: '지난 회의',
      receivedAt: null,
    },
  ]);
  const settings = m.connect.calls[0].this.options;
  assert.equal(settings.host, 'imap.naver.com');
  assert.equal(settings.port, 993);
  assert.equal(settings.secure, true);
  assert.equal(settings.tls.rejectUnauthorized, true);
  assert.equal(settings.logger, false);
  assert.deepEqual(m.mailboxOpen.calls[0].arguments, ['업무', { readOnly: true }]);
  assert.deepEqual(m.fetchAll.calls[0].arguments, [
    '144:145',
    { uid: true, flags: true, envelope: true, internalDate: true },
  ]);
  assert.equal(m.download.callCount(), 0);
  assert.equal(m.close.callCount(), 1);
});

test('범위, 잘못된 UID, 지정하지 않은 변경은 연결 전에 거절한다', async (t) => {
  const m = mockImap(t);
  for (const uid of [0, 1.1, 2 ** 32, '1:*', '1,2', NaN]) {
    await assert.rejects(changeMail(account, { ...ref, uid }, move));
    await assert.rejects(messageText(account, { ...ref, uid }));
  }
  for (const action of [
    { type: 'delete' },
    { type: 'read', seen: 'false' },
    { type: 'move', destination: 'inbox' },
    { type: 'move', destination: 'x\r\ny' },
  ])
    await assert.rejects(changeMail(account, ref, action));
  for (const limit of [0, 101, 2.5, '1']) await assert.rejects(selectMail(account, 'INBOX', limit));
  assert.equal(m.connect.callCount(), 0);
});

test('승인 전 조회는 제목과 보낸 주소를 한 줄로 표시하며 본문을 가져오지 않는다', async (t) => {
  const m = mockImap(t, {
    fetchOne: async () => ({
      uid: 21,
      flags: new Set(['\\Seen']),
      internalDate: new Date(0),
      envelope: {
        subject: '회의\r\n\u202e안내',
        from: [{ name: '표시 이름', address: 'fake@example.invalid' }],
      },
    }),
  });
  assert.deepEqual(await inspectMail(account, ref), {
    subject: '회의 안내',
    from: 'fake@example.invalid',
    receivedAt: new Date(0).toISOString(),
    seen: true,
  });
  assert.deepEqual(m.mailboxOpen.calls[0].arguments, ['INBOX', { readOnly: true }]);
  assert.deepEqual(m.fetchOne.calls[0].arguments, [
    21,
    { uid: true, flags: true, envelope: true, internalDate: true },
    { uid: true },
  ]);
  assert.equal(m.download.callCount(), 0);
  assert.equal(m.messageFlagsAdd.callCount(), 0);
});

test('만료된 UIDVALIDITY 또는 다른 UID면 변경도 본문 조회도 하지 않는다', async (t) => {
  const m = mockImap(t, {
    fetchOne: async () => ({ uid: 22, flags: new Set(), bodyStructure: plain }),
  });
  for (const target of [{ ...ref, uidValidity: '71' }, ref]) {
    await assert.rejects(changeMail(account, target, move));
    await assert.rejects(changeMail(account, target, read));
    await assert.rejects(messageText(account, target));
    await assert.rejects(inspectMail(account, target));
  }
  assert.equal(m.fetchOne.callCount(), 4);
  for (const key of ['messageMove', 'messageFlagsAdd', 'messageFlagsRemove', 'download']) {
    assert.equal(m[key].callCount(), 0);
  }
});

test('MOVE 미지원 시 복사와 삭제로 대체하지 않는다', async (t) => {
  const m = mockImap(t, {
    connect: async function () {
      this.capabilities.clear();
    },
  });
  await assert.rejects(changeMail(account, ref, move));
  for (const key of ['messageMove', 'messageCopy', 'messageDelete'])
    assert.equal(m[key].callCount(), 0);
});

test('MOVE는 UID 한 건을 이동하고 대상 메일함의 새 참조를 돌려준다', async (t) => {
  const m = mockImap(t);
  const result = await changeMail(account, ref, move);
  assert.deepEqual(result, { undoRef: { folder: '보관', uidValidity: '100', uid: 39 } });
  assert.deepEqual(m.mailboxOpen.calls[0].arguments, ['INBOX', { readOnly: false }]);
  assert.deepEqual(m.fetchOne.calls[0].arguments, [21, { uid: true, flags: true }, { uid: true }]);
  assert.deepEqual(m.messageMove.calls[0].arguments, [21, '보관', { uid: true }]);
  assert.equal(m.messageMove.callCount(), 1);
});

test('목적지의 정확한 UID 대응 없이는 원복 참조를 추측하지 않는다', async (t) => {
  const records = [
    {},
    { uidMap: new Map([[21, 39]]) },
    { uidValidity: 100n, uidMap: new Map([[1, 5]]) },
  ];
  const m = mockImap(t, { messageMove: async () => records.shift() });
  for (let i = 0; i < 3; i++) assert.deepEqual(await changeMail(account, ref, move), {});
  assert.equal(m.messageMove.callCount(), 3);
});

test('읽음과 안 읽음은 기존 값을 반환하고 변경이 필요할 때만 Seen 한 개를 수정한다', async (t) => {
  const m = mockImap(t);
  assert.deepEqual(await changeMail(account, ref, read), { priorSeen: false });
  assert.deepEqual(await changeMail(account, ref, read), { priorSeen: true });
  assert.deepEqual(await changeMail(account, ref, { type: 'read', seen: false }), {
    priorSeen: true,
  });
  for (const op of [m.messageFlagsAdd, m.messageFlagsRemove]) {
    assert.equal(op.callCount(), 1);
    assert.deepEqual(op.calls[0].arguments, [21, ['\\Seen'], { uid: true }]);
  }
  assert.equal(m.fetchOne.callCount(), 5);
});

test('변경 실패나 네트워크 예외에 원본 정보가 노출되지 않고 재시도하지 않는다', async (t) => {
  const m = mockImap(t, {
    messageMove: async () => {
      throw new Error(account.password);
    },
    messageFlagsAdd: async () => false,
  });
  for (const action of [read, move]) {
    await assert.rejects(changeMail(account, ref, action), (err) => {
      assert.doesNotMatch(err.stack, /mock-only/);
      assert.equal(err.cause, undefined);
      return true;
    });
  }
  assert.equal(m.messageMove.callCount(), 1);
  assert.equal(m.messageFlagsAdd.callCount(), 1);
  assert.equal(m.close.callCount(), 2);
});

test('본문은 읽기 전용으로 중첩된 평문 파트만 MIME 디코딩한다', async (t) => {
  const bodyStructure = {
    type: 'multipart/mixed',
    childNodes: [
      { type: 'message/rfc822', childNodes: [{ ...plain, part: '1.1' }] },
      { ...plain, part: '2', disposition: 'attachment' },
      {
        type: 'multipart/alternative',
        childNodes: [
          { type: 'text/html', part: '3.1' },
          { ...plain, part: '3.2' },
        ],
      },
    ],
  };
  const m = mockImap(t, { fetchOne: async () => ({ uid: 21, bodyStructure }) });
  assert.deepEqual(await messageText(account, ref), { subject: '', text: '안녕하세요' });
  assert.deepEqual(m.mailboxOpen.calls[0].arguments, ['INBOX', { readOnly: true }]);
  assert.deepEqual(m.fetchOne.calls[0].arguments, [
    21,
    { uid: true, bodyStructure: true, envelope: true },
    { uid: true },
  ]);
  assert.deepEqual(m.download.calls[0].arguments, [
    21,
    '3.2',
    { uid: true, decodeText: true, maxBytes: 16384, chunkSize: 4096 },
  ]);
  assert.equal(m.messageFlagsAdd.callCount(), 0);
});

test('HTML, 이름이 있는 파일, 첨부된 하위 MIME 트리와 비정상 파트는 받지 않는다', async (t) => {
  const parts = [
    { type: 'text/html' },
    { ...plain, parameters: { name: 'file.txt' } },
    { ...plain, dispositionParameters: { filename: 'part.txt' } },
    { type: 'multipart/mixed', disposition: 'attachment', childNodes: [{ ...plain, part: '1' }] },
    { ...plain, part: '1.MIME' },
    undefined,
  ];
  const m = mockImap(t, { fetchOne: async () => ({ uid: 21, bodyStructure: parts.shift() }) });
  while (parts.length) assert.equal((await messageText(account, ref)).text, '');
  assert.equal(m.download.callCount(), 0);
});

test('단일 본문은 최대 16KiB로 자르고 잘린 UTF-8 문자와 잘못된 MIME 응답을 버린다', async (t) => {
  const responses = [
    {
      meta: { contentType: 'text/plain' },
      content: Readable.from([Buffer.from('한'.repeat(6000))]),
    },
    { meta: { contentType: 'text/html' }, content: Readable.from([Buffer.from('private')]) },
    {
      meta: { contentType: 'text/plain', filename: 'file.txt' },
      content: Readable.from([Buffer.from('private')]),
    },
  ];
  const m = mockImap(t, { download: async () => responses.shift() });
  assert.deepEqual(await messageText(account, ref), {
    subject: '',
    text: '한'.repeat(Math.floor(16384 / 3)),
    cut: true,
  });
  assert.equal(m.download.calls[0].arguments[1], '1');
  assert.equal((await messageText(account, ref)).text, '');
  assert.equal((await messageText(account, ref)).text, '');
});

test('시간 초과 후 뒤늦게 UID 조회가 완료되어도 변경을 실행하지 않는다', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const started = Promise.withResolvers();
  const pending = Promise.withResolvers();
  const m = mockImap(t, {
    fetchOne: async () => {
      started.resolve();
      return pending.promise;
    },
  });
  const result = changeMail(account, ref, move);
  await started.promise;
  t.mock.timers.tick(20000);
  await assert.rejects(result);
  pending.resolve({ uid: 21, flags: new Set() });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(m.messageMove.callCount(), 0);
  assert.equal(m.close.callCount(), 1);
});

for (const brand of ['Naver Mail Kit', 'Naver Mail MCP', 'Naver Agent Kit']) {
  test(brand + ' 자체 인증 메일은 본문 다운로드 전에 차단한다', async (t) => {
    const m = mockImap(t, {
      fetchOne: async () => ({
        uid: 21,
        envelope: { subject: brand + ' 이메일 인증' },
        bodyStructure: plain,
      }),
    });
    assert.equal((await messageText(account, ref)).text, null);
    const shown = await getMessage(account, undefined, ref);
    assert.match(shown.text, /^\[민감 정보 보호\] 내 서버가 보낸 보안 메일입니다/);
    assert.match(shown.subject, new RegExp(brand));
    assert.equal(m.download.callCount(), 0);
  });

  test(brand + ' 설치 확인과 비정상 접근 경보를 메일 도구로 다운로드하지 않는다', async (t) => {
    const m = mockImap(t, {
      fetchOne: async () => ({
        uid: 21,
        envelope: { subject: '[' + brand + '] 보안 알림 - 설치 및 패스키 등록 완료' },
        bodyStructure: plain,
      }),
    });
    assert.equal((await messageText(account, ref)).text, null);
    const shown = await getMessage(account, undefined, ref);
    assert.match(shown.text, /^\[민감 정보 보호\] 내 서버가 보낸 보안 메일입니다/);
    assert.match(shown.subject, new RegExp(brand));
    assert.equal(m.download.callCount(), 0);
  });
}
