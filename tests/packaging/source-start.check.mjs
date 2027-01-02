import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { guides } from '../../scripts/pack-installer.mjs';

const root = resolve(import.meta.dirname, '../..');
const read = (file) => readFileSync(file, 'utf8');
const { packageManager } = JSON.parse(read(join(root, 'package.json')));
const posixTest = process.platform === 'win32' ? test.skip : test;

test('Windows는 설치된 Node.js로 실행하고 외부 인자를 그대로 전달하지 않는다', () => {
  for (const name of ['start.cmd', 'starter/start.cmd']) {
    const batch = read(join(root, name));
    assert.match(batch, /DisableDelayedExpansion/i);
    assert.ok(batch.includes('%%~$PATH:I'));
    assert.ok(batch.includes('set "NMAIL_ACTION=--start"'));
    assert.ok(batch.includes('if "%~1"=="--check" set "NMAIL_ACTION=--check"'));
    assert.doesNotMatch(batch, /wsl|bash|npm\.cmd|%\*/i);
  }
  assert.ok(read(join(root, 'start.cmd')).includes('"%~dp0starter\\install.mjs" --source'));
  assert.ok(
    read(join(root, 'starter/start.cmd')).includes('"%~dp0install.mjs" __INSTALLER_SHA256__'),
  );
});

posixTest('Mac과 Linux 셸 시작 파일은 LF를 사용한다', () => {
  for (const name of ['start.sh', 'start.command', 'starter/start.sh', 'starter/start.command']) {
    const file = join(root, name);
    assert.ok(!read(file).includes('\r'));
    execFileSync('/bin/bash', ['-n', file]);
  }
});

