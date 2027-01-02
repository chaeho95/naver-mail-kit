import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const { version } = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
);
const cli = fileURLToPath(new URL('../../src/cli.ts', import.meta.url));
const names = ['list_folders', 'recent_messages'];

async function sandbox(t) {
  const cwd = await mkdtemp(join(tmpdir(), 'nmail-cli-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const env = { HOME: cwd };
  function run(args, error) {
    const result = spawnSync(process.execPath, [cli, ...args], {
      cwd,
      env,
      encoding: 'utf8',
      timeout: 10000,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    assert.ifError(result.error);
    assert.equal(result.status, error ? 1 : 0, result.stderr);
    if (error) {
      assert.match(result.stderr, error);
      assert.equal(result.stdout, '');
    }
    return result.stdout;
  }
  function config(...args) {
    const json = JSON.parse(run(['config', ...args]));
    const entry = { command: process.execPath, args: [cli, 'stdio', ...args], enabledTools: names };
    assert.deepEqual(json, { mcpServers: { 'naver-mail': entry } });
    return json.mcpServers['naver-mail'];
  }
  return { cwd, env, run, config };
}

test(
  'config가 출력한 명령으로 stdio 초기화, 도구 조회, 호출과 입력 거부를 검증한다',
  { timeout: 20000 },
  async (t) => {
    const { cwd, env, config } = await sandbox(t);
    const { command, args, enabledTools } = config();
    const transport = new StdioClientTransport({ command, args, env, cwd, stderr: 'pipe' });
    const client = new Client({ name: 'stdio-test', version: '1.0.0' });
    const errors = [];
    client.onerror = (error) => errors.push(error);
    const call = (name, input = {}) => client.callTool({ name, arguments: input });
    async function read(name, input) {
      const result = await call(name, input);
      assert.ok(!result.isError);
      assert.equal(result.content.length, 1);
      assert.equal(result.content[0].type, 'text');
      const data = JSON.parse(result.content[0].text);
      assert.equal(data.mode, 'demo');
      return data;
    }
    try {
      await client.connect(transport);
      assert.equal(client.getServerVersion()?.name, 'naver-mail-mcp');
      assert.equal(client.getServerVersion()?.version, version);
      assert.ok(client.getServerCapabilities()?.tools);
      const { tools } = await client.listTools();
      assert.deepEqual(tools.map((tool) => tool.name).sort(), enabledTools);
      for (const tool of tools) {
        assert.equal(tool.annotations?.readOnlyHint, true);
        assert.equal(tool.annotations?.destructiveHint, false);
        assert.match(tool.description, /합성 데이터/);
      }
      const { folders } = await read('list_folders');
      assert.deepEqual(folders[0], { name: 'INBOX', messages: 6, unseen: 2 });
      const { messages } = await read('recent_messages', { limit: 2 });
      assert.equal(messages.length, 2);
      assert.equal(messages[1].subject, '로그인 인증번호 [민감 정보 보호]');
      for (const input of [
        { limit: 0 },
        { limit: 11 },
        { limit: '2' },
        { limit: 1.5 },
        { folder: 'Sent' },
      ]) {
        const rejected = await call('recent_messages', input);
        assert.equal(rejected.isError, true);
        assert.match(rejected.content[0].text, /Invalid arguments/);
      }
      assert.equal((await call('list_folders', { limit: 1 })).isError, true);
      await assert.rejects(call('send_message'), { code: -32602 });
      assert.equal((await read('recent_messages')).messages.length, 5);
      assert.deepEqual(errors, []);
    } finally {
      await client.close();
    }
    assert.deepEqual(await readdir(cwd), []);
  },
);

test('미등록 네이버 계정은 stdio와 check 모두 합성 데이터로 대체하지 않고 종료한다', async (t) => {
  const { config, run, cwd } = await sandbox(t);
  const { args } = config('--naver');
  run(args.slice(1), /먼저 account/);
  run(['check', '--naver'], /먼저 account/);
  assert.deepEqual(await readdir(join(cwd, '.nmail-ip')), []);
  assert.match(run(['check']), /합성 데이터/);
});

test('doctor는 사설 IP를 거부하고 옵션 중복이나 허용되지 않은 조합을 차단한다', async (t) => {
  const { run } = await sandbox(t);
  run(['doctor', '--ip', '192.168.1.10'], /공인 IPv4/);
  run(['config', '--naver', '--naver'], /중복/);
  run(['stdio', '--ip', '127.0.0.1'], /허용되지 않는 옵션/);
});

test('명령 인자 오류는 해결 방법만 표시하고 입력값을 노출하지 않는다', async (t) => {
  const { run, cwd } = await sandbox(t);
  const invalid = /^지원하지 않는 옵션이나 인자가 있습니다\. nmail-mcp help를 확인하세요\.\s*$/;
  run(['account', '--password=sample-only'], invalid);
  run(['account', 'sample-only'], invalid);
  run(['doctor', '--ip'], /옵션 값이 누락/);
  assert.deepEqual(await readdir(cwd), []);
});

test('대화형 터미널이 없으면 계정이나 IP를 입력받지 않고 설정을 남기지 않는다', async (t) => {
  const { cwd, run } = await sandbox(t);
  run(['account'], /대화형 터미널/);
  run(['up'], /대화형 터미널/);
  assert.deepEqual(await readdir(cwd), []);
});

test('도움말과 연결 설정 출력에는 서버, 메일, 스키마 패키지가 필요 없다', async (t) => {
  const { cwd, env } = await sandbox(t);
  const probe = `
    import { registerHooks } from 'node:module';
    const packages = ['imapflow', 'nodemailer', 'acme-client', '@modelcontextprotocol/server', 'zod'];
    registerHooks({
      resolve(name, context, next) {
        if (packages.some(pkg => name === pkg || name.startsWith(pkg + '/'))) {
          throw new Error('Unexpected CLI dependency ' + name);
        }
        return next(name, context);
      }
    });
  `;
  for (const args of [['help'], ['config', '--write']]) {
    const result = spawnSync(
      process.execPath,
      ['--import', 'data:text/javascript,' + encodeURIComponent(probe), cli, ...args],
      {
        cwd,
        env,
        encoding: 'utf8',
        timeout: 10000,
      },
    );
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, args[0] === 'help' ? /nmail-mcp start/u : /"mcpServers"/u);
  }
  assert.deepEqual(await readdir(cwd), []);
});
