import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { startMenu } from '../src/menu.ts';

const launcher = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
const expectedTools = [
  'get_message',
  'list_folders',
  'make_calendar_file',
  'make_map_link',
  'prepare_move',
  'prepare_read',
  'prepare_send',
  'recent_messages',
  'select_messages',
];

test(
  '메뉴에서 만든 Antigravity 설정으로 같은 stdio 세션에서 메일을 읽고 소유자 승인 결과를 확인한다',
  { timeout: 30000 },
  async (t) => {
    const home = realpathSync(mkdtempSync(join(tmpdir(), 'nmail agent-')));
    t.after(() => rmSync(home, { recursive: true, force: true }));
    const output = [];
    t.mock.method(console, 'log', (line) => output.push(line));

    // 사용자는 연습 메일함에서만 작업한다. 대기열 파일을 직접 다루지 않는다.
    async function menu(language, ...steps) {
      const inputs = ['1', ...steps, '0', '0'];
      const offset = output.length;
      const ask = async (prompt) => {
        assert.ok(inputs.length, '예상하지 못한 질문: ' + prompt);
        const next = inputs.shift();
        return typeof next === 'function' ? next(prompt) : next;
      };
      await startMenu(launcher, ask, language, home);
      assert.equal(inputs.length, 0);
      return output.slice(offset).join('\n');
    }

    const setup = await menu('ko', '5', '1');
    assert.match(setup, /NaverMailPractice.*agy/);
    const workspace = join(home, 'NaverMailPractice');
    const file = join(workspace, '.agents', 'mcp_config.json');
    const { mcpServers } = JSON.parse(readFileSync(file, 'utf8'));
    assert.deepEqual(Object.keys(mcpServers), ['naver-mail']);
    const config = mcpServers['naver-mail'];
    assert.equal(config.command, process.execPath);
    assert.deepEqual(config.args, [launcher, 'stdio', '--write']);
    assert.deepEqual(config.enabledTools, expectedTools);
    assert.equal(existsSync(join(home, 'NaverMailPersonal')), false);

    const transport = new StdioClientTransport({
      command: config.command,
      args: config.args,
      cwd: workspace,
      env: { HOME: home },
    });
    const client = new Client({ name: 'practice-agent', version: '1' });
    async function call(name, args = {}) {
      const result = await client.callTool({ name, arguments: args });
      assert.ok(!result.isError, result.content[0].text);
      const data = JSON.parse(result.content[0].text);
      assert.equal(data.mode, 'demo');
      return data;
    }
    const messages = async (folder) =>
      (await call('select_messages', { folder, limit: 10 })).messages;
    async function approve(folder) {
      // 소유자 화면이 최종 입력을 기다리는 중에 에이전트가 같은 세션으로 다시 조회한다.
      let before;
      const review = await menu('ko', '3', '1', '1', async (prompt) => {
        const code = prompt.match(/\b[1-9]\d{3}\b/u);
        if (!code) return '0';
        before = await messages(folder);
        return code[0];
      });
      assert.ok(before, '확인 번호를 입력하기 전 목록을 조회해야 합니다.');
      return { review, before };
    }
    try {
      await client.connect(transport);
      const pid = transport.pid;
      assert.ok(pid > 0);
      const { tools } = await client.listTools();
      assert.deepEqual(tools.map((tool) => tool.name).sort(), expectedTools);
      for (const tool of tools)
        assert.equal(tool.annotations.readOnlyHint, !tool.name.startsWith('prepare_'));

      const { folders } = await call('list_folders');
      assert.deepEqual(
        folders.map((f) => f.name),
        ['INBOX', '업무', 'Sent'],
      );
      const recent = await call('recent_messages', { limit: 2 });
      assert.equal(recent.messages.length, 2);
      assert.doesNotMatch(JSON.stringify(recent), /123456/);
      const plan = await call('select_messages', { organize: true, limit: 100 });
      assert.equal(plan.status, 'preview_only');
      assert.deepEqual(plan.counts, { work: 2, delivery: 1, promotion: 1, review: 2 });
      assert.doesNotMatch(JSON.stringify(plan), /123456|회의실에서 만나요/);
      assert.equal(
        (await client.callTool({ name: 'select_messages', arguments: { limit: 11 } })).isError,
        true,
      );
      assert.equal(
        (
          await client.callTool({
            name: 'select_messages',
            arguments: { organize: true, limit: 101 },
          })
        ).isError,
        true,
      );
      assert.match(await menu('ko', '3'), /기다리는 요청이 없습니다/);
      const inbox = await messages('INBOX');
      assert.deepEqual(
        plan.messages.map(({ ref }) => ref),
        inbox.map(({ ref }) => ref),
      );
      const [first] = inbox;
      assert.equal(first.subject, recent.messages[0].subject);
      assert.equal(first.subject, '오전 회의 일정');
      assert.equal(first.seen, false);
      const body = await call('get_message', { ref: first.ref });
      assert.match(body.text, /회의실에서 만나요/);
      assert.deepEqual(await messages('INBOX'), inbox);

      const work = await messages('업무');
      const move = await call('prepare_move', { ref: first.ref, destination: '업무' });
      assert.equal(move.status, 'pending_owner_approval');
      assert.ok(move.id);
      for (const name of ['approve', 'execute'])
        await assert.rejects(client.callTool({ name, arguments: { id: move.id } }), {
          code: -32602,
        });
      assert.deepEqual(await messages('업무'), work);
      const moved = await approve('INBOX');
      assert.deepEqual(moved.before, inbox);
      assert.ok(moved.review.includes(first.subject));
      assert.deepEqual(await messages('INBOX'), inbox.slice(1));
      const [target, ...others] = await messages('업무');
      assert.deepEqual(others, work);
      assert.equal(target.subject, first.subject);
      assert.equal(target.ref.folder, '업무');
      assert.equal((await call('get_message', { ref: target.ref })).text, body.text);

      // 이동 직후 생긴 되돌리기 요청만 취소해 다음 발송 요청과 구분한다.
      await menu('ko', '3', '1', '2');
      assert.deepEqual((await messages('업무'))[0], target);
      const draft = { to: 'friend@example.org', subject: '회의 안내', text: '내일 오전에 만나요.' };
      const invalid = await client.callTool({
        name: 'prepare_send',
        arguments: { ...draft, confirm: true },
      });
      assert.equal(invalid.isError, true);
      const discarded = await call('prepare_send', draft);
      assert.equal(discarded.status, 'pending_owner_approval');
      const canceled = await menu('en', '3', '1', '1', '0');
      assert.ok(canceled.includes(draft.text));
      assert.deepEqual(await messages('Sent'), []);
      assert.match(await menu('en', '3'), /Nothing pending/);

      const send = await call('prepare_send', draft);
      assert.equal(send.status, 'pending_owner_approval');
      assert.notEqual(send.id, discarded.id);
      const sent = await approve('Sent');
      assert.deepEqual(sent.before, []);
      for (const value of Object.values(draft)) assert.ok(sent.review.includes(value));
      const records = await messages('Sent');
      assert.equal(records.length, 1);
      assert.equal(records[0].subject, '발송 연습 완료');
      assert.match(await menu('en', '3'), /Nothing pending/);
      assert.deepEqual(await messages('Sent'), records);
      assert.equal(transport.pid, pid);
      assert.equal(existsSync(join(home, '.nmail-ip', 'account.json')), false);
    } finally {
      await client.close();
    }
  },
);

test('분류는 한영 제목이 한 주제와 일치할 때만 추천하고 복합 주제는 보류한다', async () => {
  const { previewOrganization } = await import('../src/actions.ts');
  const subjects = [
    '[광고] 배송비 이벤트',
    '회의 자료 배송 안내',
    '[민감 정보 보호]',
    'unrelated',
    'Meeting notes',
    'Tracking update',
    'Weekly newsletter',
    '(광고) 매장 행사',
  ];
  const messages = subjects.map((subject) => ({ subject }));
  const plan = previewOrganization({ messages });
  assert.deepEqual(plan.counts, { work: 1, delivery: 1, promotion: 2, review: 4 });
  assert.deepEqual(
    plan.messages.slice(0, 4).map((row) => row.category),
    Array(4).fill('review'),
  );
  assert.deepEqual(
    messages,
    subjects.map((subject) => ({ subject })),
  );
});
