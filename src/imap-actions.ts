import {
  ImapFlow,
  type ListResponse,
  type MailboxObject,
  type MessageStructureObject,
} from 'imapflow';
import { z } from 'zod';
import { label, type Credentials } from './mail.ts';

export type MailRef = { folder: string; uidValidity: string; uid: number };
type Account = NonNullable<Credentials>;
type Change = { type: 'move'; destination: string } | { type: 'read'; seen: boolean };
type ChangeResult = { undoRef?: MailRef; priorSeen?: boolean };
type Selection = MailRef & { subject: string; receivedAt: string | null; seen: boolean };
export type Batch = {
  type: 'batch';
  folder: string;
  uidValidity: string;
  uids: number[];
  change: Change;
};
export type Cursor = { uidValidity: string; before: number };
type PageMessage = Omit<Selection, 'folder'> & { sender?: string };

const MAX_UID = 0xffff_ffff;
const TEXT_BYTES = 16 * 1024;
const SEEN = '\\Seen';

function checkFolder(folder: string) {
  if (
    typeof folder !== 'string' ||
    !folder ||
    folder.trim() !== folder ||
    folder.length > 512 ||
    /[\p{Cc}\p{Cf}]/u.test(folder)
  ) {
    throw new Error('메일함 이름을 확인하세요.');
  }
}

function validUid(uid: unknown): uid is number {
  return typeof uid === 'number' && Number.isInteger(uid) && uid > 0 && uid <= MAX_UID;
}

function validEpoch(value: unknown): value is string {
  return typeof value === 'string' && /^[1-9]\d{0,9}$/.test(value) && Number(value) <= MAX_UID;
}

function checkRef(ref: MailRef) {
  if (!validUid(ref?.uid) || !validEpoch(ref.uidValidity)) {
    throw new Error('유효한 메일 한 건을 선택하세요.');
  }
  checkFolder(ref.folder);
}

// 매 작업에 새 연결을 할당한다. 기록 작업의 결과가 불분명해도 재시도하지 않는다.
async function connection<T>(
  credentials: Account,
  readOnly: boolean,
  operation: (client: ImapFlow, signal: AbortSignal) => Promise<T>,
): Promise<T> {
  if (
    ![credentials?.login, credentials?.password].every(
      (v) => typeof v === 'string' && v.trim() && !/\p{Cc}/u.test(v),
    )
  )
    throw new Error('네이버 계정 설정을 확인하세요.');
  const client = new ImapFlow({
    host: 'imap.naver.com',
    port: 993,
    secure: true,
    tls: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
    auth: { user: credentials.login, pass: credentials.password },
    logger: false,
    emitLogs: false,
    logRaw: false,
    disableAutoIdle: true,
    disableCompression: true,
    connectionTimeout: 7000,
    greetingTimeout: 5000,
    socketTimeout: 10000,
    maxLiteralSize: 256 * 1024,
    maxResponseSize: 1024 * 1024,
  });
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, 20_000);
  const { signal } = controller;
  const failed = new Promise<never>((_, reject) => {
    signal.addEventListener('abort', () => reject(), { once: true });
    client.on('error', abort);
  });
  const run = async () => {
    await client.connect();
    signal.throwIfAborted();
    return operation(client, signal);
  };
  try {
    const result = await Promise.race([run(), failed]);
    // 이미 확인한 변경을 LOGOUT 실패 때문에 다시 요청하지 않도록 한다.
    await Promise.race([client.logout(), failed]).catch(() => {});
    return result;
  } catch {
    throw new Error(
      readOnly
        ? '메일을 조회할 수 없습니다. 목록과 연결 상태를 확인하세요.'
        : '메일 변경을 확인할 수 없습니다. 다시 시도하기 전에 메일함 상태를 확인하세요.',
    );
  } finally {
    clearTimeout(timer);
    try {
      client.close();
    } catch {
      /* 원본 오류에는 계정 정보가 포함될 수 있다. */
    }
  }
}

async function session<T>(
  credentials: Account,
  folder: string,
  readOnly: boolean,
  operation: (client: ImapFlow, box: MailboxObject, signal: AbortSignal) => Promise<T>,
): Promise<T> {
  checkFolder(folder);
  return connection(credentials, readOnly, async (client, signal) => {
    const box = await client.mailboxOpen(folder, { readOnly });
    signal.throwIfAborted();
    if (
      (box.readOnly !== undefined && box.readOnly !== readOnly) ||
      !validEpoch(String(box.uidValidity))
    )
      throw new Error();
    return operation(client, box, signal);
  });
}

