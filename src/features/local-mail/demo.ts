import { z } from 'zod';
import { type MailRef, reference, label } from '../../entities/mailbox/index.ts';
import type { State } from './storage/store.ts';

const same = (a: MailRef, b: MailRef) =>
  a.uid === b.uid && a.folder === b.folder && a.uidValidity === b.uidValidity;
export const fixture = 'demo-mail.json';
const row = reference.extend({
  seen: z.boolean(),
  subject: z.string(),
  receivedAt: z.string(),
  text: z.string(),
});
type Row = z.infer<typeof row>;
export function demoRows(state?: State): Row[] {
  const data = state?.read(fixture);
  if (data !== undefined) return z.array(row).max(100).parse(data);
  return [
    '오전 회의 일정',
    '로그인 인증번호 123456',
    '주간 보고서',
    '배송 안내',
    '여행 계획',
    '[광고] 주말 할인 소식',
    '정기 회의',
  ].map((subject, i) => ({
    folder: i === 6 ? '업무' : 'INBOX',
    uidValidity: '1',
    uid: 7 - i,
    subject,
    seen: i >= 2,
    receivedAt: new Date(Date.UTC(2026, 11, 31, 12 - i)).toISOString(),
    text: i === 0 ? '내일 오전 열 시에 회의실에서 만나요.' : '합성 메일 예시입니다.',
  }));
}
export function item(rows: Row[], ref: MailRef) {
  const found = rows.find((r) => same(r, ref));
  if (!found) throw Error('STALE');
  return found;
}
export function demoSummary(state: State, name: string, limit = 5) {
  const rows = demoRows(state);
  if (name === 'list_folders') {
    const names = new Set(['INBOX', '업무', 'Sent', ...rows.map((r) => r.folder)]);
    return {
      mode: 'demo',
      truncated: false,
      folders: [...names].map((n) => {
        const group = rows.filter((r) => r.folder === n);
        return {
          name: label(n, null),
          messages: group.length,
          unseen: group.filter((r) => !r.seen).length,
        };
      }),
    };
  }
  return {
    mode: 'demo',
    folder: 'INBOX',
    messages: rows
      .filter((r) => r.folder === 'INBOX')
      .slice(0, limit)
      .map((r) => ({ subject: label(r.subject, null), receivedAt: r.receivedAt })),
  };
}
