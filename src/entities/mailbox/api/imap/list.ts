import type { ImapFlow } from 'imapflow';
import {
  type MailRef,
  type Account,
  session,
  validUid,
  SEEN,
  MAX_UID,
  validEpoch,
} from './session.ts';

type Selection = MailRef & { subject: string; receivedAt: string | null; seen: boolean };
export type Cursor = { uidValidity: string; before: number };
type PageMessage = Omit<Selection, 'folder'> & { sender?: string };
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
