import {
  selectMessages,
  approvals,
  readPolicy,
  setPolicy,
  reserve,
  credentials,
  store,
} from '../../src/features/local-mail/index.ts';
import { linkAccount, startMenu } from '../../src/views/terminal/index.ts';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { ImapFlow } from 'imapflow';
import nodemailer from 'nodemailer';

const password = 'fake-app-password';
const user = () => ({ login: 'demo.user', password, id: randomUUID() });
const confirm = (prompt) => {
  const match = prompt.match(/\b[1-9]\d{3}\b/u);
  assert.ok(match, '확인 화면에서만 동적으로 생성된 네 자리 숫자를 입력합니다.');
  return match[0];
};

function dialogue(...answers) {
  const prompts = [];
  const ask = async (label, hidden = false) => {
    prompts.push({ label, hidden });
    assert.ok(answers.length, '예상하지 못한 질문: ' + label);
    const next = answers.shift();
    return typeof next === 'function' ? next(label) : next;
  };
  return { ask, prompts, done: () => assert.equal(answers.length, 0) };
}

function fixture(t) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'nmail-menu-')));
  const prior = process.env.HOME;
  process.env.HOME = home;
  t.after(() => {
    if (prior === undefined) delete process.env.HOME;
    else process.env.HOME = prior;
    rmSync(home, { recursive: true, force: true });
  });
  assert.equal(homedir(), home);
  const deny = () => {
    throw new Error('외부 연결 금지');
  };
  const imap = t.mock.method(ImapFlow.prototype, 'connect', deny);
  const smtp = t.mock.method(nodemailer, 'createTransport', deny);
  const lines = [];
  t.mock.method(console, 'log', (...args) => lines.push(args.join(' ')));
  t.after(() => {
    assert.equal(imap.mock.callCount(), 0);
    assert.equal(smtp.mock.callCount(), 0);
    assert.ok(!lines.join('\n').includes(password));
  });
  const state = store(join(home, '.nmail-ip'));
  const launcher = join(home, 'cli.js');
  async function menu(language, ...answers) {
    const { ask, done } = dialogue(...answers);
    const offset = lines.length;
    await startMenu(launcher, ask, language, home);
    done();
    return lines.slice(offset).join('\n');
  }
  return { home, state, menu, lines };
}

test('첫 화면 종료, 잘못된 입력, 미등록 계정, 연결 거절과 한·영 전환 후 복귀', async (t) => {
  const { state, menu } = fixture(t);
  assert.equal(await menu(undefined, '0'), '');
  const log = await menu(undefined, 'x', '1', '-1', '3', '2', '', '5', '2', '9', '4', '0');
  assert.match(log, /Naver Mail Kit.*첫 화면.*이 컴퓨터에서 연결 검사.*AI 에이전트 연결하기/su);
  assert.match(log, /Naver Mail Kit.*Main menu.*Test the local MCP server.*Connect an AI agent/su);
  assert.match(log, /0부터 8/);
  assert.match(log, /연결된 계정이 없습니다/);
  assert.match(log, /Enter a number from 0 to 8/);
  assert.match(log, /No account linked/);
  assert.equal(state.read('account.json'), undefined);
});

