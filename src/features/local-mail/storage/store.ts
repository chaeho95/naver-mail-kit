import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve, basename, dirname } from 'node:path';
import { Usage } from '../../../shared/lib/usage.ts';
import { header, limit, decrypt, encode, parse, seal } from './codec.ts';
import {
  windows,
  checkWindows,
  safeDir,
  withFileLock,
  readPrivate,
  localKey,
  atomicWrite,
  syncDir,
} from './files.ts';
import { format, fileProblem, account } from './schema.ts';

export function store(dir = join(homedir(), '.nmail-ip')) {
  dir = resolve(dir);
  if (windows) checkWindows(dir, true);
  else mkdirSync(dir, { recursive: true, mode: 0o700 });
  safeDir(dir);
  const keyDir = join(basename(dir) === '.nmail-ip' ? dirname(dir) : dir, '.nmail-keys');
  const marker = join(dir, '.local-v1');
  const fingerprint = (key: Buffer) => createHash('sha256').update(header).update(key).digest();

  function path(name: string) {
    safeDir(dir);
    if (!/^[a-z][a-z.0-9-]+$/.test(name)) throw new Usage('설정 이름 오류');
    return join(dir, name);
  }

  // 기존 설정 전체를 먼저 검사한다. 한 파일이라도 거절되면 원본을 그대로 두며
  // 마이그레이션이 끝난 이후에는 어떤 파일도 평문으로 다시 받아들이지 않는다.
  function initialize() {
    withFileLock(path('local-migration.lock'), migrate);
  }
  function migrate() {
    const pending = new Map<string, Buffer>();
    let key: Buffer | undefined;
    try {
      if (readPrivate(marker, 32)) return;
      for (const name of readdirSync(dir).filter(format)) {
        const raw = readPrivate(path(name), limit(name));
        if (!raw) throw fileProblem();
        if (raw.subarray(0, header.length).equals(header)) {
          // 중간에 종료된 변환은 같은 키로 검증된 경우에만 이어서 처리한다.
          key ??= localKey(keyDir, false);
          decrypt(name, key, raw);
        } else {
          if (
            windows ||
            /-(policy|claims)[.]json$/u.test(name) ||
            name.endsWith('.db') ||
            raw.length > 65536
          )
            throw fileProblem();
          pending.set(name, encode(name, parse(raw)));
        }
      }
      key ??= localKey(keyDir, true);
      for (const [name, clear] of pending) atomicWrite(path(name), seal(name, key, clear));
      atomicWrite(marker, fingerprint(key));
    } finally {
      for (const clear of pending.values()) clear.fill(0);
      key?.fill(0);
    }
  }

  function withKey<T>(run: (key: Buffer) => T): T {
    const expected = readPrivate(marker, 32);
    if (!expected) throw fileProblem();
    const key = localKey(keyDir, false);
    try {
      if (!fingerprint(key).equals(expected)) throw fileProblem();
      return run(key);
    } finally {
      key.fill(0);
    }
  }

  if (!readPrivate(marker, 32) && readdirSync(dir).some(format)) initialize();

  function read(name: string): unknown {
    if (!format(name)) throw new Usage('설정 이름 오류');
    const bytes = readPrivate(path(name), limit(name));
    if (!bytes) return undefined;
    return withKey((key) => decrypt(name, key, bytes));
  }
  function save(name: string, data: unknown) {
    const file = path(name);
    const clear = encode(name, data);
    try {
      if (!readPrivate(marker, 32)) initialize();
      withKey((key) => atomicWrite(file, seal(name, key, clear)));
    } finally {
      clear.fill(0);
    }
  }

  return {
    read,
    path,
    save,
    remove(name: string) {
      if (!format(name)) throw new Usage('설정 이름 오류');
      rmSync(path(name), { force: true });
      syncDir(dir);
    },
  };
}

export function credentials(state: State) {
  const value = account.safeParse(state.read('account.json'));
  if (!value.success)
    throw new Usage('먼저 account 명령에서 네이버 아이디와 앱 비밀번호를 등록하세요.');
  return value.data;
}

export type State = ReturnType<typeof store>;
