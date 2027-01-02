import assert from 'node:assert/strict';
import { test } from 'node:test';
import { digest, memoryVault, randomId } from '../../src/entities/mailbox/index.ts';
import { manage } from '../../src/features/manage-access/index.ts';
import { switchLanguage } from '../../web/shared/lib/locale.js';
import { usageAlert, usagePanel } from '../../web/widgets/usage/index.js';
import { openPage } from './dom.mjs';

const limits = { commands: 300_000, ticks: 2_000, bytes: 4_000_000_000 };
const month = '2027-01';

test('월 사용량은 소유자 인증 후 기존 저장소 조회를 재사용하고 지난달 집계를 제외한다', async (t) => {
  const vault = memoryVault();
  const session = randomId();
  await vault.change((state) => {
    state.owner.active = { account: { login: 'fixture', password: randomId() } };
    state.owner.session = { token: digest(session), end: Date.now() + 900_000 };
    state.sortBudget = { month, ticks: 1600, bytes: 3_200_000_000, notices: 15 };
  });
  const read = t.mock.method(vault, 'read');
  const usage = t.mock.method(vault, 'usage', async () => ({ month, commands: 240_000 }));
  const get = (token = session) => manage({ vault }, 'connections', {}, token);
  const result = await get();
  assert.deepEqual(result.usage, {
    month,
    commands: 240_000,
    ticks: 1600,
    bytes: 3_200_000_000,
    limits,
  });
  assert.equal(read.mock.callCount(), 1);
  assert.equal(usage.mock.callCount(), 1);
  await assert.rejects(get(randomId()), { code: 'unauthorized' });
  assert.equal(usage.mock.callCount(), 1);
  usage.mock.mockImplementation(async () => ({ month: '2027-02', commands: 12 }));
  assert.deepEqual((await get()).usage, {
    month: '2027-02',
    commands: 12,
    ticks: 0,
    bytes: 0,
    limits,
  });
  usage.mock.mockImplementation(async () => {
    throw Error('offline');
  });
  assert.equal((await get()).usage, null);
});

test('정리 중지 기준의 80%와 Free 80%를 구분하고 두 언어에서 설치 코드가 남은 경우만 안내한다', async (t) => {
  const { screen } = openPage(t);
  const { dashboard } = await import('../../web/views/dashboard/index.js');
  const below = { month, limits, commands: 239_999, ticks: 1599, bytes: 3_199_999_999 };
  const alert = (fields) => usageAlert({ ...below, ...fields }).textContent;
  assert.equal(usageAlert(below), null);
  assert.equal(usageAlert(null), null);
  assert.match(usagePanel(null).textContent, /확인할 수 없습니다/);
  for (const [key, value, text] of [
    ['commands', 240_000, /Redis 명령/],
    ['ticks', 1600, /정리 처리 횟수/],
    ['bytes', 3_200_000_000, /예상 통신량/],
  ]) {
    const early = alert({ [key]: value });
    assert.match(early, text);
    assert.match(early, /가까워졌습니다/);
    assert.doesNotMatch(early, /Free/);
    assert.match(alert({ [key]: limits[key] }), /도달했습니다/);
  }
  assert.doesNotMatch(alert({ commands: 399_999 }), /Free/);
  assert.match(alert({ commands: 400_000 }), /Free 기준의 80%/);
  const figures = usagePanel({ ...below, commands: 400_000, bytes: 3_999_999_999 });
  const bars = figures.querySelectorAll('progress');
  assert.deepEqual(
    bars.map((bar) => bar.max),
    [...Object.values(limits), 500_000],
  );
  assert.ok(bars.every((bar) => bar.getAttribute('aria-label')));
  assert.equal(bars[0].value, limits.commands);
  assert.match(bars[0].getAttribute('aria-valuetext'), /400,000/);
  assert.equal(bars[2].getAttribute('aria-valuetext'), '3.999 GB / 4 GB');
  // 한도 바로 아래의 값을 도달한 것처럼 올림하지 않는다.
  assert.match(figures.textContent, /99%/);
  const display = (setupEnabled) => {
    dashboard(
      'fixture@example.org',
      { connections: [], usage: { ...below, ticks: 1600 }, setupEnabled },
      [],
      () => {},
    );
    return screen.textContent;
  };
  assert.doesNotMatch(display(false), /NMAIL_SETUP_CODE/);
  assert.doesNotMatch(display('true'), /NMAIL_SETUP_CODE/);
  assert.match(display(true), /NMAIL_SETUP_CODE만 삭제/);
  switchLanguage();
  t.after(switchLanguage);
  assert.match(display(true), /Remove only NMAIL_SETUP_CODE/);
  assert.match(display(false), /sorting steps/);
  assert.match(alert({ commands: 400_000 }), /80% of the Free/);
});
