import type { ImapFlow } from 'imapflow';
import { type MessageStructureObject } from 'imapflow';
import {
  type MailRef,
  SEEN,
  type Account,
  checkRef,
  session,
  checkFolder,
  validUid,
  validEpoch,
} from './session.ts';

export type Change = { type: 'move'; destination: string } | { type: 'read'; seen: boolean };
type ChangeResult = { undoRef?: MailRef; priorSeen?: boolean };
const TEXT_BYTES = 16 * 1024;
async function seenState(client: ImapFlow, ref: MailRef) {
  const row = await client.fetchOne(ref.uid, { uid: true, flags: true }, { uid: true });
  if (!row || row.uid !== ref.uid || !row.flags) throw new Error();
  return row.flags.has(SEEN);
}

// 승인 터미널에 표시할 때 제어문자와 줄바꿈이 다른 항목처럼 보이지 않게 한다.
export function displayLine(value: string | undefined): string {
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

// 이 서버가 보낸 인증 메일과 보안 알림은 본문을 내보내지 않고 null로 알린다.
export async function messageText(
  credentials: Account,
  ref: MailRef,
): Promise<{ subject: string; text: string | null; cut?: boolean }> {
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
    const subject = row.envelope?.subject ?? '';
    if (
      subject
        .normalize('NFKC')
        .match(/Naver (?:Mail Kit|Mail MCP|Agent Kit)(?: 이메일 인증|\]? 보안 알림)/u)
    )
      return { subject, text: null };
    const part = plainPart(row.bodyStructure);
    if (!part) return { subject, text: '' };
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
      return { subject, text: '' };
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
    return {
      subject,
      text: new TextDecoder().decode(bytes.subarray(0, used), { stream: true }),
      ...(used === TEXT_BYTES && { cut: true }),
    };
  });
}
