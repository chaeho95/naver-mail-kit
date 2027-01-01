import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { ImapFlow } from 'imapflow';
import nodemailer from 'nodemailer';
import { approvals } from '../src/approval.ts';
import { policyMenu } from '../src/policy-menu.ts';
import { readPolicy, setPolicy } from '../src/policy.ts';
import { store } from '../src/state.ts';

const empty = (owner) => ({ owner, moves: [], read: [], recipients: [] });
const confirm = (prompt) => {
  const match = prompt.match(/\b[1-9]\d{3}\b/u);
  assert.ok(match, 'A four-digit confirmation must be shown in the terminal prompt');
  return match[0];
};

function fixture(t) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'nmail-policy-menu-')));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const state = store(join(home, '.nmail-ip'));
  const account = { id: randomUUID(), login: 'local.fixture', password: randomUUID() };
  const deny = () => assert.fail('The policy editor must not connect to a mail server');
  const imap = t.mock.method(ImapFlow.prototype, 'connect', deny);
  const smtp = t.mock.method(nodemailer, 'createTransport', deny);
  const output = [];
  t.mock.method(console, 'log', (...args) => output.push(args.join(' ')));
  t.after(() => {
    assert.equal(imap.mock.callCount(), 0);
    assert.equal(smtp.mock.callCount(), 0);
    for (const secret of [
      account.id,
      account.password,
      account.login,
      'private-subject',
      'private-body',
    ])
      assert.ok(!output.join('\n').includes(secret));
  });
  async function menu(language, ...answers) {
    const start = output.length;
    await policyMenu(
      state,
      async (prompt) => {
        assert.ok(answers.length, 'Unexpected prompt: ' + prompt);
        const next = answers.shift();
        return typeof next === 'function' ? next(prompt, output.slice(start).join('\n')) : next;
      },
      language,
    );
    assert.equal(answers.length, 0, 'The menu ended before processing all input');
    return output.slice(start).join('\n');
  }
  return { state, account, menu };
}

for (const lang of ['ko', 'en']) {
  const ko = lang === 'ko';
  test(
    lang + ' • 최종 확인 전에는 발송·이동·읽음 설정과 기존 대기 요청을 바꾸지 않는다',
    async (t) => {
      const { state, menu } = fixture(t);
      const queue = approvals(state, 'demo');
      const pending = queue.propose({
        type: 'send',
        to: 'Case@example.org',
        subject: 'private-subject',
        text: 'private-body',
      });
      const log = await menu(
        lang,
        '1',
        '1',
        'INBOX',
        '업무',
        '2',
        'Sent',
        '3',
        'Case@example.org',
        '6',
        (prompt, output) => {
          assert.equal(readPolicy(state, 'demo'), undefined);
          assert.match(output, /autoApprove:true/);
          assert.match(output, /Vercel/);
          assert.match(output, ko ? /모든 로컬.*공인 IP/ : /all local.*public IP/);
          assert.match(output, ko ? /기존 승인 대기 요청/ : /Existing pending requests/);
          assert.match(output, ko ? /발송은 취소할 수 없습니다/ : /cannot be undone/);
          assert.match(output, /"INBOX" → "업무"/);
          assert.match(output, /Case@example\.org/);
          return confirm(prompt);
        },
      );
      assert.match(log, ko ? /저장했습니다/ : /settings saved/);
      assert.deepEqual(readPolicy(state, 'demo'), {
        owner: 'demo',
        moves: [{ from: 'INBOX', to: '업무' }],
        read: ['Sent'],
        recipients: ['Case@example.org'],
      });
      assert.deepEqual(
        queue.pending().map((row) => row.id),
        [pending],
      );
      queue.cancel(pending);
    },
  );

  test(lang + ' • 보기, 선택 삭제·교체, 전체 삭제 및 저장 취소', async (t) => {
    const { state, menu } = fixture(t);
    const initial = {
      ...empty('demo'),
      moves: [{ from: '업무', to: 'INBOX' }],
      read: ['INBOX'],
      recipients: ['old@example.org'],
    };
    setPolicy(state, initial);
    assert.match(await menu(lang, '1', '0'), /old@example\.org/);
    await menu(lang, '1', '5', '0');
    assert.deepEqual(readPolicy(state, 'demo'), initial);
    for (const cancel of ['', '0000']) {
      assert.match(
        await menu(lang, '1', '5', '6', cancel),
        ko ? /저장하지 않았습니다/ : /Nothing was saved/,
      );
      assert.deepEqual(readPolicy(state, 'demo'), initial);
    }
    await menu(
      lang,
      '1',
      '4',
      '99',
      '4',
      '3',
      '3',
      'new@example.org',
      '4',
      '2',
      '4',
      '1',
      '6',
      confirm,
    );
    assert.deepEqual(readPolicy(state, 'demo'), {
      ...empty('demo'),
      recipients: ['new@example.org'],
    });
    await menu(lang, '1', '5', '6', confirm);
    assert.equal(readPolicy(state, 'demo'), undefined);
  });
}

