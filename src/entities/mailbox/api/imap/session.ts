import { ImapFlow, type MailboxObject } from 'imapflow';
import type { Credentials } from '../../model/owner-record.ts';

export type MailRef = { folder: string; uidValidity: string; uid: number };
export type Account = NonNullable<Credentials>;
export const MAX_UID = 0xffff_ffff;
export const SEEN = '\\Seen';

export function checkFolder(folder: string) {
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

export function validUid(uid: unknown): uid is number {
  return typeof uid === 'number' && Number.isInteger(uid) && uid > 0 && uid <= MAX_UID;
}

export function validEpoch(value: unknown): value is string {
  return typeof value === 'string' && /^[1-9]\d{0,9}$/.test(value) && Number(value) <= MAX_UID;
}

export function checkRef(ref: MailRef) {
  if (!validUid(ref?.uid) || !validEpoch(ref.uidValidity)) {
    throw new Error('유효한 메일 한 건을 선택하세요.');
  }
  checkFolder(ref.folder);
}

// 매 작업에 새 연결을 할당한다. 기록 작업의 결과가 불분명해도 재시도하지 않는다.
export async function connection<T>(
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

export async function session<T>(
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
