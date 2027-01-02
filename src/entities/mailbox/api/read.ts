import { type StatusObject, type FetchMessageObject, ImapFlow } from 'imapflow';
import type { Credentials } from '../model/owner-record.ts';
import { HIDDEN, label } from '../model/privacy.ts';
import { type Account, connection } from './imap/session.ts';

type MailTool = 'list_folders' | 'recent_messages';
type FolderRow = {
  path: string;
  flags?: ReadonlySet<string>;
  status?: Pick<StatusObject, 'messages' | 'unseen'> | undefined;
};
type MessageRow = Pick<FetchMessageObject, 'seq' | 'envelope' | 'internalDate'>;
type FolderList = {
  folders: { name: string; messages: number | null; unseen: number | null }[];
  truncated: boolean;
};
type RecentMessages = {
  folder: 'INBOX';
  messages: { subject: string; receivedAt: string | null }[];
};
type MailData = FolderList | RecentMessages;

const FOLDER_LIMIT = 100;
// 네이버는 폴더마다 메일 수를 따로 물어야 해서 폴더가 많으면 오래 걸린다. 그때만 연결을 나눠 함께 센다.
const MANY_FOLDERS = 15;
const EXTRA_CONNECTIONS = 3;

function count(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function validateLimit(limit: unknown): asserts limit is number {
  if (typeof limit !== 'number' || !Number.isInteger(limit) || limit < 1 || limit > 10) {
    throw new Error('조회 건수는 1~10 사이 정수여야 합니다.');
  }
}

// 이번 EXAMINE 시점의 순번을 기준으로 정한다. 빈 메일함에는 FETCH를 보내지 않는다.
export function recentRange(exists: number, limit = 5): string | null {
  validateLimit(limit);
  if (count(exists) === null) throw new Error('메일함 크기를 확인할 수 없습니다.');
  if (exists === 0) return null;
  return `${Math.max(1, exists - limit + 1)}:${exists}`;
}

const selectable = (row: FolderRow) => !row.flags?.has('\\Noselect');

async function countMessages(client: ImapFlow, credentials: Account, rows: readonly FolderRow[]) {
  const waiting: FolderRow[] = [];
  for (const row of rows) {
    if (waiting.length === FOLDER_LIMIT) break;
    if (selectable(row) && !row.flags?.has('\\NonExistent')) waiting.push(row);
  }
  const lane = async (worker: ImapFlow) => {
    for (let row = waiting.shift(); row; row = waiting.shift()) {
      const status = await worker
        .status(row.path, { messages: true, unseen: true })
        .catch(() => false as const);
      if (status) row.status = status;
      else if (!worker.usable) {
        // 연결이 끊겼다면 이 폴더는 남은 연결이 센다.
        waiting.unshift(row);
        throw new Error();
      }
    }
  };
  const extra = Array.from({ length: waiting.length > MANY_FOLDERS ? EXTRA_CONNECTIONS : 0 }, () =>
    connection(credentials, true, lane).catch(() => {}),
  );
  try {
    await lane(client);
    await Promise.all(extra);
    await lane(client);
  } finally {
    // 기본 연결이 끊기면 추가 연결도 하던 폴더까지만 세고 끝낸다.
    waiting.length = 0;
  }
}

function folderList(
  rows: readonly FolderRow[],
  credentials: Credentials = null,
  exactNames = false,
): FolderList {
  const folders: FolderList['folders'] = [];
  for (const row of rows) {
    if (!selectable(row)) continue;
    if (folders.length === FOLDER_LIMIT) return { folders, truncated: true };
    const name = label(row.path, credentials);
    // 메뉴에서 표시용 이름을 실제 IMAP 경로로 잘못 쓰지 않는다.
    folders.push({
      name: exactNames && name !== row.path ? HIDDEN : name || '(이름 없음)',
      messages: count(row.status?.messages),
      unseen: count(row.status?.unseen),
    });
  }
  return { folders, truncated: false };
}

function recent(
  rows: MessageRow[],
  limit: number,
  credentials: Credentials = null,
): RecentMessages {
  const messages = rows
    .sort((a, b) => b.seq - a.seq)
    .slice(0, limit)
    .map((row) => ({
      subject: label(row.envelope?.subject, credentials) || '(제목 없음)',
      receivedAt: row.internalDate instanceof Date ? row.internalDate.toJSON() : null,
    }));
  return { folder: 'INBOX', messages };
}

function demo(name: MailTool, limit: number): MailData {
  if (name === 'list_folders')
    return folderList([
      { path: 'INBOX', status: { messages: 6, unseen: 2 } },
      { path: '업무', status: { messages: 3, unseen: 0 } },
    ]);
  const subjects = [
    '오전 회의 일정',
    '로그인 인증번호 123456',
    '주간 보고서',
    '배송 안내',
    '여행 계획',
    '[광고] 주말 할인 소식',
  ];
  return recent(
    subjects.map((subject, i) => ({
      seq: subjects.length - i,
      envelope: { subject },
      internalDate: new Date(Date.UTC(2026, 11, 31, 12 - i)),
    })),
    limit,
  );
}

async function query(
  client: ImapFlow,
  credentials: Account,
  name: MailTool,
  limit: number,
  exactNames: boolean,
): Promise<MailData> {
  await client.connect();
  if (name === 'list_folders') {
    const rows: FolderRow[] = await client.list();
    await countMessages(client, credentials, rows);
    return folderList(rows, credentials, exactNames);
  }
  // 매 호출은 전용 연결을 쓴다. EXAMINE으로 열고 본문이나 첨부파일은 요청하지 않는다.
  const box = await client.mailboxOpen('INBOX', { readOnly: true });
  if (box?.readOnly !== true) throw new Error();
  const range = recentRange(box?.exists, limit);
  if (range === null) return recent([], limit, credentials);
  const rows = await client.fetchAll(range, { envelope: true, internalDate: true });
  return recent(rows, limit, credentials);
}

export async function readMail(
  credentials: Credentials,
  name: string,
  args: unknown = {},
  purpose: 'summary' | 'selection' = 'summary',
): Promise<{ mode: 'demo' | 'naver' } & MailData> {
  if (name !== 'recent_messages' && name !== 'list_folders') {
    throw new Error('지원하지 않는 메일 도구입니다.');
  }
  if (
    !args ||
    typeof args !== 'object' ||
    Array.isArray(args) ||
    Object.keys(args).some((key) => name !== 'recent_messages' || key !== 'limit')
  ) {
    throw new Error('메일 조회 인자를 확인하세요.');
  }
  const limit = 'limit' in args && Object.hasOwn(args, 'limit') ? args.limit : 5;
  validateLimit(limit);
  if (credentials === null) return { mode: 'demo', ...demo(name, limit) };
  if (
    ![credentials?.login, credentials?.password].every(
      (v) => typeof v === 'string' && v.trim() && !/\p{Cc}/u.test(v),
    )
  ) {
    throw new Error('네이버 아이디와 앱 비밀번호를 확인하세요.');
  }
  let client: ImapFlow | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    client = new ImapFlow({
      host: 'imap.naver.com',
      port: 993,
      secure: true,
      tls: { rejectUnauthorized: true, minVersion: 'TLSv1.2' },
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
    // 활동이 끊기지 않는 서버에도 전체 대기 상한을 적용한다.
    const failure = new Promise<never>((_, reject) => {
      timer = setTimeout(reject, 20_000);
      client?.on('error', () => reject());
    });
    const result = await Promise.race([
      query(client, credentials, name, limit, purpose === 'selection'),
      failure,
    ]);
    await Promise.race([client.logout(), failure]);
    return { mode: 'naver', ...result };
  } catch {
    // 원본 예외는 계정, 서버 응답, 메일 정보를 포함할 수 있다.
    throw new Error(
      '메일 조회에 실패했습니다. 네트워크와 네이버 IMAP 설정, 앱 비밀번호를 확인하세요.',
    );
  } finally {
    clearTimeout(timer);
    try {
      client?.close();
    } catch {
      /* 연결 종료 시에도 내부 오류를 노출하지 않는다. */
    }
  }
}