function project(t) {
  const home = mkdtempSync(join(tmpdir(), 'nmail-source-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const source = join(home, '한글 소스 (test)');
  const bin = join(home, 'bin');
  const put = (file, data, mode = 0o600) => {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, data, { mode });
  };
  const local = (name) => join(source, name);
  const icons = ['web/favicon.ico', 'web/icon.svg'];
  for (const file of ['start.sh', 'start.command', 'scripts', 'starter', ...icons, ...guides])
    cpSync(join(root, file), local(file), { recursive: true });
  for (const file of [
    'tsconfig.json',
    'pnpm-lock.yaml',
    'pnpm-workspace.yaml',
    'src/cli.ts',
    'src/app/cli/run.ts',
  ])
    put(local(file), 'fixture');
  put(
    local('package.json'),
    JSON.stringify({
      name: '@test/mail',
      private: true,
      type: 'module',
      version: '1.0.0',
      packageManager,
      bin: { 'nmail-mcp': 'dist/cli.js' },
      scripts: { prepare: 'exit 1' },
    }),
  );
  // Keep npm pack and the private install real, with no dependencies and an offline-only environment.
  put(
    local('scripts/build.mjs'),
    `import{mkdirSync,writeFileSync} from 'node:fs';
mkdirSync('dist',{recursive:true});
writeFileSync('dist/cli.js','#!/usr/bin/env node\\nconsole.log("opened " + process.argv[2])\\n',{mode:0o755});`,
  );
  // Make the real Markdown renderer available only after the simulated dependency install.
  put(
    join(bin, 'pnpm'),
    `#!/bin/bash
set -eu
if [ "$1" = "--version" ]; then echo "$TEST_VERSION"; exit; fi
echo "$*" >> "$HOME/deps"
mkdir -p node_modules
if [ ! -e node_modules/marked ]; then ln -s "$TEST_MARKED" node_modules/marked; fi
`,
    0o700,
  );
  put(
    join(bin, 'npm'),
    `#!/bin/bash
if [ "$1" = "exec" ]; then exec "$HOME/bin/pnpm" "$@"; fi
exec "$REAL_NPM" "$@"
`,
    0o700,
  );
  const env = {
    HOME: home,
    PATH: bin,
    TEST_VERSION: packageManager.slice(5),
    TEST_MARKED: join(root, 'node_modules', 'marked'),
    npm_config_offline: 'true',
    REAL_NPM: execFileSync('/bin/bash', ['-c', 'command -v npm'], { encoding: 'utf8' }).trim(),
    TEST_PATH: [bin, dirname(process.execPath), process.env.PATH].join(':'),
  };
  symlinkSync('/usr/bin/dirname', join(bin, 'dirname'));
  // Simulate a shell with Node available only after loading nvm.
  put(join(home, '.nvm/nvm.sh'), 'export PATH="$TEST_PATH"\n');
  const run = (file = 'start.sh') =>
    spawnSync('/bin/bash', [local(file)], { env, cwd: home, encoding: 'utf8', timeout: 20000 });
  return { local, home, env, run };
}

posixTest('소스 폴더를 Git 없이 시작하고 재실행할 때 설치본을 재사용한다', (t) => {
  const { local, home, run } = project(t);
  const requireSite = createRequire(local('scripts/site.mjs'));
  assert.ok(!existsSync(local('node_modules/marked')));
  const first = run();
  assert.equal(first.status, 0, first.stderr);
  assert.equal(first.stdout.trim(), 'opened start');
  assert.equal(typeof requireSite('marked').parse, 'function');
  assert.ok(!existsSync(local('.git')));
  const digest = createHash('sha256')
    .update(readFileSync(local('installer.tgz')))
    .digest('hex');
  const installed = join(home, '.nmail-mcp-app', digest, 'node_modules');
  assert.ok(existsSync(join(installed, '.bin/nmail-mcp')));
  assert.ok(!existsSync(join(installed, 'marked')));
  const app = join(installed, '@test/mail');
  for (const file of ['README.md', 'README.en.md', 'docs/README.md'])
    assert.equal(read(join(app, file)), read(join(root, file)));
  assert.match(read(join(app, 'index.html')), /<!doctype html>/i);
  for (const mode of ['Practice', 'Personal']) {
    const plugin = local('plugins/NaverMail-' + mode + '.zip');
    const launcher = execFileSync('unzip', ['-p', plugin, 'start.mjs'], { encoding: 'utf8' });
    assert.ok(launcher.includes(digest));
    assert.ok(launcher.includes("'" + mode.toLowerCase() + "' === 'personal'"));
  }
  const second = run('start.command');
  assert.equal(second.status, 0, second.stderr);
  assert.equal(second.stdout.trim(), 'opened start');
  assert.equal(
    read(join(home, 'deps')).trim(),
    'install --frozen-lockfile --ignore-scripts --prod=false --offline',
  );
  // A nested source change must invalidate the cached installer even when the entry stays the same.
  const marker = () => JSON.parse(read(local('.nmail-source.json'))).source;
  const previous = marker();
  writeFileSync(local('src/app/cli/run.ts'), 'changed');
  const rebuilt = run();
  assert.equal(rebuilt.status, 0, rebuilt.stderr);
  assert.notEqual(marker(), previous);
  assert.equal(read(join(home, 'deps')).trim().split('\n').length, 2);
  writeFileSync(local('installer.tgz'), 'changed');
  assert.match(run().stderr, /Existing files conflict/);
  assert.equal(read(local('installer.tgz')), 'changed');
  assert.ok(!readdirSync(local('.')).some((name) => name.startsWith('.nmail-build-')));
});

posixTest('pnpm 버전이 맞지 않으면 packageManager에 고정된 버전을 요청한다', (t) => {
  const { home, env, run } = project(t);
  env.TEST_VERSION = '0.0.0';
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    read(join(home, 'deps')).trim(),
    'exec --yes --package=' +
      packageManager +
      ' -- pnpm install --frozen-lockfile --ignore-scripts --prod=false --offline',
  );
});

posixTest('외부 폴더를 가리키는 plugins 링크가 있으면 설치 전에 중단한다', (t) => {
  const { home, local, run } = project(t);
  symlinkSync(home, local('plugins'));
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Existing files conflict/);
  assert.ok(!existsSync(join(home, 'deps')));
});