for (const lang of ['ko', 'en']) {
  const ko = lang === 'ko';
  test(
    lang + ' • 잘못된 입력과 모의 연결 실패 시 비밀값을 저장하거나 표시하지 않는다',
    async (t) => {
      const { state, lines } = fixture(t);
      const check = t.mock.fn(async () => {
        throw Error('private-error ' + password);
      });
      for (const answers of [
        ['1', 'wrong@example.org'],
        ['1', 'demo.user', 'bad password'],
      ]) {
        const dialog = dialogue(...answers);
        await assert.rejects(
          linkAccount(state, dialog.ask, lang, check),
          ko ? /아이디|입력값/ : /Check your/,
        );
        dialog.done();
      }
      assert.equal(check.mock.callCount(), 0);
      const dialog = dialogue('1', 'demo.user', password);
      await assert.rejects(linkAccount(state, dialog.ask, lang, check), (error) => {
        assert.match(error.message, ko ? /연결 실패/ : /Connection failed/);
        assert.doesNotMatch(error.message, /private-error|fake-app-password/);
        return true;
      });
      dialog.done();
      assert.equal(check.mock.callCount(), 1);
      assert.equal(state.read('account.json'), undefined);
      assert.doesNotMatch(lines.join('\n'), /private-error/);
    },
  );

  test(
    lang + ' • 폴더 접근 확인 후에만 계정을 저장하며 다시 연결해도 덮어쓰지 않는다',
    async (t) => {
      const { state, lines } = fixture(t);
      const dialog = dialogue('1', ' demo.user@NAVER.COM ', password);
      const check = t.mock.fn(async () => {
        assert.equal(state.read('account.json'), undefined);
        return { mode: 'naver', folders: [], truncated: false };
      });
      await linkAccount(state, dialog.ask, lang, check);
      dialog.done();
      assert.deepEqual(
        dialog.prompts.map((p) => p.hidden),
        [false, false, true],
      );
      const linked = credentials(state);
      assert.equal(linked.login, 'demo.user');
      assert.equal(linked.password, password);
      assert.deepEqual(check.mock.calls[0].arguments, [linked, 'list_folders']);
      assert.match(lines.join('\n'), ko ? /아직 메일을 보내지/ : /No mail was sent/);
      await linkAccount(state, dialogue().ask, lang, check);
      assert.deepEqual(credentials(state), linked);
      assert.equal(check.mock.callCount(), 1);
    },
  );

  test(lang + ' • 열람, 잘못된 확인 번호, 읽음 승인 및 되돌리기', async (t) => {
    const { state, menu } = fixture(t);
    const queue = approvals(state, 'demo');
    const first = async () => (await selectMessages(null, state, 'INBOX')).messages[0];
    const before = await first();
    assert.equal(before.seen, false);
    const log = await menu(lang, '1', '1', '1', '0', '0', '0');
    assert.match(log, ko ? /읽음으로 표시/ : /Mark read/);
    assert.match(log, ko ? /오전 회의 일정/ : /Morning meeting/);
    assert.match(log, ko ? /│ 내일 오전 열 시에/ : /│ See you in the meeting room/);
    assert.match(log, ko ? /민감 정보 보호/ : /Hidden for privacy/);
    if (!ko) assert.doesNotMatch(log, /오전 회의|한국어 예시|민감 정보 보호/);
    assert.doesNotMatch(log, /123456/);
    assert.deepEqual(await first(), before);
    await menu(lang, '1', '1', '1', '1', '0000', '0', '0');
    assert.deepEqual(await first(), before);
    assert.deepEqual(
      queue.pending().map((r) => r.action),
      [{ type: 'read', ref: before.ref, seen: true }],
    );
    await menu(lang, '1', '3', '1', '1', confirm, '0', '0');
    assert.equal((await first()).seen, true);
    assert.equal(queue.pending()[0].action.seen, false);
    await menu(lang, '1', '3', '1', '1', confirm, '3', '1', '2', '0', '0');
    assert.deepEqual(await first(), before);
    assert.deepEqual(queue.pending(), []);
  });

  test(lang + ' • 이동 후 다른 폴더에서 열고 새 메일 번호로 되돌린다', async (t) => {
    const { state, menu } = fixture(t);
    const queue = approvals(state, 'demo');
    const rows = async (folder) => (await selectMessages(null, state, folder, 10)).messages;
    const [first, ...rest] = await rows('INBOX');
    const work = await rows('업무');
    await menu(lang, '1', '1', '1', '2', '1', confirm, '0', '0');
    assert.deepEqual(await rows('INBOX'), rest);
    const [moved] = await rows('업무');
    assert.equal(moved.subject, first.subject);
    assert.notEqual(moved.ref.uid, first.ref.uid);
    assert.deepEqual(queue.pending()[0].action, {
      type: 'move',
      ref: moved.ref,
      destination: 'INBOX',
    });
    const log = await menu(lang, '1', '4', '2', '1', '0', '3', '1', '1', confirm, '0', '0');
    assert.match(log, ko ? /업무 • 최근 메일/ : /Work • Recent mail/);
    assert.deepEqual(await rows('업무'), work);
    const [restored] = await rows('INBOX');
    assert.equal(restored.subject, first.subject);
    assert.notEqual(restored.ref.uid, moved.ref.uid);
  });

  test(
    lang + ' • 작성 중 복귀, 잘못된 주소 거부, 취소와 예시 발송 후 보낸메일함 확인',
    async (t) => {
      const { state, menu } = fixture(t);
      const queue = approvals(state, 'demo');
      const canceled = await menu(
        lang,
        '1',
        'bad',
        '2',
        '0',
        '2',
        'x',
        '2',
        'a@example.org,b@example.org',
        '',
        '2',
        '1',
        '0',
        '3',
        '0',
        '0',
      );
      assert.match(canceled, ko ? /목록에 있는 번호/ : /Choose a number/);
      assert.match(canceled, ko ? /저장하지 않았습니다/ : /No draft was saved/);
      assert.match(canceled, ko ? /취소했습니다/ : /Discarded/);
      assert.doesNotMatch(canceled, /작성 취소|Could not finish|Draft canceled/);
      assert.deepEqual(queue.pending(), []);
      assert.equal(state.read('demo-mail.json'), undefined);
      const log = await menu(lang, '1', '2', '1', confirm, '4', '3', '1', '0', '0', '0');
      assert.match(log, ko ? /회의 일정 확인/ : /Meeting time/);
      assert.match(log, ko ? /실제로 보낸 메일은 없습니다/ : /No email was sent/);
      assert.match(log, ko ? /보낸메일함 • 최근 메일/ : /Sent • Recent mail/);
      assert.match(log, ko ? /합성 발송 기록입니다/ : /This is a practice record/);
      assert.equal((await selectMessages(null, state, 'Sent')).messages.length, 1);
      assert.doesNotMatch(JSON.stringify(state.read('demo-mail.json')), /friend@example.org/);
      assert.deepEqual(queue.pending(), []);
    },
  );

  test(
    lang + ' • 작성 중 잘못된 항목만 다시 묻고 유니코드 글자 수를 승인까지 유지한다',
    async (t) => {
      const { state, menu } = fixture(t);
      const subject = '📬'.repeat(120);
      const text = '📧'.repeat(4000);
      const log = await menu(
        lang,
        '1',
        '2',
        '2',
        'invalid',
        'test@example.org',
        subject + 'a',
        subject,
        text + 'a',
        text,
        '',
        '0',
        '0',
      );
      assert.match(log, ko ? /이메일 주소 하나만/ : /Enter one email address/);
      assert.match(log, ko ? /120자 이내로/ : /120 characters/);
      assert.match(log, ko ? /4,000자 이내로/ : /4,000 characters/);
      assert.deepEqual(
        approvals(state, 'demo')
          .pending()
          .map((x) => x.action),
        [{ type: 'send', to: 'test@example.org', subject, text }],
      );
    },
  );

  test(lang + ' • 개인 계정 화면에서 직접 작성해도 Enter는 보류하고 0은 취소한다', async (t) => {
    const { state, menu } = fixture(t);
    const linked = user();
    state.save('account.json', linked);
    const queue = approvals(state, linked.id);
    const draft = { type: 'send', to: 'friend@example.org', subject: 'Hello', text: 'Test only' };
    const log = await menu(lang, '3', '2', draft.to, draft.subject, draft.text, '', '0', '0');
    assert.match(log, ko ? /실제로 발송되며/ : /This sends a real email/);
    assert.match(log, ko ? /실행하지 않았습니다/ : /No action taken/);
    assert.deepEqual(
      queue.pending().map((item) => item.action),
      [draft],
    );
    assert.deepEqual(approvals(state, 'demo').pending(), []);
    await menu(lang, '3', '3', '1', '1', '0', '0', '0');
    assert.deepEqual(queue.pending(), []);
    assert.deepEqual(credentials(state), linked);
  });

  test(
    lang + ' • 연결 해제를 거절하면 모두 보존하고 동의하면 개인 계정과 해당 요청만 삭제한다',
    async (t) => {
      const { state, menu } = fixture(t);
      const linked = user();
      state.save('account.json', linked);
      const draft = { type: 'send', to: 'test@example.org', subject: 'Sample', text: 'Private' };
      const personal = approvals(state, linked.id);
      const demo = approvals(state, 'demo');
      const rules = { moves: [], read: [], recipients: [draft.to] };
      setPolicy(state, { owner: linked.id, ...rules });
      setPolicy(state, { owner: 'demo', ...rules });
      assert.equal(reserve(state, linked.id, draft), 'allowed');
      assert.equal(reserve(state, 'demo', draft), 'allowed');
      const liveId = personal.propose(draft);
      const demoId = demo.propose(draft);
      const expires = Date.now() + 60000;
      const token = { ip: '127.0.0.1', hash: '1'.repeat(64), write: false, expires };
      const review = { secret: '2'.repeat(64), expires };
      for (const [mode, owner] of [
        ['naver', linked.id],
        ['demo', 'demo'],
      ]) {
        state.save(mode + '-token.json', { owner, ...token });
        state.save(mode + '-review.json', { owner, ...review });
      }
      const cancel = await menu(lang, '3', '0', '4', '', '0');
      assert.match(cancel, ko ? /실제 계정/ : /Live account/);
      assert.deepEqual(credentials(state), linked);
      assert.deepEqual(personal.get(liveId), draft);
      assert.deepEqual(readPolicy(state, linked.id), { owner: linked.id, ...rules });
      assert.equal(reserve(state, linked.id, draft), 'duplicate');
      assert.deepEqual(state.read('naver-token.json'), { owner: linked.id, ...token });
      assert.deepEqual(state.read('naver-review.json'), { owner: linked.id, ...review });
      const result = await menu(lang, '4', '1', '3', '0');
      assert.match(result, ko ? /연결 해제 완료/ : /Disconnected locally/);
      assert.match(result, ko ? /연결된 계정이 없습니다/ : /No account linked/);
      for (const file of [
        'account.json',
        'naver-token.json',
        'naver-review.json',
        'naver-policy.json',
        'naver-claims.json',
      ])
        assert.equal(state.read(file), undefined);
      assert.deepEqual(personal.pending(), []);
      assert.deepEqual(demo.get(demoId), draft);
      assert.deepEqual(readPolicy(state, 'demo'), { owner: 'demo', ...rules });
      assert.equal(reserve(state, 'demo', draft), 'duplicate');
      assert.deepEqual(state.read('demo-token.json'), { owner: 'demo', ...token });
      assert.deepEqual(state.read('demo-review.json'), { owner: 'demo', ...review });
    },
  );
}