export async function selectMail(
  credentials: Account,
  folder: string,
  limit: number,
): Promise<Selection[]> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100)
    throw new Error('조회 건수는 1~100 사이 정수여야 합니다.');
  return session(credentials, folder, true, async (client, box) => {
    const { exists, uidValidity } = box;
    if (exists === 0) return [];
    if (!validUid(exists)) throw new Error();
    const range = [Math.max(1, exists - limit + 1), exists].join(':');
    const rows = await client.fetchAll(range, {
      uid: true,
      flags: true,
      envelope: true,
      internalDate: true,
    });
    if (box.uidValidity !== uidValidity) throw new Error();
    return rows
      .sort((a, b) => b.seq - a.seq)
      .slice(0, limit)
      .map((row) => {
        if (!validUid(row.uid) || !row.flags) throw new Error();
        return {
          folder,
          uidValidity: String(uidValidity),
          uid: row.uid,
          seen: row.flags.has(SEEN),
          subject: row.envelope?.subject ?? '',
          receivedAt: row.internalDate instanceof Date ? row.internalDate.toJSON() : null,
        };
      });
  });
}

// 순번은 지금 열린 메일함에서만 사용한다. 이전 페이지의 마지막 UID가
// 이동·삭제되었다면 UID가 증가하는 순서를 이용해 그 직전 위치를 찾는다.
async function pageEnd(client: ImapFlow, exists: number, before: number, signal: AbortSignal) {
  if (before === 1) return 0;
  if (before === MAX_UID + 1) return exists;
  const anchor = await client.fetchOne(before, { uid: true }, { uid: true });
  if (anchor) {
    if (anchor.uid !== before || !validUid(anchor.seq) || anchor.seq > exists) throw new Error();
    return anchor.seq - 1;
  }
  // 직전 페이지를 통째로 옮긴 경우 마지막 순번부터 확인하면 즉시 끝난다.
  // UID는 항상 순번 이상이므로 상한보다 큰 순번은 탐색에서 제외한다.
  let lo = 0;
  let hi = Math.min(exists, before - 1);
  let seq = hi;
  while (lo < hi) {
    signal.throwIfAborted();
    const row = await client.fetchOne(seq, { uid: true });
    if (!row || !validUid(row.uid) || row.seq !== seq) throw new Error();
    if (row.uid < before) lo = seq;
    else hi = seq - 1;
    seq = Math.ceil((lo + hi) / 2);
  }
  return lo;
}

export async function pageMail(
  credentials: Account,
  folder: string,
  limit: number,
  cursor?: Cursor,
): Promise<{ messages: PageMessage[]; next: Cursor | null }> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100)
    throw new Error('잘못된 조회 건수입니다.');
  if (
    cursor !== undefined &&
    ((!validUid(cursor?.before) && cursor?.before !== MAX_UID + 1) ||
      !validEpoch(cursor.uidValidity))
  )
    throw new Error('메일 목록을 다시 확인하세요.');
  const bound = cursor && { ...cursor };
  return session(credentials, folder, true, async (client, box, signal) => {
    const uidValidity = String(box.uidValidity);
    const { exists } = box;
    if (bound && uidValidity !== bound.uidValidity) throw new Error();
    if (exists === 0) return { messages: [], next: null };
    if (!validUid(exists)) throw new Error();
    // EXPUNGE가 순번을 바꾸면 이 페이지를 폐기해 중간 메일이 누락되지 않게 한다.
    let renumbered = false;
    client.once('expunge', () => {
      renumbered = true;
    });
    const guard = () => {
      signal.throwIfAborted();
      if (renumbered || String(box.uidValidity) !== uidValidity || box.exists < exists)
        throw new Error();
    };
    const end = bound ? await pageEnd(client, exists, bound.before, signal) : exists;
    guard();
    if (!end) return { messages: [], next: null };
    const start = Math.max(1, end - limit + 1);
    const rows = await client.fetchAll([start, end].join(':'), {
      uid: true,
      flags: true,
      envelope: true,
      internalDate: true,
    });
    guard();
    if (rows.length !== end - start + 1) throw new Error();
    let before = bound?.before ?? MAX_UID + 1;
    const messages = rows
      .sort((a, b) => b.seq - a.seq)
      .map((row, i) => {
        if (row.seq !== end - i || !validUid(row.uid) || row.uid >= before || !row.flags)
          throw new Error();
        before = row.uid;
        const from = row.envelope?.from;
        const address = from?.length === 1 && from[0]?.address;
        return {
          uid: row.uid,
          uidValidity,
          seen: row.flags.has(SEEN),
          subject: row.envelope?.subject ?? '',
          receivedAt: row.internalDate instanceof Date ? row.internalDate.toJSON() : null,
          ...(address &&
          address.length <= 254 &&
          /^[^\s@\p{Cc}\p{Cf}]+@[^\s@\p{Cc}\p{Cf}]+$/u.test(address)
            ? { sender: address }
            : {}),
        };
      });
    return { messages, next: start > 1 ? { uidValidity, before } : null };
  });
}

