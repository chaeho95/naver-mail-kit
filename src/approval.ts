import { randomUUID } from 'node:crypto';
import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  readFileSync,
  fsyncSync,
  openSync,
  readdirSync,
  unlinkSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { withFileLock, Usage, type State } from './state.ts';
import { letterFields } from './smtp.ts';

const ttl = 15 * 60_000;
const capacity = 50;
const singleLine = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .regex(/^[^\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]+$/u)
    .refine((s) => s.trim().length > 0);
const folder = singleLine(256);
const ref = z.strictObject({
  folder,
  uidValidity: z
    .string()
    .regex(/^[1-9]\d{0,9}$/)
    .refine((v) => Number(v) <= 0xffffffff),
  uid: z.int().min(1).max(0xffffffff),
});
export const schema = z.discriminatedUnion('type', [
  z
    .strictObject({ type: z.literal('move'), ref, destination: folder })
    .refine((a) => a.ref.folder !== a.destination),
  z.strictObject({ type: z.literal('read'), ref, seen: z.boolean() }),
  z.strictObject({ type: z.literal('send'), ...letterFields }),
]);
const record = z.strictObject({
  id: z.uuidv4(),
  owner: z.string(),
  created: z.int(),
  action: schema,
});
export type MailRef = z.infer<typeof ref>;
export type Action = z.infer<typeof schema>;
type Entry = z.infer<typeof record>;
const unavailable = () => new Usage('요청이 없거나 만료, 취소 또는 처리되었습니다.');
const invalid = () => new Usage('승인 파일의 형식과 소유자 권한을 확인하세요.');
const timers = new Map<string, NodeJS.Timeout>();

// 이전 버전의 0600 파일만 이관한다. 암호문을 먼저 확정한 뒤 이전 파일을 지운다.
function previous(state: State, owner: string) {
  const root = state.path('approvals-' + owner.toLowerCase());
  const rows: { job?: Entry; file: string; dir: string }[] = [];
  const rootInfo = lstatSync(root, { throwIfNoEntry: false });
  if (!rootInfo) return rows;
  // Windows has no previous native release. Never read legacy unencrypted files here.
  if (process.platform === 'win32') throw invalid();
  if (
    !rootInfo.isDirectory() ||
    rootInfo.uid !== process.getuid?.() ||
    (rootInfo.mode & 0o7777) !== 0o700
  )
    throw invalid();
  for (const slot of readdirSync(root)) {
    if (!/^(?:slot-\d{1,2}|new-[a-f0-9-]{36})$/.test(slot)) continue;
    const dir = join(root, slot);
    const info = lstatSync(dir);
    if (!info.isDirectory() || info.uid !== process.getuid?.() || (info.mode & 0o7777) !== 0o700)
      throw invalid();
    for (const name of readdirSync(dir)) {
      if (!/^job-[a-f0-9-]{36}\.json$/.test(name)) continue;
      const file = join(dir, name);
      const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
      try {
        const s = fstatSync(fd);
        if (
          !s.isFile() ||
          s.uid !== process.getuid?.() ||
          s.nlink !== 1 ||
          (s.mode & 0o7777) !== 0o600 ||
          s.size > 65536
        )
          throw invalid();
        // An interrupted staging write was never submitted.
        if (slot.startsWith('new-')) {
          rows.push({ file, dir });
          continue;
        }
        const job = record.parse(JSON.parse(readFileSync(fd, 'utf8')));
        if (job.owner !== owner || name !== 'job-' + job.id + '.json') throw invalid();
        rows.push({ job, file, dir });
      } finally {
        closeSync(fd);
      }
    }
  }
  return rows;
}

