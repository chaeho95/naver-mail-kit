import assert from 'node:assert/strict';
import { test } from 'node:test';

function element(type) {
  return {
    type,
    children: [],
    append(...items) {
      this.children.push(...items);
    },
    replaceChildren(...items) {
      this.children = items;
    },
    focus() {},
    setAttribute() {},
    querySelector: () => null,
  };
}
function content(item) {
  return typeof item === 'string' ? item : item.children.map(content).join(' ');
}
function controls(item, type) {
  if (typeof item === 'string') return [];
  if (item.type === type) return [item];
  return item.children.flatMap((child) => controls(child, type));
}

test('한국어와 영어로 최초 등록, AI 조회, 원본 폴더와 알림 범위를 안내한다', async (t) => {
  const nodes = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'document', previous);
    else delete globalThis.document;
  });
  globalThis.document = {
    createElement: element,
    getElementById(id) {
      if (!nodes.has(id)) nodes.set(id, element(id));
      return nodes.get(id);
    },
  };
  const { accessViews } = await import('../../web/views/access/index.js');
  const { consent } = await import('../../web/views/consent/index.js');
  const { sortPanel } = await import('../../web/widgets/sorting/index.js');
  const { securityPanel } = await import('../../web/widgets/security/index.js');
  const { switchLanguage } = await import('../../web/shared/lib/locale.js');
  const screen = nodes.get('screen');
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
    const { setup } = accessViews(load);
    setup();
    assert.match(
      content(screen),
      english ? /saved in Vercel for Production/ : /Production에 저장한/,
    );
    assert.match(content(screen), english ? /could register first/ : /먼저 등록/);
    const scopes = ['mail:read'];
    consent('id', 'fixture@example.org', { client, redirect, scopes });
    assert.match(content(screen), english ? /repeatedly read/ : /여러 번 조회/);
    assert.match(content(screen), english ? /Signing out leaves/ : /로그아웃해도/);
    assert.equal(controls(screen, 'checkbox').length, 0);
    scopes.push('mail:prepare');
    consent('id', 'fixture@example.org', { client, redirect, scopes });
    const changes = controls(screen, 'checkbox');
    assert.equal(changes.length, 1);
    assert.ok(!changes[0].checked);

    const inbox = sortPanel(plan, true, load);
    assert.doesNotMatch(content(inbox), sourceWarning);
    assert.match(content(inbox), english ? /does not check bodies/ : /본문에 민감한 정보/);
    assert.match(content(inbox), english ? /cannot undo/ : /되돌릴 수 없습니다/);
    assert.equal(controls(inbox, 'checkbox')[0].required, true);
    const job = { ...plan, folders: ['INBOX', '정리한 메일'] };
    const pending = content(sortPanel(job, true, load));
    assert.match(pending, sourceWarning);
    assert.match(pending, english ? /Previously sorted/ : /이미 정리한/);
    const paused = content(
      sortPanel(
        { ...job, state: 'paused', scanned: 1, moved: 1, review: 0, unconfirmed: 0 },
        true,
        load,
      ),
    );
    assert.match(paused, english ? /before resuming/ : /원본 폴더를 다시 확인/);
    assert.doesNotMatch(paused, /정리 계획 거절|Reject sorting plan/);
    const alerts = content(securityPanel([]));
    assert.match(alerts, english ? /delayed or fail/ : /지연되거나 누락/);
    switchLanguage();
  }
});