test('연결 확인 중 다른 창에서 저장한 계정을 덮어쓰거나 해제하지 않는다', async (t) => {
  const { state, menu } = fixture(t);
  const linked = user();
  await assert.rejects(
    linkAccount(state, dialogue('1', 'other', password).ask, 'en', async () => {
      state.save('account.json', linked);
    }),
    /Another window/,
  );
  assert.deepEqual(credentials(state), linked);
  const replacement = user();
  await menu(
    'ko',
    '4',
    () => {
      state.save('account.json', replacement);
      return '1';
    },
    '0',
  );
  assert.deepEqual(credentials(state), replacement);
});

test('연습 메뉴에서 명시적으로 선택할 때만 Antigravity CLI 설정을 만든다', async (t) => {
  const { home, menu } = fixture(t);
  const folder = join(home, 'NaverMailPractice');
  await menu('ko', '1', '5', '', '0', '0');
  assert.equal(existsSync(folder), false);
  const log = await menu('en', '1', '5', '1', '0', '0');
  assert.match(log, /NaverMailPractice.*agy/);
  const config = JSON.parse(readFileSync(join(folder, '.agents', 'mcp_config.json'), 'utf8'));
  assert.deepEqual(config.mcpServers['naver-mail'].args, [
    join(home, 'cli.js'),
    'stdio',
    '--write',
  ]);
});

