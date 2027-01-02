import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openPage, serve, settle } from './dom.mjs';

const connection = { id: 'example-grant-a1b2c3', client: 'ChatGPT' };
const markup = '<img src=x onerror=alert(1)>';
const move = {
  id: 'move',
  count: 2,
  connection,
  request: { type: 'move', folder: 'INBOX', destination: '배송' },
};
const letter = {
  id: 'send',
  count: 1,
  connection,
  request: { type: 'send', to: 'friend@example.org', subject: '점심', text: markup },
};
const mails = [
  { uid: 8, from: 'shop@example.org', subject: markup },
  { uid: 7, from: '', subject: '' },
];

test('내용을 확인하기 전에는 승인할 수 없고 승인은 한 번만 보내며 결과가 불분명하면 반복하지 않는다', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: Date.now() });
  const page = openPage(t);
  const { pendingPanel } = await import('../../web/widgets/pending/index.js');
  const expires = Date.now() + 15 * 60_000;
  const items = [move, letter].map((item) => ({ ...item, expires }));
  const counts = [];
  let shownMails = mails.slice(0, 1);
  let approval = { message: 'approved', items: [items[1]] };
  const calls = serve(t, {
    preview: ({ id }) => {
      const { request } = items.find((item) => item.id === id);
      return { receipt: 'seen-' + id, request, ...(id === 'move' && { mails: shownMails }) };
    },
    approve: () => approval,
    pending: () => assert.fail('응답에 남은 요청이 있으면 다시 조회하지 않는다'),
  });
  const sent = (name) => calls.filter(([action]) => action === name).map(([, data]) => data);
  const load = () => assert.fail('새로고침 금지');
  page.screen.append(pendingPanel(items, load, (count) => counts.push(count)));
  const details = () =>
    page.screen.querySelectorAll('button').find((b) => /내용 확인/.test(b.textContent));

  assert.match(page.text(), /승인 대기 \(2\)/);
  assert.match(page.text(), /메일 2통 이동/);
  assert.match(page.text(), /ChatGPT #a1b2c3의 요청/);
  assert.match(page.text(), /14분 남음|15분 남음/);
  assert.doesNotMatch(page.text(), /승인하고 실행/);

  // 서버가 보여 준 메일 수가 요청과 다르면 승인 버튼을 열지 않는다.
  await details().onclick();
  assert.doesNotMatch(page.text(), /승인하고 실행/);
  assert.notEqual(page.error.textContent, '');

  shownMails = mails;
  await details().onclick();
  assert.equal(page.screen.querySelectorAll('img').length, 0);
  assert.ok(page.text().includes(markup));
  assert.match(page.text(), /\(제목 없음\)/);
  const approve = async (answer) => {
    const pending = page.press('2통 승인하고 실행');
    await settle();
    assert.match(page.document.querySelectorAll('dialog')[0].textContent, /INBOX.*배송/);
    page.press(answer);
    await pending;
  };
  await approve('돌아가기');
  assert.deepEqual(sent('approve'), []);
  await approve('승인하고 실행');
  assert.deepEqual(sent('approve'), [{ id: 'move', receipt: 'seen-move' }]);
  assert.equal(counts.at(-1), 1);
  assert.doesNotMatch(page.text(), /메일 2통 이동/);
  assert.match(page.status.textContent, /처리했습니다/);

  // 발송 결과를 모르면 요청을 화면에서 내리고 다시 누를 버튼을 남기지 않는다.
  approval = undefined;
  await details().onclick();
  assert.ok(page.text().includes(markup));
  assert.equal(page.screen.querySelectorAll('img').length, 0);
  const pending = page.press('승인하고 실행');
  await settle();
  page.press('승인하고 실행');
  await pending;
  assert.equal(sent('approve').length, 2);
  assert.match(page.error.textContent, /확인/);
  assert.equal(page.screen.querySelectorAll('.request').length, 0);
  assert.equal(counts.at(-1), 0);
});

test('승인 기한이 지난 요청은 버튼을 없애고 대기 건수에서 뺀다', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: Date.now() });
  const page = openPage(t);
  const { pendingPanel } = await import('../../web/widgets/pending/index.js?expiry');
  const counts = [];
  const expires = Date.now() + 61_000;
  const panel = pendingPanel(
    [{ ...letter, expires }],
    () => {},
    (count) => counts.push(count),
  );
  page.screen.append(panel);
  assert.match(page.text(), /1분 남음/);
  t.mock.timers.tick(2000);
  assert.match(page.text(), /1분 미만 남음/);
  t.mock.timers.tick(59_000);
  assert.match(page.text(), /승인 기한이 지났습니다/);
  assert.equal(panel.querySelector('.request').querySelectorAll('button').length, 0);
  assert.deepEqual(counts, [1, 0]);
});