async function seenState(client: ImapFlow, ref: MailRef) {
  const row = await client.fetchOne(ref.uid, { uid: true, flags: true }, { uid: true });
  if (!row || row.uid !== ref.uid || !row.flags) throw new Error();
  return row.flags.has(SEEN);
}

// 승인 터미널에 표시할 때 제어문자와 줄바꿈이 다른 항목처럼 보이지 않게 한다.
function displayLine(value: string | undefined): string {
  return (value ?? '').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, ' ').trim();
}

export async function inspectMail(
  credentials: Account,
  ref: MailRef,
): Promise<{
  subject: string;
  from: string;
  receivedAt: string | null;
  seen: boolean;
}> {
  checkRef(ref);
  const { folder, uid, uidValidity } = ref;
  return session(credentials, folder, true, async (client, box) => {
    if (String(box.uidValidity) !== uidValidity) throw new Error();
    const row = await client.fetchOne(
      uid,
      {
        uid: true,
        flags: true,
        envelope: true,
        internalDate: true,
      },
      { uid: true },
    );
    if (!row || row.uid !== uid || !row.flags || String(box.uidValidity) !== uidValidity) {
      throw new Error();
    }
    return {
      subject: displayLine(row.envelope?.subject),
      from:
        row.envelope?.from
          ?.map((sender) => displayLine(sender.address))
          .filter(Boolean)
          .join(', ') ?? '',
      receivedAt: row.internalDate instanceof Date ? row.internalDate.toJSON() : null,
      seen: row.flags.has(SEEN),
    };
  });
}

export async function changeMail(
  credentials: Account,
  ref: MailRef,
  action: Change,
): Promise<ChangeResult> {
  checkRef(ref);
  if (action?.type === 'move') {
    checkFolder(action.destination);
    if (ref.folder.toLowerCase() === action.destination.toLowerCase())
      throw new Error('다른 메일함을 선택하세요.');
  } else if (action?.type !== 'read' || typeof action.seen !== 'boolean') {
    throw new Error('지원하지 않는 메일 변경입니다.');
  }
  // 호출자의 객체가 비동기 처리 중 바뀌어도 처음 확인한 한 건만 사용한다.
  const target = { ...ref };
  const change = { ...action };
  return session(credentials, target.folder, false, async (client, box, signal) => {
    if (String(box.uidValidity) !== target.uidValidity) throw new Error();
    const priorSeen = await seenState(client, target);
    signal.throwIfAborted();
    if (String(box.uidValidity) !== target.uidValidity) throw new Error();
    if (change.type === 'read') {
      if (priorSeen === change.seen) return { priorSeen };
      const ok = change.seen
        ? await client.messageFlagsAdd(target.uid, [SEEN], { uid: true })
        : await client.messageFlagsRemove(target.uid, [SEEN], { uid: true });
      if (!ok || (await seenState(client, target)) !== change.seen) throw new Error();
      return { priorSeen };
    }
    // ImapFlow는 MOVE가 없을 때 COPY와 삭제로 대체한다. 이 경로는 허용하지 않는다.
    if (!client.capabilities.has('MOVE')) throw new Error();
    const moved = await client.messageMove(target.uid, change.destination, { uid: true });
    if (!moved) throw new Error();
    const uid = moved.uidMap?.get(target.uid);
    const uidValidity = String(moved.uidValidity);
    if (moved.uidMap?.size !== 1 || !validUid(uid) || !validEpoch(uidValidity)) return {};
    return { undoRef: { folder: change.destination, uidValidity, uid } };
  });
}

