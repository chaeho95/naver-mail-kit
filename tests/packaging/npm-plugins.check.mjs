import { startMenu } from '../../src/views/terminal/index.ts';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { makeNpmPlugins } from '../../scripts/make-plugins.mjs';

test(
  'Linux npm 설치 시 같은 플러그인을 만들고 해당 컴퓨터의 연습용 경로만 안내한다',
  { skip: process.platform !== 'linux' },
  async (t) => {
    const home = mkdtempSync(join(tmpdir(), 'nmail-npm-'));
    const before = process.env.HOME;
    process.env.HOME = home;
    t.after(() => {
      if (before === undefined) delete process.env.HOME;
      else process.env.HOME = before;
      rmSync(home, { recursive: true, force: true });
    });
    const app = join(home, '메일 설치', 'lib/node_modules/naver-mail-kit');
    mkdirSync(join(app, 'plugins'), { recursive: true });
    makeNpmPlugins(join(home, 'first'), (name, bytes) => writeFileSync(join(app, name), bytes));
    makeNpmPlugins(join(home, 'second'), (name, bytes) => {
      assert.deepEqual(readFileSync(join(app, name)), bytes);
      assert.ok(!bytes.includes(home));
    });
    const lines = [];
    t.mock.method(console, 'log', (line) => lines.push(line));
    for (const lang of ['ko', 'en']) {
      lines.length = 0;
      const answers = ['6', '1', '3', '0', '0'];
      await startMenu(
        join(app, 'dist/cli.js'),
        async () => {
          assert.ok(answers.length);
          return answers.shift();
        },
        lang,
        home,
      );
      assert.ok(lines.includes(join(app, 'plugins/NaverMail-Practice.zip')));
      assert.match(lines.join('\n'), /PATH.*command -v nmail-mcp/);
      assert.doesNotMatch(lines.join('\n'), /NaverMail-Personal|start\.sh|Homebrew/);
    }
  },
);
