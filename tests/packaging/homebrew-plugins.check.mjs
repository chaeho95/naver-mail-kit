import { store } from '../../src/features/local-mail/index.ts';
import { startMenu } from '../../src/views/terminal/index.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { makePlugins } from '../../scripts/make-plugins.mjs';

const generator = resolve('scripts/homebrew-plugins.mjs');
function temp(t) {
  const dir = mkdtempSync(join(tmpdir(), 'nmail-brew-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
const unzip = (file, ...args) =>
  execFileSync('unzip', [args.length ? '-p' : '-Z1', file, ...args], { encoding: 'utf8' });

for (const prefix of ['/opt/homebrew', '/usr/local']) {
  const base = join(prefix, 'opt/naver-mail-mcp');
  const command = join(base, 'bin/nmail-mcp');
  test(
    prefix + ' Homebrew 플러그인에는 안정적인 실행 경로와 설치본과 같은 안내 및 라이선스를 넣는다',
    (t) => {
      const cwd = temp(t);
      execFileSync(process.execPath, [generator, command], { cwd });
      const stage = temp(t);
      makePlugins(stage, 'ab'.repeat(32), (file, bytes) => {
        const archive = join(cwd, file);
        const variant = file.includes('Personal') ? 'personal' : 'practice';
        const starter = join(stage, variant + '.zip');
        writeFileSync(starter, bytes);
        const shared = ['LICENSE', 'plugin.json', 'skills/organize-naver-mail/SKILL.md'];
        assert.deepEqual(unzip(archive).trim().split('\n'), [...shared, 'mcp.json'].sort());
        for (const path of shared) assert.equal(unzip(archive, path), unzip(starter, path));
        assert.equal(unzip(archive, 'LICENSE'), readFileSync('LICENSE', 'utf8'));
        assert.match(unzip(starter, 'start.mjs'), /\.nmail-mcp-app/);
        assert.deepEqual(JSON.parse(unzip(archive, 'mcp.json')).mcpServers, {
          ['naver-mail-' + variant]: {
            type: 'stdio',
            command,
            args: ['stdio', ...(variant === 'personal' ? ['--naver'] : []), '--write'],
          },
        });
        assert.doesNotMatch(
          unzip(archive, 'mcp.json'),
          /Cellar|\/Users\/|\/home\/|NMAIL_|start\.mjs/u,
        );
      });
      assert.deepEqual(readdirSync(join(cwd, 'plugins')).sort(), [
        'NaverMail-Personal.zip',
        'NaverMail-Practice.zip',
      ]);
      assert.equal(spawnSync(process.execPath, [generator, command], { cwd }).status, 1);
    },
  );

  test(
    prefix + ' 설치 메뉴에서 해당 메일함의 ZIP 경로만 보여 준다',
    { skip: process.platform === 'win32' },
    async (t) => {
      const home = temp(t);
      const before = process.env.HOME;
      process.env.HOME = home;
      t.after(() => {
        if (before === undefined) delete process.env.HOME;
        else process.env.HOME = before;
      });
      const state = store(join(home, '.nmail-ip'));
      state.save('account.json', {
        id: randomUUID(),
        login: 'demo.user',
        password: 'fake-app-password',
      });
      const output = [];
      t.mock.method(console, 'log', (line) => output.push(line));
      for (const lang of ['ko', 'en'])
        for (const live of [true, false]) {
          output.length = 0;
          const answers = ['6', live ? '2' : '1', '3', '0', '0'];
          await startMenu(
            join(base, 'libexec/dist/cli.js'),
            async () => {
              assert.ok(answers.length);
              return answers.shift();
            },
            lang,
            home,
          );
          const text = output.join('\n');
          assert.match(text, /Finder.*Cmd\+Shift\+G/);
          assert.ok(
            text.includes(
              join(
                base,
                'libexec/plugins',
                live ? 'NaverMail-Personal.zip' : 'NaverMail-Practice.zip',
              ),
            ),
          );
          assert.ok(!text.includes(live ? 'NaverMail-Practice.zip' : 'NaverMail-Personal.zip'));
          assert.doesNotMatch(text, /fake-app-password/);
        }
    },
  );
}

test('Homebrew 플러그인은 개인 경로, Cellar 경로와 변경된 명령을 거부한다', (t) => {
  const cwd = temp(t);
  for (const path of [
    '/Users/owner/bin/nmail-mcp',
    '/opt/homebrew/Cellar/naver-mail-mcp/1/bin/nmail-mcp',
    '/usr/local/opt/naver-mail-mcp/bin/nmail-mcp --naver',
  ]) {
    const result = spawnSync(process.execPath, [generator, path], { cwd, encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /standard macOS Homebrew/);
    assert.deepEqual(readdirSync(cwd), []);
  }
});