test('모의 계정과 연습 규칙을 분리하고 잘못된 폴더, 주소, 중복을 거부한다', async (t) => {
  const { state, account, menu } = fixture(t);
  await menu('ko', '0');
  assert.match(await menu('en', '2'), /link your Naver account/);
  setPolicy(state, { ...empty('demo'), read: ['INBOX'] });
  state.save('account.json', account);
  const invalid = [
    '*',
    'Inbox',
    'folder?',
    ' hidden',
    'hidden ',
    'hidden\nvalue',
    'ab\u200dc',
    'x'.repeat(257),
  ];
  const invalidAddress = [
    'many@example.org,second@example.org',
    'x?@example.org',
    '*@example.org',
    ' x@example.org',
    'x@example.org ',
  ];
  const log = await menu(
    'en',
    '2',
    ...invalid.flatMap((name) => ['2', name]),
    ...invalidAddress.flatMap((to) => ['3', to]),
    '1',
    'Work',
    'work',
    '1',
    'INBOX',
    'Important',
    '1',
    'INBOX',
    'Important',
    '2',
    'Team projects',
    '2',
    'Team projects',
    '3',
    'First@example.org',
    '3',
    'First@example.org',
    '3',
    'first@example.org',
    '6',
    confirm,
  );
  assert.match(log, /two different folders/);
  assert.match(log, /already listed/);
  assert.deepEqual(readPolicy(state, account.id), {
    owner: account.id,
    moves: [{ from: 'INBOX', to: 'Important' }],
    read: ['Team projects'],
    recipients: ['First@example.org', 'first@example.org'],
  });
  await menu('ko', '2', '5', '6', confirm);
  assert.equal(readPolicy(state, account.id), undefined);
  assert.deepEqual(readPolicy(state, 'demo'), { ...empty('demo'), read: ['INBOX'] });
});

test('각 종류별 30개 상한과 빈 입력 취소를 지킨다', async (t) => {
  const { state, account, menu } = fixture(t);
  state.save('account.json', account);
  const list = Array.from({ length: 30 }, (_, i) => String(i + 1));
  const full = {
    owner: account.id,
    moves: list.map((n) => ({ from: 'INBOX', to: 'folder' + n })),
    read: list,
    recipients: list.map((n) => 'user' + n + '@example.org'),
  };
  setPolicy(state, full);
  const log = await menu(
    'ko',
    '2',
    '1',
    '',
    '1',
    'INBOX',
    '',
    '2',
    '',
    '3',
    '',
    '1',
    'INBOX',
    'other',
    '2',
    'other',
    '3',
    'other@example.org',
    '6',
  );
  assert.equal(log.match(/최대 30개/gu)?.length, 3);
  assert.deepEqual(readPolicy(state, account.id), full);
});

test('확인 중 연결을 해제하거나 다른 창에서 저장하면 덮어쓰지 않는다', async (t) => {
  const { state, account, menu } = fixture(t);
  state.save('account.json', account);
  const changed = await menu('ko', '2', '2', 'INBOX', '6', (prompt) => {
    state.remove('account.json');
    return confirm(prompt);
  });
  assert.match(changed, /바뀌어 저장하지 않았습니다/);
  state.save('account.json', account);
  assert.equal(readPolicy(state, account.id), undefined);
  const newer = { ...empty('demo'), read: ['Sent'] };
  await menu('en', '1', '2', 'INBOX', '6', (prompt) => {
    setPolicy(state, newer);
    return confirm(prompt);
  });
  assert.deepEqual(readPolicy(state, 'demo'), newer);
});
