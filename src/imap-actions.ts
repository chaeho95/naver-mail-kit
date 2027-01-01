import { ImapFlow, type MailboxObject, type MessageStructureObject } from 'imapflow';
import type { Credentials } from './mail.ts';

export type MailRef = { folder: string; uidValidity: string; uid: number };
type Account = NonNullable<Credentials>;
type Change = { type: 'move'; destination: string } | { type: 'read'; seen: boolean };
type ChangeResult = { undoRef?: MailRef; priorSeen?: boolean };
type Selection = MailRef & { subject: string; receivedAt: string | null; seen: boolean };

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
async function session<T>(
  credentials: Account,
  folder: string,
  readOnly: boolean,
  operation: (client: ImapFlow, box: MailboxObject, signal: AbortSignal) => Promise<T>,
): Promise<T> {
  checkFolder(folder);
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
    const box = await client.mailboxOpen(folder, { readOnly });
    signal.throwIfAborted();
    if (
      (box.readOnly !== undefined && box.readOnly !== readOnly) ||
      !validEpoch(String(box.uidValidity))
    )
      throw new Error();
    return operation(client, box, signal);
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
        .match(/Naver Mail MCP(?: 이메일 인증|\]? 보안 알림)/u)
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
