import {
  constants,
  openSync,
  closeSync,
  readFileSync,
  fstatSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  writeFileSync,
  renameSync,
  fsyncSync,
  rmSync,
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { homedir } from 'node:os';
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  randomUUID,
  timingSafeEqual,
  createHash,
} from 'node:crypto';
import { isIPv4 } from 'node:net';
import { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { claimFields, policyFields } from './policy-fields.ts';
import { checkPrivatePath, ensurePrivateDirectory } from '../starter/windows-access.mjs';
const windows = process.platform === 'win32';

export class Usage extends Error {}
export function publicIP(ip: unknown): ip is string {
  if (typeof ip !== 'string' || !isIPv4(ip)) return false;
  const [a = 0, b = 0, c = 0] = ip.split('.').map(Number);
  if (
    [0, 10, 127].includes(a) ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31)
  )
    return false;
  if (a === 192 && (b === 168 || (b === 0 && [0, 2].includes(c)) || (b === 88 && c === 99)))
    return false;
  if (a === 198 && ([18, 19].includes(b) || (b === 51 && c === 100))) return false;
  return !(a === 203 && b === 0 && c === 113);
}

const field = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^\p{Cc}\p{Z}]+$/u);
export const account = z.strictObject({ login: field, password: field, id: z.uuid() });
const tokenData = z.strictObject({
  ip: z.string(),
  owner: z.string(),
  write: z.boolean().default(false),
  hash: z.string().regex(/^[0-9a-f]{64}$/),
  expires: z.number().int(),
});

const fileProblem = () =>
  new Usage('개인 설정 또는 암호화 키를 확인하세요. 기존 키와 설정을 함께 복원하세요.');
const secret = z.string().regex(/^[0-9a-f]{64}$/);
const owner = z.union([z.literal('demo'), z.uuid()]);
const review = z.strictObject({ owner, secret, expires: z.int() });
const pair = z.strictObject({ cert: z.string().min(1), key: z.string().min(1) });
const demoRows = z
  .array(
    z.strictObject({
      uidValidity: z.string(),
      uid: z.int(),
      seen: z.boolean(),
      folder: z.string(),
      subject: z.string(),
      receivedAt: z.string(),
      text: z.string(),
    }),
  )
  .max(100);
const database = z.string().min(1);
function format(name: string) {
  if (name === 'account.json') return account;
  if (/^(demo|naver)-policy[.]json$/u.test(name)) return policyFields;
  if (/^(demo|naver)-claims[.]json$/u.test(name)) return claimFields;
  if (name === 'demo-mail.json') return demoRows;
  if (/^(demo|naver)-token\.json$/.test(name)) return tokenData;
  if (/^(demo|naver)-review\.json$/.test(name)) return review;
  if (/^acme-(production|staging)\.json$/.test(name)) return z.string().min(1);
  if (/^tls-[0-9.]+\.json$/.test(name) && isIPv4(name.slice(4, -5))) return pair;
  if (
    /^approvals-(demo|[a-f0-9-]{36})\.db$/.test(name) &&
    owner.safeParse(name.slice(10, -3)).success
  )
    return database;
}

function checkWindows(path: string, create = false) {
  try {
    if (create) ensurePrivateDirectory(path);
    else checkPrivatePath(path);
  } catch {
    throw new Usage(
      'Windows 개인 폴더 권한을 확인하세요. 로컬 NTFS와 Windows PowerShell이 필요합니다.',
    );
  }
}
function safeDir(dir: string) {
  const info = lstatSync(dir);
  if (windows && info.isDirectory()) return checkWindows(dir);
  if (!info.isDirectory() || info.uid !== process.getuid?.() || (info.mode & 0o7777) !== 0o700)
    throw new Usage('설정 폴더 소유자와 권한 700을 확인하세요.');
}

function readPrivate(file: string, max: number) {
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

function syncDir(dir: string) {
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

function atomicWrite(file: string, bytes: Buffer) {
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
function localKey(dir: string, create: boolean) {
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

const header = Buffer.from('nmail-local-v1\0');
const nonceSize = 12;
const authTagLength = 16;
const overhead = header.length + nonceSize + authTagLength;
const limit = (name: string) => (name.endsWith('.db') ? 8 * 1024 * 1024 : 65536 + overhead);

function encode(name: string, data: unknown) {
  const schema = format(name);
  if (!schema) throw new Usage('설정 이름 오류');
  const checked = schema.safeParse(data);
  if (!checked.success) throw fileProblem();
  if (schema === database) {
    const value = checked.data;
    if (typeof value !== 'string' || value.length > 4 * Math.ceil(limit(name) / 3))
      throw fileProblem();
    const bytes = Buffer.from(value, 'base64');
    if (bytes.toString('base64') !== value) throw fileProblem();
    return bytes;
  }
  return Buffer.from(JSON.stringify(checked.data));
}

function seal(name: string, key: Buffer, clear: Buffer) {
  if (clear.length + overhead > limit(name)) throw fileProblem();
  const nonce = randomBytes(nonceSize);
  const cipher = createCipheriv('aes-256-gcm', key, nonce, { authTagLength });
  cipher.setAAD(Buffer.concat([header, Buffer.from(name)]));
  const body = cipher.update(clear);
  return Buffer.concat([header, nonce, body, cipher.final(), cipher.getAuthTag()]);
}

function parse(bytes: Buffer): unknown {
  try {
    return JSON.parse(bytes.toString('utf8'));
  } catch {
    throw fileProblem();
  }
}

function decrypt(name: string, key: Buffer, bytes: Buffer) {
  if (bytes.length <= overhead || !bytes.subarray(0, header.length).equals(header))
    throw fileProblem();
  const start = header.length + nonceSize;
  const nonce = bytes.subarray(header.length, start);
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, nonce, { authTagLength });
    decipher.setAAD(Buffer.concat([header, Buffer.from(name)]));
    decipher.setAuthTag(bytes.subarray(-authTagLength));
    const data = Buffer.concat([
      decipher.update(bytes.subarray(start, -authTagLength)),
      decipher.final(),
    ]);
    try {
      return name.endsWith('.db') ? data.toString('base64') : parse(data);
    } finally {
      data.fill(0);
    }
  } catch {
    throw fileProblem();
  }
}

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
const digest = (v: string) => createHash('sha256').update(v).digest();
export function access(state: State, ip: string, owner = 'demo', write = false) {
  const file = owner === 'demo' ? 'demo-token.json' : 'naver-token.json';
  function current() {
    const record = tokenData.safeParse(state.read(file)).data;
    if (
      !record ||
      record.ip !== ip ||
      record.owner !== owner ||
      record.write !== write ||
      record.expires <= Date.now()
    )
      return null;
    if (owner !== 'demo' && credentials(state).id !== owner) return null;
    return record;
  }
  return {
    current,
    rotate() {
      const key = randomBytes(32).toString('base64url');
      state.save(file, {
        ip,
        owner,
        write,
        hash: digest(key).toString('hex'),
        expires: Date.now() + 30 * 86400000,
      });
      return key;
    },
    revoke() {
      state.remove(file);
    },
    accepts(header: unknown) {
      if (typeof header !== 'string' || !/^Bearer [A-Za-z0-9_-]{43}$/i.test(header)) return false;
      try {
        const stored = current();
        return (
          !!stored && timingSafeEqual(digest(header.slice(7)), Buffer.from(stored.hash, 'hex'))
        );
      } catch {
        return false;
      }
    },
  };
}