test('두 언어의 연습 승인 화면에서도 인증번호를 표시하지 않는다', async (t) => {
  const { menu } = fixture(t);
  for (const lang of ['ko', 'en']) {
    const output = await menu(lang, '1', '1', '2', '1', '0', '0', '0');
    assert.doesNotMatch(output, /123456/u);
    assert.match(output, lang === 'ko' ? /민감 정보 보호/u : /Hidden for privacy/u);
  }
});

test('AI 연결에서 로컬 설정과 플러그인을 모드별로 분리하고 비밀번호를 노출하지 않는다', async (t) => {
  const { home, state, menu } = fixture(t);
  const help = await menu('ko', '6', '2', '0');
  assert.match(help, /Naver Mail Kit 첫 화면.*네이버 메일 연결/u);
  const practice = await menu('ko', '6', '1', '2', '5', '3', '5', '4', '0', '0');
  assert.match(practice, /Claude Desktop/);
  assert.match(practice, /어떤 메일이 왔는지 알려 줘.*오전 회의 일정.*연습 메일/u);
  assert.match(practice, /requires_local_import.*15분.*receive/u);
  assert.match(practice, /내 AI 연결.*MCP 주소.*OAuth/u);
  assert.doesNotMatch(practice, /사전 등록한 OAuth|Vercel은 자동 승인을 지원하지 않습니다/u);
  assert.match(
    practice,
    /pending_owner_approval.*Naver Mail Kit.*승인 대기 및 되돌리기.*AI 자동 승인 범위 설정.*autoApprove: true/su,
  );
  assert.match(practice, /auto_executed.*duplicate_blocked.*result_unknown.*재시도하지/u);
  assert.match(practice, /맞춤설정\(Customize\) → 커넥터\(Connectors\) → \+ 맞춤\(\+ Custom\)/u);
  assert.ok(
    practice.includes('https://github.com/chaeho95/naver-mail-kit/blob/main/docs/CONNECT.ko.md'),
  );
  assert.match(practice, /개인 인텔리전스\(Personal Intelligence\) → 연결된 앱\(Connected Apps\)/u);
  assert.match(practice, /MCP Servers → Add MCP Server/u);
  assert.match(practice, /NaverMail-Practice.zip/);
  assert.match(practice, /CONNECT.ko.md/);
  assert.doesNotMatch(practice, /--naver|enabledTools/);
  const linked = user();
  state.save('account.json', linked);
  const personal = await menu('en', '6', '2', '2', '5', '3', '0', '0');
  const config = JSON.parse(personal.slice(personal.indexOf('{'), personal.lastIndexOf('}') + 1));
  assert.deepEqual(config.mcpServers['naver-mail'], {
    command: process.execPath,
    args: [join(home, 'cli.js'), 'stdio', '--naver', '--write'],
  });
  assert.match(personal, /NaverMail-Personal.zip/);
  assert.match(personal, /tell me what mail has arrived.*your own folders and recent mail/u);
  assert.match(
    personal,
    /pending_owner_approval.*Naver Mail Kit.*Review requests and undo.*Set AI auto-approval rules.*autoApprove: true/su,
  );
  assert.match(personal, /auto_executed.*duplicate_blocked.*result_unknown.*do not retry/u);
  assert.equal(existsSync(join(home, 'NaverMailPersonal')), false);
  assert.doesNotMatch(JSON.stringify(config), /demo.user|fake-app-password/);
  assert.doesNotMatch(practice + personal, /(?:홈|메일함|Home|mailbox option)\s*\d|\d\s*→\s*\d/u);
});

