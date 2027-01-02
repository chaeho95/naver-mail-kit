import type { ListResponse } from 'imapflow';
import { z } from 'zod';
import { HIDDEN, isPrivate, label } from '../../model/privacy.ts';
import { batchFolder } from './batch.ts';
import { validEpoch, validUid, MAX_UID, type Account, connection } from './session.ts';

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
        name.includes(HIDDEN)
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
          (row) =>
            row.specialUse?.toLowerCase() !== '\\archive' &&
            !row.flags?.has('\\Archive') &&
            // 급여나 병원처럼 민감한 이름의 폴더는 이름을 직접 지정했을 때만 정리한다.
            !isPrivate(row.path),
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
