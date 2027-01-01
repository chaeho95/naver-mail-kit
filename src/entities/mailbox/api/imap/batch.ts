import type { ImapFlow } from 'imapflow';
import { type MailboxObject } from 'imapflow';
import { z } from 'zod';
import { type Change, displayLine } from './message.ts';
import { validEpoch, MAX_UID, type Account, session, SEEN, validUid } from './session.ts';

export type Batch = {
  type: 'batch';
  folder: string;
  uidValidity: string;
  uids: number[];
  change: Change;
};
export const batchFolder = z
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