const batchFolder = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*?\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]+$/u)
  .refine((value) => value.trim() === value);
const batchSchema = z.strictObject({
  type: z.literal('batch'),
  folder: batchFolder,
  uidValidity: z.string().refine(validEpoch),
  uids: z
    .array(z.int().min(1).max(MAX_UID))
    .min(1)
    .max(100)
    .refine((values) => new Set(values).size === values.length),
  change: z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('read'), seen: z.boolean() }),
    z.strictObject({ type: z.literal('move'), destination: batchFolder }),
  ]),
});

export function checkedBatch(batch: Batch): Batch {
  const result = batchSchema.safeParse(batch);
  if (!result.success) throw new Error('메일함과 일괄 변경할 1~100통을 확인하세요.');
  const { folder, change } = result.data;
  if (change.type === 'move' && folder.toLowerCase() === change.destination.toLowerCase())
    throw new Error('다른 메일함을 선택하세요.');
  return result.data;
}

type Snapshot = { folder: string; uidValidity: string; before: number; total: number };
const folderNames = z.array(batchFolder).max(100);
const systemName =
  /^(?:trash|bin|deleted(?:items|messages|mail)?|drafts?|sent(?:items|messages|mail)?|outbox|junk(?:email|mail)?|spam|all(?:mail|messages)?|flagged|starred|important|휴지통|삭제(?:된)?(?:메일|편지)(?:함)?|임시(?:보관|저장|메일|편지)(?:함)?|보낸(?:메일|편지)(?:함)?|보낼(?:메일|편지)(?:함)?|스팸(?:(?:메일|편지)(?:함)?)?|전체(?:메일|편지)(?:함)?|중요(?:메일|편지)(?:함)?|내게쓴메일(?:함)?|수신확인)$/iu;

// IMAP 표준 특수 용도 표시가 없는 서버도 있다. 위험한 이름이나 특수 용도의
// 상위 폴더 아래에 있는 메일을 일반 사용자 메일함으로 간주하지 않는다.
function protectedFolder(row: ListResponse) {
  const role = row.specialUse?.toLowerCase();
  if (role && role !== '\\inbox' && role !== '\\archive') return true;
  if (
    Array.from(row.flags ?? []).some((flag) =>
      /^\\(?:trash|drafts|sent|junk|spam|all|allmail|flagged|starred|important|outbox|nonexistent)$/iu.test(
        flag,
      ),
    )
  )
    return true;
  const names = row.path.split(row.delimiter || '/');
  return names.some((name) => systemName.test(name.normalize('NFKC').replace(/[\s._-]+/gu, '')));
}

function snapshotBounds(row: ListResponse): Snapshot {
  const { messages: total, uidNext: before, uidValidity, path } = row.status ?? {};
  if (
    (path !== undefined && path !== row.path) ||
    (typeof uidValidity !== 'bigint' &&
      typeof uidValidity !== 'string' &&
      typeof uidValidity !== 'number') ||
    !validEpoch(String(uidValidity)) ||
    (!validUid(before) && before !== MAX_UID + 1) ||
    (total !== 0 && !validUid(total)) ||
    total >= before
  )
    throw new Error();
  return { folder: row.path, uidValidity: String(uidValidity), before, total };
}

