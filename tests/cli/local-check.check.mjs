import { checkLocal } from '../../src/features/connect-agent/index.ts';
import { startMenu } from '../../src/views/terminal/index.ts';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const { version } = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
);
const launcher = resolve(import.meta.dirname, '../../src/cli.ts');
const sensitive = 'hidden-test-message';

function setup(t) {
  const base = mkdtempSync(join(tmpdir(), 'nmail-local-test-'));
  const before = {
    HOME: process.env.HOME,
    TMPDIR: process.env.TMPDIR,
    NMAIL_LOCAL_TEST: process.env.NMAIL_LOCAL_TEST,
  };
  process.env.HOME = base;
  process.env.TMPDIR = base;
  process.env.NMAIL_LOCAL_TEST = sensitive;
  // A regular file would make opening the real state directory fail.
  writeFileSync(join(base, '.nmail-ip'), sensitive);
  t.after(() => {
    for (const [key, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    try {
      assert.equal(readFileSync(join(base, '.nmail-ip'), 'utf8'), sensitive);
      assert.ok(!readdirSync(base).some((name) => name.startsWith('nmail-probe-')));
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  });
  return base;
}

async function runMenu(t, base, entry, lang) {
  const answers = ['7', '0'];
  const lines = [];
  for (const method of ['log', 'error'])
    t.mock.method(console, method, (...args) => lines.push(args.join(' ')));
  await startMenu(
    entry,
    async () => {
      assert.ok(answers.length);
      return answers.shift();
    },
    lang,
    base,
  );
  assert.equal(answers.length, 0);
  const text = lines.join('\n');
  assert.ok(!text.includes(sensitive) && !text.includes(base));
  return text;
}

for (const lang of ['ko', 'en']) {
  test(
    lang + ' 이 컴퓨터에서 연결 검사는 실제 stdio 서버에서 도구 7개와 연습용 받은메일함을 확인한다',
    async (t) => {
      const text = await runMenu(t, setup(t), launcher, lang);
      assert.match(
        text,
        lang === 'ko' ? /7\. 이 컴퓨터에서 연결 검사/ : /7\. Test the local MCP server/,
      );
      assert.match(
        text,
        lang === 'ko'
          ? /연결 검사 성공.*도구 7개.*연습용 받은메일함.*AI 에이전트 연결하기.*연습 메일로 연결/
          : /Local check passed.*7 tools.*practice inbox.*Connect an AI agent.*Try sample mail/,
      );
    },
  );

  test(lang + ' 자식 프로세스의 오류와 출력은 숨기고 재시도 방법을 표시한다', async (t) => {
    const base = setup(t);
    const entry = join(base, 'bad.mjs');
    writeFileSync(entry, 'console.error("hidden-test-message");console.log("hidden-test-message")');
    const text = await runMenu(t, base, entry, lang);
    assert.match(
      text,
      lang === 'ko'
        ? /연결 검사를 마치지 못했습니다.*이 컴퓨터에서 연결 검사.*Node[.]js 버전/
        : /Local check failed.*Test the local MCP server.*Node[.]js version/,
    );
    assert.doesNotMatch(text, /hidden-test-message|ZIP|시작 파일|starter file/iu);
  });
}

test('로컬 검사는 서버 이름과 버전, 도구 목록, 연습 메일함과 응답 ID를 확인한다', async (t) => {
  const base = setup(t);
  const entry = join(base, 'mock.mjs');
  for (const issue of [
    'none',
    'server',
    'version',
    'tool',
    'incomplete',
    'extra',
    'live',
    'missing',
    'id',
    'error',
  ]) {
    writeFileSync(
      entry,
      `
      import { createInterface } from 'node:readline';
      if(process.env.NMAIL_LOCAL_TEST || process.env.HOME !== process.cwd() ||
         process.argv.slice(2).join(' ') !== 'stdio --write') process.exit(1);
      const problem=${JSON.stringify(issue)};
      const serverInfo={
        name:problem==='server'?'other':'naver-mail-mcp',
        version:problem==='version'?'another-build':${JSON.stringify(version)}
      };
      const names=['get_message','list_folders','prepare_move','prepare_read','prepare_send','recent_messages','select_messages'];
      if(problem==='tool') names[0]='other';
      if(problem==='incomplete') names.pop();
      if(problem==='extra') names.push('unexpected');
      for await(const line of createInterface({input:process.stdin})) {
        const {id,method,params}=JSON.parse(line);
        if(method==='notifications/initialized') continue;
        let result;
        if(method==='initialize') result={protocolVersion:params.protocolVersion, serverInfo, capabilities:{tools:{}}};
        else if(method==='tools/list')result={tools:names.map(name=>({name}))};
        else if(method==='tools/call' && params.name==='list_folders'){
          const mode=problem==='live'?'naver':'demo';
          const folders=problem==='missing'?[]:[{name:'INBOX'}];
          result={isError:problem==='error',content:[{type:'text',text:JSON.stringify({mode,folders})}]};
        } else process.exit(1);
        console.log(JSON.stringify({jsonrpc:'2.0',id:problem==='id'?100:id,result}));
      }
    `,
    );
    assert.equal(await checkLocal(entry), issue === 'none', issue);
  }
});

test('응답하지 않는 서버는 제한 시간에 종료하고 임시 홈을 지운다', { timeout: 5000 }, async (t) => {
  const base = setup(t);
  const entry = join(base, 'blocked.mjs');
  writeFileSync(entry, 'process.on("SIGTERM",()=>{});setInterval(()=>{}, 1000)');
  assert.equal(await checkLocal(entry, 250), false);
  assert.equal(await checkLocal(join(base, 'missing.mjs')), false);
});