test(
  'Windows용 로컬 MCP 구성은 WSL 배포판과 설치 경로를 인자 단위로 전달한다',
  { skip: process.platform !== 'linux' },
  async (t) => {
    const { home, menu, state } = fixture(t);
    const old = process.env.WSL_DISTRO_NAME;
    t.after(() => {
      if (old === undefined) delete process.env.WSL_DISTRO_NAME;
      else process.env.WSL_DISTRO_NAME = old;
    });
    for (const distro of ['', '--exec', 'Ubuntu\nextra']) {
      process.env.WSL_DISTRO_NAME = distro;
      assert.doesNotMatch(await menu('ko', '6', '1', '5', '0', '0'), /"mcpServers"/u);
    }
    state.save('account.json', user());
    process.env.WSL_DISTRO_NAME = 'Ubuntu-24.04';
    for (const real of [false, true]) {
      const log = await menu(real ? 'ko' : 'en', '6', real ? '2' : '1', '5', '0', '0');
      assert.match(log, /Copy Config File Path/);
      const item = JSON.parse(log.slice(log.indexOf('{'), log.lastIndexOf('}') + 1)).mcpServers[
        'naver-mail'
      ];
      assert.deepEqual(item, {
        command: 'wsl.exe',
        args: [
          '--distribution',
          'Ubuntu-24.04',
          '--exec',
          process.execPath,
          join(home, 'cli.js'),
          'stdio',
          ...(real ? ['--naver'] : []),
          '--write',
        ],
      });
      assert.doesNotMatch(log, /fake-app-password/);
    }
  },
);
