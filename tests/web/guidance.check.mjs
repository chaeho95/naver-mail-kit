import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openPage } from './dom.mjs';

const checks = (root) =>
  root.querySelectorAll('input').filter((input) => input.type === 'checkbox');

test('한국어와 영어로 최초 등록, AI 조회, 원본 폴더와 알림 범위를 안내한다', async (t) => {
  const { screen } = openPage(t);
  const { accessViews } = await import('../../web/views/access/index.js');
  const { consent } = await import('../../web/views/consent/index.js');
  const { sortPanel } = await import('../../web/widgets/sorting/index.js');
  const { securityPanel } = await import('../../web/widgets/security/index.js');
  const { switchLanguage } = await import('../../web/shared/lib/locale.js');
  const load = () => assert.fail('안내 중 재요청 금지');
  const client = 'Example';
  const redirect = 'https://example.org/return';
  const sourceWarning = /받은메일함 외의 폴더|folders other than INBOX/;
  const plan = {
    total: 500,
    client,
    expires: Date.now() + 300_000,
    destinations: { delivery: '배송' },
    rules: [],
    folders: ['INBOX'],
    state: 'pending',
  };
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const english of [false, true]) {
    const match = (text, ko, en) => assert.match(text, english ? en : ko);
    accessViews(load).setup();
    match(screen.textContent, /Production에 저장한/, /saved in Vercel for Production/);
    match(screen.textContent, /먼저 등록/, /could register first/);
    const scopes = ['mail:read'];
    consent('id', 'fixture@example.org', { client, redirect, scopes });
    match(screen.textContent, /여러 번 조회/, /repeatedly read/);
    match(screen.textContent, /로그아웃해도/, /Signing out leaves/);
    assert.equal(checks(screen).length, 0);
    scopes.push('mail:prepare');
    consent('id', 'fixture@example.org', { client, redirect, scopes });
    const changes = checks(screen);
    assert.equal(changes.length, 1);
    assert.ok(!changes[0].checked);

    const inbox = sortPanel(plan, true, load);
    assert.doesNotMatch(inbox.textContent, sourceWarning);
    match(inbox.textContent, /본문에 민감한 정보/, /does not check bodies/);
    match(inbox.textContent, /되돌릴 수 없습니다/, /cannot undo/);
    assert.equal(checks(inbox)[0].required, true);
    const job = { ...plan, folders: ['INBOX', '정리한 메일'] };
    const pending = sortPanel(job, true, load).textContent;
    assert.match(pending, sourceWarning);
    match(pending, /이미 정리한/, /Previously sorted/);
    const counts = { scanned: 1, moved: 1, review: 0, unconfirmed: 0 };
    const paused = sortPanel({ ...job, ...counts, state: 'paused' }, true, load).textContent;
    match(paused, /원본 폴더를 다시 확인/, /before resuming/);
    assert.doesNotMatch(paused, /정리 계획 거절|Reject sorting plan/);
    const running = sortPanel({ ...job, ...counts, state: 'running' }, true, load).textContent;
    match(running, /정리 중지/, /Stop sorting/);
    assert.doesNotMatch(running, /일괄 승인하고 시작|Approve and start/);

    const missing = (access) => sortPanel(undefined, true, load, access).textContent;
    match(missing('none'), /먼저 AI를 연결/, /Connect an AI before/);
    match(missing('read-only'), /요청할 권한이 없습니다/, /No connected AI can request/);
    assert.doesNotMatch(missing('ready'), /먼저 AI를|권한이 없습니다|Connect an AI|No connected/);
    match(securityPanel([]).textContent, /지연되거나 누락/, /delayed or fail/);
    switchLanguage();
  }
});
