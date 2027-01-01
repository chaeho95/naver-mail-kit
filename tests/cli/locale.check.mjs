import { englishStatus, parseLanguage } from '../../src/app/cli/messages.ts';
import { Usage } from '../../src/shared/lib/usage.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../../src/cli.ts', import.meta.url));
function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'mail-language-'));
  t.after(() => rmSync(cwd, { force: true, recursive: true }));
  function run(args, lang, fail = false) {
    const result = spawnSync(process.execPath, [cli, ...args], {
      cwd,
      env: { HOME: cwd, NMAIL_LANG: lang },
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 10000,
    });
    assert.ifError(result.error);
    assert.equal(result.status, fail ? 1 : 0, result.stderr);
    assert.equal(fail ? result.stdout : result.stderr, '');
    return fail ? result.stderr : result.stdout;
  }
  return { cwd, run };
}

test('언어 미지정 시 메뉴에서 고를 수 있고 지정한 옵션은 환경 변수보다 우선한다', () => {
  assert.equal(parseLanguage([], undefined).language, undefined);
  assert.deepEqual(parseLanguage(['check', '--lang', 'ko', '--naver'], 'en'), {
    language: 'ko',
    rest: ['check', '--naver'],
  });
  assert.deepEqual(parseLanguage(['--lang=en', 'start'], 'ko'), {
    language: 'en',
    rest: ['start'],
  });
  for (const options of [['--lang'], ['--lang', 'en', '--lang=ko'], ['--lang=unknown']])
    assert.throws(() => parseLanguage(options, undefined), Usage);
  assert.throws(() => parseLanguage([], 'unknown'), Usage);
});

test('터미널이 아닌 환경의 기본 도움말과 영어 시작 안내에는 버전과 실행 방법이 표시된다', (t) => {
  const { cwd, run } = fixture(t);
  const defaultHelp = run([]);
  assert.match(defaultHelp, /처음이라면 nmail-mcp start/);
  const english = run(['--lang', 'en', 'help']);
  const { version } = JSON.parse(
    readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
  );
  for (const output of [defaultHelp, english])
    assert.ok(output.startsWith('nmail-mcp ' + version + ' |'));
  assert.match(english, /nmail-mcp start --lang en/);
  assert.match(
    defaultHelp,
    /Naver Mail MCP.*이 컴퓨터에서 연결 검사.*AI 에이전트 연결하기.*연습 메일로 연결.*AI 자동 승인 범위 설정/su,
  );
  assert.match(
    english,
    /Naver Mail MCP.*Test the local MCP server.*Connect an AI agent.*Try sample mail.*Set AI auto-approval rules/su,
  );
  assert.doesNotMatch(defaultHelp + english, /(?:홈|메일함|Home|mailbox option)\s*\d/u);
  assert.doesNotMatch(english, /[가-힣]/u);
  assert.equal(run(['help'], 'en'), english);
  assert.equal(run(['help', '--lang', 'ko'], 'en'), defaultHelp);
  assert.deepEqual(readdirSync(cwd), []);
});

test('영어 실행 시 대화형 입력과 계정 누락, 사설 IP, 잘못된 인자를 안전하게 안내한다', (t) => {
  const { run } = fixture(t);
  for (const [args, expected] of [
    [['start'], /interactive terminal/],
    [['account'], /interactive terminal/],
    [['doctor', '--ip', '192.168.1.99'], /public IPv4/],
    [['check', '--naver'], /nmail-mcp account/],
    [['check', '--password=do-not-echo'], /Unsupported option/],
  ]) {
    const message = run(args, 'en', true);
    assert.match(message, expected);
    assert.doesNotMatch(message, /[가-힣]|do-not-echo|192\.168\.1\.99/u);
  }
  assert.doesNotMatch(run(['check', '--lang', 'do-not-echo'], undefined, true), /do-not-echo/);
});

test('영어 상태 안내를 사용해도 MCP용 설정은 설명 문구 없이 JSON으로 출력한다', (t) => {
  const { run } = fixture(t);
  assert.match(run(['check', '--lang=en']), /Practice mailbox/);
  const { mcpServers } = JSON.parse(run(['config', '--write', '--lang', 'en']));
  assert.deepEqual(mcpServers['naver-mail'].args, [cli, 'stdio', '--write']);
  assert.equal(mcpServers['naver-mail'].enabledTools.length, 7);
  assert.equal(
    englishStatus('인증서 요청 staging / HTTP-01 외부 80 → 28080'),
    'Requesting certificate for staging / HTTP-01 public port 80 → 28080',
  );
});
