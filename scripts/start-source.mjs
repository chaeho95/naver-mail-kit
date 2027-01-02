import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { makePlugins } from './make-plugins.mjs';
import { packInstaller, guides } from './pack-installer.mjs';

const root = resolve(import.meta.dirname, '..');
const path = (name) => join(root, name);
const read = (name) => readFileSync(path(name));
const stat = (name) => lstatSync(path(name), { throwIfNoEntry: false });
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const installer = 'installer.tgz';
const marker = '.nmail-source.json';
const outputs = [installer, 'plugins/NaverMail-Practice.zip', 'plugins/NaverMail-Personal.zip'];
const options = {
  cwd: root,
  env: { ...process.env, HUSKY: '0', npm_config_update_notifier: 'false' },
};
let hint = '프로젝트 전체가 있는 폴더에서 실행하세요.\nRun from a complete project checkout.';

function fingerprint() {
  const files = [
    'package.json',
    'pnpm-lock.yaml',
    'pnpm-workspace.yaml',
    'tsconfig.json',
    'starter/install.mjs',
    'starter/windows-access.mjs',
    'starter/plugin.mjs',
    'starter/organize-naver-mail/SKILL.md',
    'scripts/start-source.mjs',
    'scripts/build.mjs',
    'scripts/pack-installer.mjs',
    'scripts/site.mjs',
    'scripts/guide/template.html',
    'scripts/guide/style.css',
    'scripts/guide/app.js',
    'web/favicon.ico',
    'web/icon.svg',
    'scripts/make-plugins.mjs',
    ...guides,
    ...readdirSync(path('src'), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith('.ts'))
      .map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join('/'))
      .sort(),
  ];
  return hash(JSON.stringify(files.map((name) => [name, hash(read(name))])));
}

function build(stage, source) {
  const { packageManager } = JSON.parse(read('package.json'));
  if (!/^pnpm@\d+\.\d+\.\d+$/.test(packageManager)) throw Error();
  const pnpm = spawnSync('pnpm', ['--version'], { ...options, encoding: 'utf8', timeout: 15000 });
  const installed = pnpm.status === 0 && pnpm.stdout.trim() === packageManager.slice(5);
  const args = ['install', '--frozen-lockfile', '--ignore-scripts', '--prod=false'];
  if (process.env.npm_config_offline === 'true') args.push('--offline');
  console.error(
    '첫 실행 준비 중입니다. 인터넷에 연결한 채 기다려 주세요.\nPreparing the app. Keep this window open and stay connected.',
  );
  hint =
    '인터넷 연결과 저장 공간을 확인한 뒤 다시 실행하세요.\nCheck your internet connection and free disk space, then try again.';
  execFileSync(
    installed ? 'pnpm' : 'npm',
    installed ? args : ['exec', '--yes', '--package=' + packageManager, '--', 'pnpm', ...args],
    { ...options, timeout: 300000 },
  );
  hint =
    '앱을 만들지 못했습니다. 전체 소스를 새 폴더에 준비한 뒤 다시 시도하세요.\nBuild failed. Try again with a fresh checkout.';
  execFileSync(process.execPath, ['scripts/build.mjs'], options);
  renameSync(packInstaller(stage), join(stage, installer));
  mkdirSync(join(stage, 'plugins'));
  const digest = hash(readFileSync(join(stage, installer)));
  hint =
    '플러그인 ZIP을 만들지 못했습니다. zip 또는 Python 3을 설치하세요.\nInstall zip or Python 3 to create the plugins.';
  makePlugins(stage, digest, (name, bytes) => writeFileSync(join(stage, name), bytes));
  const files = Object.fromEntries(
    outputs.map((name) => [name, hash(readFileSync(join(stage, name)))]),
  );
  hint =
    '이 폴더에 저장할 수 없습니다. 쓰기가 가능한 개인 폴더를 사용하세요.\nChoose a personal folder where you can save files.';
  writeFileSync(join(stage, marker), JSON.stringify({ source, files }) + '\n');
  if (!stat('plugins')) mkdirSync(path('plugins'));
  for (const name of [...outputs, marker]) renameSync(join(stage, name), path(name));
  return digest;
}

function prepare(stage) {
  const source = fingerprint();
  hint =
    '기존 설치 파일 또는 플러그인이 다릅니다. 새 폴더에서 소스를 실행하세요.\nExisting files conflict. Use a fresh checkout.';
  if (stat('plugins') && !stat('plugins').isDirectory()) throw Error();
  if (stat(marker) && !stat(marker).isFile()) throw Error();
  const prior = stat(marker) && JSON.parse(read(marker));
  let complete = true;
  for (const name of outputs) {
    const info = stat(name);
    if (!info) complete = false;
    else if (!info.isFile() || prior?.files?.[name] !== hash(read(name))) throw Error();
  }
  return complete && prior?.source === source ? prior.files[installer] : build(stage, source);
}

function launch() {
  process.umask(0o077);
  const stage = mkdtempSync(path('.nmail-build-'));
  try {
    const digest = prepare(stage);
    // Use the same checksum gate and private installation as the prebuilt starter.
    copyFileSync(path(installer), join(stage, installer));
    copyFileSync(path('starter/install.mjs'), join(stage, 'install.mjs'));
    copyFileSync(path('starter/windows-access.mjs'), join(stage, 'windows-access.mjs'));
    hint =
      '설치를 마치지 못했습니다. 위 안내를 확인하세요.\nInstallation failed. Check the message above.';
    const command = execFileSync(process.execPath, [join(stage, 'install.mjs'), digest], {
      ...options,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    console.error('플러그인 폴더 / Plugins', path('plugins'));
    return command;
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

try {
  const command = launch();
  const result = spawnSync(command, ['start'], { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} catch {
  console.error(hint);
  process.exitCode = 1;
}
