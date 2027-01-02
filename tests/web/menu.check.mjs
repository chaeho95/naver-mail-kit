import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openPage, serve, settle } from './dom.mjs';

const grant = (id, client, extra) => ({
  id,
  client,
  scopes: ['mail:read', 'mail:prepare'],
  ...extra,
});

test('메뉴는 한 화면만 보여 주고 처리한 요청을 되살리지 않으며 모르는 주소는 홈을 연다', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const page = openPage(t);
  const { bindScreen, show } = await import('../../web/shared/ui/screen.js');
  const { dashboard } = await import('../../web/views/dashboard/index.js');
  const expires = Date.now() + 300_000;
  const request = { type: 'move', folder: 'INBOX', destination: '배송' };
  const connection = { id: 'example-grant-a1b2c3', client: 'ChatGPT' };
  const items = [{ id: 'one', count: 1, expires, connection, request }];
  const notices = [{ kind: 'access', at: Date.now(), delivery: 'sent' }];
  const data = { connections: [grant('example-grant-a1b2c3', 'ChatGPT')], notices, usage: null };
  serve(t, { reject: { message: 'rejected', items: [] } });
  const load = () => assert.fail('메뉴 이동 중 재조회 금지');
  bindScreen({ login() {}, startScreen() {}, load, requiresLogin: false });
  show(() => dashboard('fixture@example.org', data, items, load), true);

  const panels = () => page.screen.children.filter((panel) => !panel.hidden);
  const title = () => panels()[0].querySelector('h1').textContent;
  const current = () =>
    page.rail.querySelectorAll('a').filter((link) => link.getAttribute('aria-current') === 'page');
  const open = (hash) => {
    page.location.hash = hash;
    page.send('hashchange');
    assert.equal(panels().length, 1);
    assert.equal(current().length, 1);
    assert.equal(page.document.activeElement, panels()[0].querySelector('h1'));
    return title();
  };
  const note = (index) => {
    const el = page.rail.querySelectorAll('.note')[index];
    return el.hidden ? '' : el.textContent;
  };
  assert.equal(title(), '홈');
  assert.match(page.account.textContent, /fixture@example.org/);
  assert.match(note(0), /^1 건 승인 대기/);
  assert.match(note(4), /^1 건 확인 필요/);
  for (const [hash, name] of [
    ['#sorting', '전체 메일 정리'],
    ['#ai', '내 AI 연결'],
    ['#usage', '이달의 Redis 사용량'],
    ['#security', '보안 알림'],
    ['#constructor', '홈'],
    ['#__proto__', '홈'],
    ['', '홈'],
  ]) {
    assert.equal(open(hash), name);
    assert.equal(page.document.title, name + ' | Naver Mail Kit');
  }
  await page.press('거절');
  assert.equal(note(0), '');
  open('#usage');
  open('#home');
  assert.match(panels()[0].textContent, /지금 승인할 요청이 없습니다/);
  assert.equal(page.buttons('거절').length, 0);
});

