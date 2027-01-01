import {
  closeSync,
  constants,
  fstatSync,
  fsyncSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { writeTools } from './actions.ts';
import { planningTools } from './planning.ts';
import { Usage } from './state.ts';
import { checkPrivatePath, ensurePrivateDirectory } from '../starter/windows-access.mjs';
const windows = process.platform === 'win32';

export function clientEntry(launcher: string, real: boolean, write: boolean) {
  return {
    command: process.execPath,
    args: [launcher, 'stdio', ...(real ? ['--naver'] : []), ...(write ? ['--write'] : [])],
    enabledTools: [
      'list_folders',
      'recent_messages',
      ...planningTools,
      ...(write ? writeTools : []),
    ].sort(),
  };
}

function checkDirectory(path: string) {
  const info = lstatSync(path);
  if (windows && info.isDirectory()) return checkPrivatePath(path);
  if (!info.isDirectory() || info.uid !== process.getuid?.() || (info.mode & 0o022) !== 0)
    throw new Usage(
      '본인 소유의 일반 폴더가 필요합니다. 연결된 폴더나 다른 사람이 수정할 수 있는 폴더는 사용할 수 없습니다.',
    );
}

// 메일 전용 폴더에 다른 프로젝트의 실행 설정이 섞이지 않게 한다.
function prepareDirectory(path: string, allowed: string, name: string) {
  if (windows) ensurePrivateDirectory(path);
  else {
    if (!lstatSync(path, { throwIfNoEntry: false })) mkdirSync(path, { mode: 0o700 });
    checkDirectory(path);
  }
  if (readdirSync(path).some((entry) => entry !== allowed))
    throw new Usage(
      '홈의 ' +
        name +
        ' 폴더에 다른 파일이 있습니다. 기존 폴더의 이름을 바꿔 보관한 후 다시 연결하세요.',
    );
}

function sameConfig(file: string, expected: unknown): boolean {
  if (windows) checkPrivatePath(file);
  const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const info = fstatSync(fd);
    if (
      !info.isFile() ||
      info.nlink !== 1 ||
      (!windows && (info.uid !== process.getuid?.() || (info.mode & 0o022) !== 0)) ||
      info.size > 65536
    )
      return false;
    return isDeepStrictEqual(JSON.parse(readFileSync(fd, 'utf8')), expected);
  } catch {
    return false;
  } finally {
    closeSync(fd);
  }
}

// https://antigravity.google/docs/mcp/ 의 작업 폴더 전용 설정만 만든다.
export function connectWorkspace(launcher: string, real: boolean, home = homedir()): string {
  const name = real ? 'NaverMailPersonal' : 'NaverMailPractice';
  if (!isAbsolute(launcher) || !isAbsolute(home))
    throw new Usage('프로그램이나 홈 폴더의 위치를 확인하지 못했습니다. 설치 경로를 확인하세요.');
  const workspace = join(home, name);
  const agents = join(workspace, '.agents');
  const file = join(agents, 'mcp_config.json');
  const config = { mcpServers: { 'naver-mail': clientEntry(launcher, real, true) } };
  try {
    checkDirectory(home);
    if (
      windows
        ? realpathSync.native(home).toLowerCase() !== resolve(home).toLowerCase()
        : realpathSync(home) !== resolve(home)
    )
      throw new Usage('홈 경로에 바로 가기가 있습니다. 본인의 실제 홈 폴더에서 다시 연결하세요.');
    prepareDirectory(workspace, '.agents', name);
    prepareDirectory(agents, 'mcp_config.json', name);
    const prior = lstatSync(file, { throwIfNoEntry: false });
    if (prior) {
      if (!prior.isFile() || !sameConfig(file, config))
        throw new Usage(
          '홈의 ' +
            name +
            ' 폴더에 다른 연결 설정이 있습니다. 기존 폴더 이름을 바꿔 보관한 후 다시 연결하세요.',
        );
      return workspace;
    }
    // 확인 직후 다른 프로세스가 파일을 만들어도 기존 파일을 열어 쓰지 않는다.
    const fd = openSync(
      file,
      constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW,
      0o600,
    );
    try {
      writeFileSync(fd, JSON.stringify(config, null, 2) + '\n');
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    return workspace;
  } catch (error) {
    if (error instanceof Usage) throw error;
    throw new Usage(
      '홈의 ' +
        name +
        ' 폴더에 연결 설정을 만들지 못했습니다. 폴더 권한과 남은 저장 공간을 확인하세요.',
    );
  }
}
