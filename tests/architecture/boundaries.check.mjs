import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import ts from 'typescript';
import { boundaries } from '../../scripts/lint/boundaries.mjs';

const linter = new Linter();
function lint(filename, code) {
  return linter
    .verify(
      code,
      [
        {
          files: ['**/*.{js,ts}'],
          languageOptions: { parser: tseslint.parser },
          plugins: { project: { rules: { boundaries } } },
          rules: { 'project/boundaries': 'error' },
        },
      ],
      { filename },
    )
    .map((issue) => issue.messageId ?? issue.message);
}

test('상위 계층, 이웃 기능, 구현 파일과 자기 공개 경로를 구분한다', () => {
  const file = 'src/features/local-mail/messages.ts';
  for (const [code, expected] of [
    ["import type { X } from '../../app/cli/run.ts'", 'upward'],
    ["type X = import('../../views/terminal/index.ts').X", 'upward'],
    ["export * from '../organize-mail/index.ts'", 'peer'],
    ["import('@/features/organize-mail/index.ts')", 'peer'],
    ["export { x } from '../../entities/mailbox/model/target.ts'", 'private'],
    ["import('@/entities/mailbox/api/../model/action.ts')", 'private'],
    ["import('./index.ts')", 'self'],
    ['import(name)', 'unknown'],
    ["import('../..' + '/app/cli/run.ts')", 'unknown'],
    ["import('../../web/app.js')", 'runtime'],
  ])
    assert.deepEqual(lint(file, code), [expected], code);
  assert.deepEqual(
    lint(file, "import { x } from '../../entities/mailbox/index.ts'; import('./demo.ts')"),
    [],
  );
  assert.deepEqual(lint('src/loose.ts', 'export const x = 1'), ['location']);
});

test('브라우저에는 웹 모듈만, 서버리스 진입점에는 빌드한 공개 경로만 연결한다', () => {
  for (const spec of ['node:fs', 'fs', '../src/cli.ts', '../api/owner.js', '../dist/cli.js']) {
    assert.deepEqual(lint('web/app.js', "import('" + spec + "')"), ['runtime'], spec);
  }
  assert.deepEqual(lint('web/app.js', "import './shared/api/owner.js'"), []);
  assert.deepEqual(lint('api/owner.js', "import '../dist/features/manage-access/index.js'"), []);
  assert.deepEqual(
    lint('api/owner.js', "import '../dist/features/manage-access/owner/handler.js'"),
    ['private'],
  );
});

// Also follow type imports and lazy entries. The npm build and the browser use different roots.
test('CLI, 웹, API에서 모든 모듈에 도달하며 참조가 순환하지 않는다', () => {
  const visited = new Set();
  const active = new Set();
  function walk(file) {
    if (visited.has(file)) return;
    assert.ok(!active.has(file), [...active, file].join(' → '));
    active.add(file);
    const { importedFiles } = ts.preProcessFile(readFileSync(file, 'utf8'), true, true);
    for (const { fileName } of importedFiles) {
      if (!fileName.startsWith('.')) continue;
      let target = resolve(dirname(file), fileName);
      if (target.startsWith(resolve('dist') + sep))
        target = resolve('src', relative('dist', target).replace(/\.js$/u, '.ts'));
      if (/\.(ts|js)$/u.test(target)) walk(target);
    }
    active.delete(file);
    visited.add(file);
  }
  walk(resolve('src/cli.ts'));
  walk(resolve('web/app.js'));
  for (const entry of readdirSync('api')) if (entry.endsWith('.js')) walk(resolve('api', entry));
  for (const dir of ['src', 'web']) {
    for (const file of readdirSync(dir, { recursive: true })) {
      if (/\.(ts|js)$/u.test(file)) assert.ok(visited.has(resolve(dir, file)), join(dir, file));
    }
  }
});