// 모든 원본의 UIDNEXT를 첫 이동 전에 고정한다. 수신되거나 다른 폴더에서
// 옮겨 온 메일은 같은 작업에서 다시 청소하지 않는다.
export async function snapshotMail(
  credentials: Account,
  folders?: string[],
  destinations: string[] = [],
): Promise<Snapshot[]> {
  const selected = folders === undefined ? undefined : folderNames.min(1).parse(folders);
  const targets = new Set(folderNames.parse(destinations));
  if (selected && new Set(selected).size !== selected.length)
    throw new Error('중복된 메일함입니다.');
  return connection(credentials, true, async (client, signal) => {
    if (targets.size && !client.capabilities.has('MOVE')) throw new Error();
    const rows = await client.list({
      statusQuery: { messages: true, uidNext: true, uidValidity: true },
    });
    signal.throwIfAborted();
    const blocked = new Set(rows.filter(protectedFolder).map((row) => row.path));
    const available = new Map<string, ListResponse>();
    const listed = new Set<string>();
    for (const row of rows) {
      const name = row.path;
      if (listed.has(name)) throw new Error();
      listed.add(name);
      if (
        row.listed === false ||
        blocked.has(name) ||
        Array.from(row.flags ?? []).some((flag) => /^\\noselect$/iu.test(flag)) ||
        !batchFolder.safeParse(name).success ||
        label(name, credentials) !== name ||
        name === '[민감 정보 보호]'
      )
        continue;
      const parts = name.split(row.delimiter || '/');
      let parent = '';
      if (
        parts.some((part) => {
          parent = parent ? parent + (row.delimiter || '/') + part : part;
          return blocked.has(parent);
        })
      )
        continue;
      available.set(name, row);
    }
    for (const name of targets) {
      const row = available.get(name);
      if (!row) throw new Error();
      snapshotBounds(row);
    }
    const sources =
      selected ??
      [...available.values()]
        .filter(
          (row) => row.specialUse?.toLowerCase() !== '\\archive' && !row.flags?.has('\\Archive'),
        )
        .map((row) => row.path);
    const result: Snapshot[] = [];
    for (const name of sources) {
      const row = available.get(name);
      if (!row) throw new Error();
      const snapshot = snapshotBounds(row);
      if (!selected && snapshot.total === 0) continue;
      if (result.length >= 100) throw new Error();
      result.push(snapshot);
    }
    return result;
  });
}

// MOVE 도중 연결이 끊겨도 명령을 재전송하지 않는다. 원본에 남은 UID만
// 확인하며, 사라졌다는 사실만으로 대상 폴더에 도착했다고 단정하지 않는다.
export async function inspectRemaining(credentials: Account, batch: Batch): Promise<number[]> {
  const { folder, uidValidity, uids, change } = checkedBatch(batch);
  if (change.type !== 'move') throw new Error('이동 요청을 확인하세요.');
  return session(credentials, folder, true, async (client, box, signal) => {
    if (String(box.uidValidity) !== uidValidity || (box.path !== undefined && box.path !== folder))
      throw new Error();
    let changed = false;
    client.once('expunge', () => {
      changed = true;
    });
    const rows = await client.fetchAll(uids, { uid: true }, { uid: true });
    signal.throwIfAborted();
    if (changed || String(box.uidValidity) !== uidValidity) throw new Error();
    const requested = new Set(uids);
    const remaining = new Set<number>();
    for (const { uid } of rows) {
      if (!requested.has(uid) || remaining.has(uid)) throw new Error();
      remaining.add(uid);
    }
    return uids.filter((uid) => remaining.has(uid));
  });
}

// 일부 UID가 사라졌거나 응답이 섞인 경우 승인한 대상 전체를 확인할 수 없다.
async function batchRows(
  client: ImapFlow,
  box: MailboxObject,
  batch: Batch,
  preview: boolean,
  signal: AbortSignal,
) {
  const { uidValidity, uids } = batch;
  if (String(box.uidValidity) !== uidValidity) throw new Error();
  const rows = await client.fetchAll(
    uids,
    preview ? { uid: true, envelope: true } : { uid: true, flags: true },
    { uid: true },
  );
  signal.throwIfAborted();
  if (String(box.uidValidity) !== uidValidity || rows.length !== uids.length) throw new Error();
  const byUid = new Map(rows.map((row) => [row.uid, row]));
  return uids.map((uid) => {
    const row = byUid.get(uid);
    if (!row || !(preview ? row.envelope : row.flags)) throw new Error();
    return row;
  });
}

export async function inspectBatch(credentials: Account, batch: Batch) {
  const target = checkedBatch(batch);
  return session(credentials, target.folder, true, async (client, box, signal) => {
    const rows = await batchRows(client, box, target, true, signal);
    return rows.map(({ uid, envelope }) => ({
      uid,
      subject: displayLine(envelope?.subject),
      from:
        envelope?.from
          ?.map((sender) => displayLine(sender.address))
          .filter(Boolean)
          .join(', ') ?? '',
    }));
  });
}

