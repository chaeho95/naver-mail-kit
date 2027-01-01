import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  chmodSync,
  linkSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { connectWorkspace, clientEntry } from '../src/connect.ts';
import { Usage } from '../src/state.ts';

const launcher = '/mail test/개인용/cli.js';
const tools = [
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

function fixture(t) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'nmail-home-')));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const workspace = join(home, 'NaverMailPractice');
  const agents = join(workspace, '.agents');
  const file = join(agents, 'mcp_config.json');
  return { home, workspace, agents, file, connect: () => connectWorkspace(launcher, false, home) };
}

test('모드별로 Node 실행 명령과 필요한 도구만 설정하며 로그인 정보는 넣지 않는다', () => {
  for (const real of [false, true]) {
    for (const write of [false, true]) {
      const args = [launcher, 'stdio'];
      if (real) args.push('--naver');
      if (write) args.push('--write');
      assert.deepEqual(clientEntry(launcher, real, write), {
        command: process.execPath,
        args,
        enabledTools: write
          ? tools
          : ['list_folders', 'make_calendar_file', 'make_map_link', 'recent_messages'],
      });
    }
  }
});

test('연습과 개인 폴더에 독립된 작업 설정만 생성하고 전역 설정은 그대로 둔다', (t) => {
  const { home, workspace, agents, file, connect } = fixture(t);
  const global = join(home, '.gemini', 'config');
  mkdirSync(global, { recursive: true });
  const existing = join(global, 'mcp_config.json');
  writeFileSync(existing, 'untouched');
  assert.equal(connect(), workspace);
  const personal = join(home, 'NaverMailPersonal');
  assert.equal(connectWorkspace(launcher, true, home), personal);
  for (const [path, real] of [
    [file, false],
    [join(personal, '.agents', 'mcp_config.json'), true],
  ]) {
    assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')), {
      mcpServers: { 'naver-mail': clientEntry(launcher, real, true) },
    });
    assert.equal(statSync(path).mode & 0o777, 0o600);
  }
  for (const dir of [workspace, agents]) assert.equal(statSync(dir).mode & 0o777, 0o700);
  assert.equal(readFileSync(existing, 'utf8'), 'untouched');
  assert.deepEqual(readdirSync(home).sort(), ['.gemini', 'NaverMailPersonal', 'NaverMailPractice']);
});

test('비어 있는 작업 폴더를 사용할 수 있고 같은 설정은 다시 쓰지 않는다', (t) => {
  const { workspace, file, connect } = fixture(t);
  mkdirSync(workspace, { mode: 0o700 });
  const before = statSync(workspace).ino;
  assert.equal(connect(), workspace);
  assert.equal(statSync(workspace).ino, before);
  const compact = JSON.stringify(JSON.parse(readFileSync(file, 'utf8')));
  writeFileSync(file, compact);
  const installed = statSync(file, { bigint: true });
  assert.equal(connect(), workspace);
  assert.equal(readFileSync(file, 'utf8'), compact);
  assert.equal(statSync(file, { bigint: true }).mtimeNs, installed.mtimeNs);
});

test('기존 프로젝트 파일이나 다른 설정이 있으면 덮어쓰지 않고 해결 방법을 안내한다', (t) => {
  for (const kind of ['workspace', 'agents', 'different', 'broken']) {
    const { workspace, agents, file, connect } = fixture(t);
    mkdirSync(kind === 'workspace' ? workspace : agents, { recursive: true, mode: 0o700 });
    const path =
      kind === 'workspace'
        ? join(workspace, 'keep.txt')
        : kind === 'agents'
          ? join(agents, 'hook.sh')
          : file;
    const previous = kind === 'different' ? '{"mcpServers":{"another":{}}}' : 'keep-private-file';
    writeFileSync(path, previous);
    assert.throws(
      connect,
      (error) =>
        error instanceof Usage &&
        error.message.includes('이름을 바꿔') &&
        !error.message.includes('keep-private-file'),
    );
    assert.equal(readFileSync(path, 'utf8'), previous);
    if (path !== file) assert.equal(lstatSync(file, { throwIfNoEntry: false }), undefined);
  }
});

test('홈, 작업 폴더, .agents, 설정 파일의 심볼릭 링크와 하드 링크를 거부한다', (t) => {
  for (const kind of ['home', 'workspace', 'agents', 'config', 'hard']) {
    const { home, workspace, agents, file, connect } = fixture(t);
    const target = join(home, 'target');
    mkdirSync(target, { mode: 0o700 });
    let run = connect;
    if (kind === 'home') {
      const link = join(home, 'alias');
      symlinkSync(target, link);
      run = () => connectWorkspace(launcher, false, link);
    } else if (kind === 'workspace') symlinkSync(target, workspace);
    else if (kind === 'agents') {
      mkdirSync(workspace, { mode: 0o700 });
      symlinkSync(target, agents);
    } else {
      mkdirSync(agents, { mode: 0o700, recursive: true });
      const original = join(target, 'prior.json');
      writeFileSync(
        original,
        JSON.stringify({ mcpServers: { 'naver-mail': clientEntry(launcher, false, true) } }),
        { mode: 0o600 },
      );
      if (kind === 'hard') linkSync(original, file);
      else symlinkSync(original, file);
    }
    const before = readdirSync(target);
    assert.throws(run, Usage);
    assert.deepEqual(readdirSync(target), before);
  }
});

test('다른 사람이 수정 가능한 작업 폴더와 상대 경로는 거부한다', (t) => {
  const { home, workspace, connect } = fixture(t);
  mkdirSync(workspace);
  chmodSync(workspace, 0o777);
  assert.throws(connect, Usage);
  assert.throws(() => connectWorkspace('cli.js', true, home), Usage);
  assert.deepEqual(readdirSync(workspace), []);
});
