import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  accessSync,
  constants,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join } from 'node:path';

const windows = process.platform === 'win32';
const npmCli = join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
const launcher = ['node_modules', '@chaeho95', 'naver-mail-mcp', 'dist', 'cli.js'];
const [digest, action] = process.argv.slice(2);
const source = digest === '--source';

function readFile(path) {
  if (!lstatSync(path).isFile()) throw Error('Invalid file');
  return readFileSync(path);
}

function privateFolder(path, acl) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat) return false;
  if (!stat.isDirectory()) throw Error('Invalid installation directory');
  if (windows) acl.checkPrivatePath(path);
  else if (stat.uid !== process.getuid() || stat.mode & 0o077)
    throw Error('Unsafe installation directory');
  return true;
}

function command(prefix, acl) {
  if (!windows) {
    const bin = join(prefix, 'node_modules', '.bin', 'nmail-mcp');
    accessSync(bin, constants.X_OK);
    return bin;
  }
  // Do not follow junctions or symlinks to an executable outside the installation.
  let path = prefix;
  for (const part of launcher) {
    path = join(path, part);
    const stat = lstatSync(path);
    if (part === 'cli.js' ? !stat.isFile() : !stat.isDirectory())
      throw Error('Invalid entry point');
  }
  acl.checkPrivatePath(path);
  return path;
}

function install(root, destination, bytes, acl) {
  console.error('처음 한 번만 설치합니다. 인터넷에 연결한 채 기다려 주세요.');
  console.error('Installing for the first time. Please stay online and wait.');
  const stage = mkdtempSync(join(root, '.install-'));
  try {
    if (windows) acl.checkPrivatePath(stage);
    // Install exactly the bytes checked below, even if the user moves the extracted folder.
    const archive = join(stage, 'installer.tgz');
    writeFileSync(archive, bytes, { flag: 'wx' });
    const args = [
      'install',
      '--ignore-scripts',
      '--no-audit',
      '--no-fund',
      '--no-save',
      '--omit=dev',
      '--global=false',
      '--prefix',
      stage,
      './installer.tgz',
    ];
    // Run npm's JS entry with the same Node executable. No npm.cmd or command shell.
    const { status } = spawnSync(
      windows ? process.execPath : 'npm',
      windows ? [npmCli, ...args] : args,
      {
        cwd: stage,
        stdio: 'ignore',
        shell: false,
        windowsHide: true,
      },
    );
    if (status !== 0) throw Error('Install failed');
    command(stage, acl);
    rmSync(archive);
    renameSync(stage, destination);
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

let help = [
  'Node.js와 npm을 설치하세요. 26.x는 26.15.1부터, 24.x는 24.24.0부터 지원합니다.',
  'Install Node.js with npm. Use 26.15.1 or later 26.x, or 24.24.0 or later 24.x.',
  'https://nodejs.org/en/download',
];
try {
  // Both launchers use this check, including source installs before dependency setup.
  const version = process.versions.node;
  const [major, minor, patch] = version.split('.').map(Number);
  const supported =
    (major === 24 && minor >= 24) || (major === 26 && (minor > 15 || (minor === 15 && patch >= 1)));
  if (!/^\d+\.\d+\.\d+$/u.test(version) || !supported) throw Error();
  if (windows) accessSync(npmCli, constants.R_OK);
  else process.umask(0o077);
  if (digest === '--check-runtime' && process.argv.length === 3) process.exit(0);

  help = [
    '설치 파일이 손상되었거나 빠졌습니다. 시작용 ZIP을 다시 받아 새 폴더에 풀어 주세요.',
    'The installer is missing or damaged. Extract a fresh starter ZIP into a new folder.',
  ];
  if (process.argv.length > 4 || ![undefined, '--start', '--check'].includes(action)) throw Error();
  const folder = source ? dirname(import.meta.dirname) : import.meta.dirname;
  const expected = source
    ? JSON.parse(readFile(join(folder, '.nmail-source.json')).toString()).files['installer.tgz']
    : digest;
  const bytes = readFile(join(folder, 'installer.tgz'));
  if (createHash('sha256').update(bytes).digest('hex') !== expected) throw Error('Checksum');

  help = [
    '개인 폴더를 열 수 없습니다. 본인 계정으로 로그인하고 폴더 권한을 확인하세요.',
    'Cannot open the private folder. Sign in with your own account and check folder permissions.',
  ];
  const home = windows ? homedir() : process.env.HOME;
  if (!home || !isAbsolute(home)) throw Error('Invalid home');
  const root = join(home, '.nmail-mcp-app');
  const acl = windows ? await import('./windows-access.mjs') : null;
  if (windows) acl.ensurePrivateDirectory(root);
  else if (!privateFolder(root, acl)) mkdirSync(root, { mode: 0o700 });

  const destination = join(root, expected);
  if (!privateFolder(destination, acl)) {
    help = [
      '설치를 마치지 못했습니다. 인터넷 연결과 남은 저장 공간을 확인하고 다시 실행하세요.',
      'Installation failed. Check your internet connection and free disk space, then try again.',
    ];
    install(root, destination, bytes, acl);
  }
  help = [
    '설치된 앱을 열 수 없습니다. 홈 폴더의 .nmail-mcp-app 이름을 바꾸고 다시 실행하세요.',
    'Cannot open the installed app. Rename .nmail-mcp-app in your home folder and try again.',
  ];
  const executable = command(destination, acl);
  if (!action) process.stdout.write(executable);
  else {
    const mode = action === '--check' ? 'check' : 'start';
    const result = spawnSync(
      windows ? process.execPath : executable,
      windows ? [executable, mode] : [mode],
      {
        stdio: 'inherit',
        shell: false,
      },
    );
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
  }
} catch {
  console.error(help.join('\n'));
  process.exitCode = 1;
}