export async function changeBatch(
  credentials: Account,
  batch: Batch,
  beforeMove?: () => Promise<void>,
): Promise<void> {
  const target = checkedBatch(batch);
  const { folder, uidValidity, uids, change } = target;
  return session(credentials, folder, false, async (client, box, signal) => {
    const rows = await batchRows(client, box, target, false, signal);
    signal.throwIfAborted();
    if (String(box.uidValidity) !== uidValidity) throw new Error();
    if (change.type === 'read') {
      const update = rows
        .filter((row) => row.flags!.has(SEEN) !== change.seen)
        .map((row) => row.uid);
      if (!update.length) return;
      const ok = change.seen
        ? await client.messageFlagsAdd(update, [SEEN], { uid: true })
        : await client.messageFlagsRemove(update, [SEEN], { uid: true });
      signal.throwIfAborted();
      if (
        !ok ||
        (await batchRows(client, box, target, false, signal)).some(
          (row) => row.flags!.has(SEEN) !== change.seen,
        )
      )
        throw new Error();
      return;
    }
    if (!client.capabilities.has('MOVE')) throw new Error();
    // 권한이 취소됐거나 다른 작업자가 맡았다면 MOVE를 보내지 않는다.
    if (beforeMove) {
      await beforeMove();
      signal.throwIfAborted();
      if (String(box.uidValidity) !== uidValidity) throw new Error();
    }
    const moved = await client.messageMove(uids, change.destination, { uid: true });
    signal.throwIfAborted();
    if (!moved || String(box.uidValidity) !== uidValidity) throw new Error();
    if (moved.uidMap) {
      const mapped = uids.map((uid) => moved.uidMap!.get(uid));
      if (
        moved.uidMap.size !== uids.length ||
        !mapped.every(validUid) ||
        new Set(mapped).size !== uids.length
      )
        throw new Error();
    } else {
      // UIDPLUS가 없는 서버도 MOVE가 끝난 뒤 원본 UID가 남아있는지 검사한다.
      const remaining = await client.fetchAll(uids, { uid: true }, { uid: true });
      if (remaining.length || String(box.uidValidity) !== uidValidity) throw new Error();
    }
  });
}

// 첨부된 원본 메일과 첨부 MIME 트리는 진입하지 않는다. 단일 본문은 IMAP의 1번 파트다.
function plainPart(node: MessageStructureObject | undefined, depth = 0): string | undefined {
  if (
    !node ||
    depth > 24 ||
    (node.disposition && node.disposition.toLowerCase() !== 'inline') ||
    node.dispositionParameters?.filename ||
    node.parameters?.name
  )
    return;
  if (node.type.toLowerCase() === 'text/plain') {
    const part = node.part ?? (depth === 0 ? '1' : undefined);
    if (part && /^[1-9]\d*(?:\.[1-9]\d*)*$/.test(part)) return part;
  }
  if (!node.type.toLowerCase().startsWith('multipart/')) return;
  for (const child of node.childNodes ?? []) {
    const part = plainPart(child, depth + 1);
    if (part) return part;
  }
}

export async function messageText(credentials: Account, ref: MailRef): Promise<string> {
  checkRef(ref);
  const { folder, uid, uidValidity } = ref;
  return session(credentials, folder, true, async (client, box, signal) => {
    if (String(box.uidValidity) !== uidValidity) throw new Error();
    const row = await client.fetchOne(
      uid,
      { uid: true, bodyStructure: true, envelope: true },
      { uid: true },
    );
    if (!row || row.uid !== uid || String(box.uidValidity) !== uidValidity) throw new Error();
    if (
      (row.envelope?.subject ?? '')
        .normalize('NFKC')
        .match(/Naver (?:Mail MCP|Agent Kit)(?: 이메일 인증|\]? 보안 알림)/u)
    )
      return '[민감 정보 보호]';
    const part = plainPart(row.bodyStructure);
    if (!part) return '';
    signal.throwIfAborted();
    const { content, meta } = await client.download(uid, part, {
      uid: true,
      decodeText: true,
      maxBytes: TEXT_BYTES,
      chunkSize: 4096,
    });
    if (!content) throw new Error();
    if (
      (meta.contentType && meta.contentType.toLowerCase() !== 'text/plain') ||
      (meta.disposition && meta.disposition.toLowerCase() !== 'inline') ||
      meta.filename
    ) {
      content.destroy();
      return '';
    }
    const bytes = Buffer.alloc(TEXT_BYTES);
    let used = 0;
    for await (const chunk of content) {
      signal.throwIfAborted();
      if (!Buffer.isBuffer(chunk)) throw new Error();
      used += chunk.copy(bytes, used);
      if (used === TEXT_BYTES) break;
    }
    // UTF-8 다중 바이트 문자의 중간에서 잘리면 마지막 불완전한 문자만 버린다.
    return new TextDecoder().decode(bytes.subarray(0, used), { stream: true });
  });
}