posixTest('시작용 ZIP의 두 실행 경로가 같은 파일을 검증하고 변조된 설치 파일을 거부한다', (t) => {
  const { local, home, run, env } = project(t);
  const first = run();
  assert.equal(first.status, 0, first.stderr);
  const options = {
    cwd: local('.'),
    encoding: 'utf8',
    timeout: 30000,
    env: { ...env, PATH: env.TEST_PATH, GITHUB_ACTIONS: 'true' },
  };
  const check = (script, ...args) => spawnSync(process.execPath, [script, ...args], options);
  const source = check(local('starter/install.mjs'), '--source', '--check');
  assert.equal(source.status, 0, source.stderr);
  assert.equal(source.stdout.trim(), 'opened check');
  cpSync(local('installer.tgz'), local('test-mail-1.0.0.tgz'));
  execFileSync(process.execPath, [local('scripts/starter.mjs')], options);
  const directory = join(home, '설치 테스트 (files)');
  execFileSync('unzip', ['-q', local('NaverMail-Start-1.0.0.zip'), '-d', directory], options);
  const file = (part) => join(directory, 'NaverMail-Start', part);
  const checksum = createHash('sha256')
    .update(readFileSync(file('installer.tgz')))
    .digest('hex');
  assert.equal(read(file('windows-access.mjs')), read(local('starter/windows-access.mjs')));
  assert.equal(read(file('install.mjs')), read(local('starter/install.mjs')));
  for (const launcher of ['start.sh', 'start.cmd']) {
    const contents = read(file(launcher));
    assert.ok(contents.includes(checksum));
    assert.ok(!contents.includes('__INSTALLER_SHA256__'));
    if (launcher.endsWith('.cmd')) assert.doesNotMatch(contents, /(?<!\r)\n/u);
  }
  const launch = (mode) => check(file('install.mjs'), checksum, mode);
  assert.equal(launch('--start').stdout.trim(), 'opened start');
  assert.equal(launch('--check').stdout.trim(), 'opened check');
  assert.equal(launch('--naver').status, 1);
  writeFileSync(file('installer.tgz'), 'changed');
  assert.equal(launch('--check').status, 1);
  writeFileSync(local('installer.tgz'), 'changed');
  assert.equal(check(local('starter/install.mjs'), '--source', '--check').status, 1);
});

test('시작 파일과 npm은 지원하는 Node.js 버전과 다운로드 주소를 동일하게 안내한다', () => {
  const { engines } = JSON.parse(read(join(root, 'package.json')));
  assert.equal(engines.node, '>=24.24.0 <25 || >=26.15.1 <27');
  for (const launcher of [
    'start.cmd',
    'starter/start.cmd',
    'starter/start.sh',
    'starter/install.mjs',
  ]) {
    const script = read(join(root, launcher));
    for (const value of ['24.24.0', '26.15.1', 'https://nodejs.org/en/download']) {
      assert.ok(script.includes(value), launcher + ' ' + value);
    }
  }
});

test('시작 파일은 지원 범위의 정식 Node.js에서만 설치를 허용한다', (t) => {
  const home = mkdtempSync(join(tmpdir(), 'nmail-runtime-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const check = `
    Object.defineProperty(process.versions,'node',{value:process.argv[1]});
    process.argv=[process.execPath, 'install.mjs', '--check-runtime'];
    await import('./starter/install.mjs');
  `;
  for (const [version, supported] of [
    ['22.24.0', false],
    ['24.23.9', false],
    ['24.24.0', true],
    ['24.25.0', true],
    ['25.1.0', false],
    ['26.14.9', false],
    ['26.15.0', false],
    ['26.15.1-rc.1', false],
    ['26.15.1', true],
    ['26.15.2', true],
    ['26.16.0', true],
    ['27.0.0', false],
  ]) {
    const result = spawnSync(process.execPath, ['--input-type=module', '--eval', check, version], {
      cwd: root,
      env: { ...process.env, HOME: home, USERPROFILE: home },
      encoding: 'utf8',
      timeout: 5000,
    });
    assert.ifError(result.error);
    assert.equal(result.status, supported ? 0 : 1, version + ' ' + result.stderr);
    if (!supported) assert.ok(result.stderr.includes('https://nodejs.org/en/download'), version);
    assert.equal(result.stdout, '');
  }
  assert.deepEqual(readdirSync(home), []);
});
