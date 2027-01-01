import { randomUUID, randomBytes } from 'node:crypto';
import {
  lstatSync,
  openSync,
  constants,
  fstatSync,
  readFileSync,
  closeSync,
  fsyncSync,
  writeFileSync,
  renameSync,
  rmSync,
  mkdtempSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ensurePrivateDirectory, checkPrivatePath } from '../../../../starter/windows-access.mjs';
import { Usage } from '../../../shared/lib/usage.ts';
import { fileProblem } from './schema.ts';

export const windows = process.platform === 'win32';
export function checkWindows(path: string, create = false) {
  try {
    if (create) ensurePrivateDirectory(path);
    else checkPrivatePath(path);
  } catch {
    throw new Usage(
      'Windows 개인 폴더 권한을 확인하세요. 로컬 NTFS와 Windows PowerShell이 필요합니다.',
    );
  }
}
export function safeDir(dir: string) {
  const info = lstatSync(dir);
  if (windows && info.isDirectory()) return checkWindows(dir);
  if (!info.isDirectory() || info.uid !== process.getuid?.() || (info.mode & 0o7777) !== 0o700)
    throw new Usage('설정 폴더 소유자와 권한 700을 확인하세요.');
}

export function readPrivate(file: string, max: number) {
  let fd;
  try {
    if (windows) {
      const entry = lstatSync(file, { throwIfNoEntry: false });
      if (!entry) return;
      if (!entry.isFile() || entry.nlink !== 1) throw fileProblem();
      checkWindows(file);
    }
    fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return;
    throw fileProblem();
  }
  try {
    const s = fstatSync(fd);
    if (
      !s.isFile() ||
      s.nlink !== 1 ||
      (!windows && (s.uid !== process.getuid?.() || (s.mode & 0o7777) !== 0o600)) ||
      s.size > max
    )
      throw new Usage('설정 파일 소유자와 권한 600을 확인하세요.');
    return readFileSync(fd);
  } finally {
    closeSync(fd);
  }
}

export function syncDir(dir: string) {
  // Node on Windows cannot open a directory for fsync. We flush the file before rename.
  if (windows) return;
  const fd = openSync(dir, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
  try {
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}

// SQLite는 빈 파일에만 프로세스 간 잠금을 건다. 비정상 종료 시 운영체제가 잠금을 해제한다.
export function withFileLock<T>(file: string, operation: () => T): T {
  safeDir(dirname(file));
  if (windows) {
    const entry = lstatSync(file, { throwIfNoEntry: false });
    if (entry && (!entry.isFile() || entry.nlink !== 1 || entry.size !== 0)) throw fileProblem();
    if (entry) checkWindows(file);
  }
  const fd = openSync(
    file,
    constants.O_CREAT | constants.O_RDWR | constants.O_NOFOLLOW | constants.O_NONBLOCK,
    0o600,
  );
  try {
    const info = fstatSync(fd);
    if (
      !info.isFile() ||
      info.nlink !== 1 ||
      (!windows && (info.uid !== process.getuid?.() || (info.mode & 0o7777) !== 0o600)) ||
      info.size !== 0
    )
      throw fileProblem();
  } finally {
    closeSync(fd);
  }
  const lock = new DatabaseSync(file, { timeout: 5000, defensive: true });
  try {
    lock.exec('PRAGMA journal_mode=MEMORY; BEGIN EXCLUSIVE');
    return operation();
  } finally {
    lock.close();
  }
}

export function atomicWrite(file: string, bytes: Buffer) {
  const dir = dirname(file);
  safeDir(dir);
  const temp = join(dir, 'new-' + randomUUID());
  const fd = openSync(temp, 'wx', 0o600);
  try {
    try {
      writeFileSync(fd, bytes);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    renameSync(temp, file);
    syncDir(dir);
  } finally {
    rmSync(temp, { force: true });
  }
}

// 완성된 키 폴더만 공개한다. 동시에 처음 실행해도 이미 설치된 키를 바꾸지 않는다.
export function localKey(dir: string, create: boolean) {
  const name = 'local-v1.key';
  if (!lstatSync(dir, { throwIfNoEntry: false })) {
    if (!create) throw fileProblem();
    const staging = windows ? dir + '.new-' + randomUUID() : mkdtempSync(dir + '.new-');
    if (windows) checkWindows(staging, true);
    const bytes = randomBytes(32);
    try {
      atomicWrite(join(staging, name), bytes);
      try {
        renameSync(staging, dir);
      } catch (error) {
        if (!(
          error instanceof Error &&
          'code' in error &&
          (error.code === 'ENOTEMPTY' ||
            error.code === 'EEXIST' ||
            (windows &&
              (error.code === 'EPERM' || error.code === 'EACCES') &&
              lstatSync(dir, { throwIfNoEntry: false })?.isDirectory()))
        ))
          throw error;
      }
      syncDir(dirname(dir));
    } finally {
      bytes.fill(0);
      rmSync(staging, { recursive: true, force: true });
    }
  }
  safeDir(dir);
  const key = readPrivate(join(dir, name), 32);
  if (key?.length !== 32) throw fileProblem();
  return key;
}