export function approvals(state: State, owner: string) {
  if (owner !== 'demo' && !z.uuid().safeParse(owner).success) throw new Usage('계정을 확인하세요.');
  const file = 'approvals-' + owner.toLowerCase() + '.db';
  const path = state.path(file);
  function schedule(expires?: number) {
    clearTimeout(timers.get(path));
    timers.delete(path);
    if (expires === undefined) return;
    const timer = setTimeout(
      () => {
        timers.delete(path);
        try {
          transaction();
        } catch {
          /* Expiry is rechecked under the lock on every access. */
        }
      },
      Math.max(1, expires - Date.now()),
    ).unref();
    timers.set(path, timer);
  }
  function transaction(op?: { insert: Entry } | { consume: string }): Entry[] {
    try {
      return withFileLock(state.path('approvals.lock'), () => {
        const saved = state.read(file);
        const legacy = previous(state, owner);
        if (saved === undefined && !legacy.length && !op) {
          schedule();
          return [];
        }
        const db = new DatabaseSync(':memory:', { defensive: true });
        try {
          if (saved !== undefined) {
            if (typeof saved !== 'string') throw invalid();
            const bytes = Buffer.from(saved, 'base64');
            try {
              db.deserialize(bytes);
            } finally {
              bytes.fill(0);
            }
          }
          db.exec(
            'PRAGMA temp_store=MEMORY; PRAGMA journal_mode=MEMORY; PRAGMA secure_delete=ON; PRAGMA trusted_schema=OFF',
          );
          if (saved === undefined)
            db.exec(
              'CREATE TABLE pending(id TEXT PRIMARY KEY, created INTEGER NOT NULL, entry TEXT NOT NULL) STRICT',
            );
          const now = Date.now();
          const insert = db.prepare('INSERT OR IGNORE INTO pending VALUES(?,?,?)');
          for (const { job } of legacy) {
            if (job) insert.run(job.id, job.created, JSON.stringify(job));
          }
          const stale = db
            .prepare('DELETE FROM pending WHERE created > ? OR created <= ?')
            .run(now, now - ttl);
          const rows = db
            .prepare('SELECT id, created, entry FROM pending ORDER BY created, rowid LIMIT 51')
            .all()
            .map((row) => {
              const job = record.parse(JSON.parse(String(row.entry)));
              if (job.id !== row.id || job.created !== row.created || job.owner !== owner)
                throw invalid();
              return job;
            });
          if (rows.length > capacity) throw invalid();
          // Finish migration before a consume so a crash cannot resurrect a consumed request.
          const persist = () => {
            if (!db.prepare('SELECT 1 FROM pending LIMIT 1').get()) {
              state.remove(file);
              return;
            }
            const bytes = db.serialize();
            try {
              state.save(
                file,
                Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64'),
              );
            } finally {
              bytes.fill(0);
            }
          };
          if (legacy.length) {
            persist();
            for (const { file, dir } of legacy) {
              unlinkSync(file);
              const fd = openSync(
                dir,
                constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW,
              );
              try {
                fsyncSync(fd);
              } finally {
                closeSync(fd);
              }
            }
          }
          let changed = !!stale.changes;
          if (op && 'insert' in op) {
            if (rows.length >= capacity)
              throw new Usage('승인 대기 요청이 50건입니다. 먼저 검토하거나 취소하세요.');
            const job = op.insert;
            if (job.created > now || now - job.created >= ttl) throw unavailable();
            if (insert.run(job.id, job.created, JSON.stringify(job)).changes !== 1) throw invalid();
            rows.push(job);
            changed = true;
          }
          const consumed =
            op && 'consume' in op ? rows.find((v) => v.id === op.consume) : undefined;
          if (consumed) {
            db.prepare('DELETE FROM pending WHERE id=?').run(consumed.id);
            changed = true;
          }
          if (changed) persist();
          const remaining = rows.filter((v) => v !== consumed);
          schedule(
            remaining.length ? Math.min(...remaining.map((v) => v.created)) + ttl : undefined,
          );
          if (op && 'consume' in op && !consumed) throw unavailable();
          return rows;
        } finally {
          db.close();
        }
      });
    } catch (e) {
      if (e instanceof Usage) throw e;
      throw invalid();
    }
  }

  function propose(action: Action, expiresAt?: number) {
    const checked = schema.safeParse(action).data;
    if (!checked) throw new Usage('메일 작업의 대상과 입력 형식을 확인하세요.');
    const created = expiresAt === undefined ? Date.now() : expiresAt - ttl;
    if (!Number.isSafeInteger(created)) throw unavailable();
    const id = randomUUID();
    transaction({ insert: { id, owner, created, action: checked } });
    return id;
  }
  function find(id: string, consume = false) {
    const row = transaction(consume ? { consume: id } : undefined).find((v) => v.id === id);
    if (!row) throw unavailable();
    return row;
  }
  async function execute(
    id: string,
    perform: (action: Action) => Promise<Action | undefined>,
  ): Promise<{ undoId?: string }> {
    // Commit consumption before any network I/O. Never retry an ambiguous SMTP result.
    const job = find(id, true);
    if (Date.now() >= job.created + ttl) throw unavailable();
    let reverse: Action | undefined;
    try {
      reverse = await perform(job.action);
    } catch {
      throw new Usage('작업 결과를 확인할 수 없습니다. 다시 요청하기 전에 메일함을 확인하세요.');
    }
    if (!reverse) return {};
    try {
      return { undoId: propose(reverse) };
    } catch {
      throw new Usage(
        '작업은 완료했지만 되돌리기 요청을 저장하지 못했습니다. 메일함을 확인하세요.',
      );
    }
  }
  return {
    propose,
    pending: () =>
      transaction().map(({ id, action, created }) => ({ id, action, expiresAt: created + ttl })),
    get: (id: string) => find(id).action,
    cancel: (id: string) => {
      find(id, true);
    },
    execute,
  };
}

// 메일 앱이나 쓰기 MCP를 다시 열 때 만료된 요청부터 정리하고 나머지 만료 타이머를 복구한다.
export function resumeApprovals(state: State) {
  const owners = new Set<string>();
  for (const name of readdirSync(dirname(state.path('approvals.lock')))) {
    const id = /^approvals-(demo|[a-f0-9-]{36})(?:\.db)?$/.exec(name)?.[1];
    if (id && (id === 'demo' || z.uuid().safeParse(id).success)) owners.add(id);
  }
  for (const owner of owners) approvals(state, owner).pending();
}