test('자동 승인은 켠 항목만 보내고 한도를 미리 정하지 않으며 저장 전에 범위를 다시 묻는다', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const page = openPage(t);
  const { connectionsPanel } = await import('../../web/widgets/connection/index.js?policy');
  let loads = 0;
  let answer = { error: 'recent_login' };
  const calls = serve(t, { policy: () => answer, loginOptions: { error: 'unavailable' } });
  const record = grant('example-grant-a1b2c3', 'ChatGPT');
  page.screen.append(connectionsPanel([record], async () => loads++));
  await page.press('자동 승인 설정');
  const form = page.screen.querySelector('form');
  const inputs = (name) => form.querySelectorAll('input').filter((input) => input.name === name);
  const toggles = form.querySelectorAll('input').filter((input) => input.type === 'checkbox');
  assert.equal(toggles.length, 3);
  assert.ok(toggles.every((toggle) => !toggle.checked));
  for (const name of ['max', 'hours']) assert.equal(inputs(name)[0].value, '');

  const turn = (index, on) => {
    toggles[index].checked = on;
    toggles[index].onchange();
  };
  const type = (name, value) => {
    const [input] = inputs(name);
    input.value = value;
    input.oninput?.({ target: input });
  };
  // 꺼 둔 발송 주소는 적혀 있어도 허용 범위에 넣지 않는다.
  turn(2, true);
  type('email0', 'friend@example.org');
  turn(2, false);
  await page.submit(form);
  assert.match(page.error.textContent, /\S/);
  assert.equal(calls.length, 0);

  turn(0, true);
  type('from0', 'INBOX');
  type('to0', '배송');
  page.buttons('100건')[0].onclick();
  page.buttons('3시간')[0].onclick();
  const save = async (button) => {
    await page.submit(form);
    const question = page.document.querySelectorAll('dialog')[0].textContent;
    page.press(button);
    await settle();
    return question;
  };
  const question = await save('돌아가기');
  assert.match(question, /3시간 동안 최대 100건/);
  assert.match(question, /INBOX.*배송/);
  assert.doesNotMatch(question, /friend@example.org/);
  assert.equal(calls.length, 0);

  const policy = { moves: [{ from: 'INBOX', to: '배송' }], read: [], send: [], max: 100, hours: 3 };
  await save('자동 승인 켜기');
  assert.deepEqual(calls.at(-1), ['policy', { id: record.id, policy }]);
  // 최근 로그인이 필요하면 입력한 범위를 남겨 둔 채 다시 로그인하게 한다.
  assert.equal(page.buttons('패스키로 다시 로그인').length, 1);
  assert.equal(inputs('to0')[0].value, '배송');
  assert.equal(loads, 0);

  answer = { message: 'updated' };
  await save('자동 승인 켜기');
  assert.equal(calls.length, 2);
  assert.equal(loads, 1);
});

test('정리 계획은 확인 창에서 동의한 뒤에만 시작하고 보낸 뒤에는 버튼을 남기지 않는다', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const page = openPage(t);
  const { sortPanel } = await import('../../web/widgets/sorting/index.js?control');
  let loads = 0;
  let answer = { message: 'updated' };
  const calls = serve(t, { sortApprove: () => answer, sortCancel: () => answer });
  const job = {
    id: 'plan',
    client: 'Claude',
    state: 'pending',
    total: 1240,
    expires: Date.now() + 300_000,
    folders: ['INBOX'],
    destinations: { delivery: '배송' },
    rules: [{ domain: 'example.org', category: 'delivery' }],
  };
  const draw = () => {
    page.screen.replaceChildren(sortPanel(job, true, async () => loads++));
    return page.screen.querySelector('form');
  };
  const choose = async (button) => {
    await settle();
    page.press(button);
    await settle();
  };
  let form = draw();
  await page.submit(form);
  assert.match(page.document.querySelectorAll('dialog')[0].textContent, /1,240통/);
  await choose('돌아가기');
  assert.equal(calls.length, 0);
  assert.equal(page.screen.querySelectorAll('form').length, 1);
  await page.submit(form);
  await choose('정리 시작');
  assert.deepEqual(calls, [['sortApprove', { id: 'plan' }]]);
  assert.equal(page.screen.querySelectorAll('form').length, 0);
  assert.equal(page.buttons('정리 계획 거절').length, 0);
  assert.equal(loads, 1);

  // 오래된 로그인으로는 시작하지 않고 다시 로그인하는 버튼만 보여 준다.
  answer = { error: 'recent_login' };
  form = draw();
  await page.submit(form);
  await choose('정리 시작');
  assert.equal(page.screen.querySelectorAll('form').length, 0);
  assert.equal(page.buttons('패스키로 다시 로그인').length, 1);
  assert.equal(loads, 1);

  answer = { message: 'updated' };
  draw();
  page.press('정리 계획 거절');
  await choose('계획 거절');
  assert.deepEqual(calls.at(-1), ['sortCancel', { id: 'plan' }]);
  assert.equal(loads, 2);
});
