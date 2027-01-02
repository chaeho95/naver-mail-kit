import { z } from 'zod';
import type { Batch } from '../api/imap/batch.ts';
import type { snapshotMail } from '../api/imap/snapshot.ts';

// 도구 정의에 실리지 않도록 정규식 조건 대신 서버에서만 검사한다. 이유는 target.ts에 적었다.
const forbidden = /[*?\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]/u;
const folder = z
  .string()
  .min(1)
  .max(256)
  .refine((v) => v.trim() === v && !forbidden.test(v));
const categories = ['work', 'delivery', 'promotion', 'newsletter', 'shopping', 'finance'] as const;
export type SortCategory = (typeof categories)[number] | 'review';
const matches = z
  .strictObject({
    category: z.enum([...categories, 'review']),
    sender: z.email().max(254).optional(),
    domain: z
      .string()
      .max(253)
      .regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i)
      .optional(),
  })
  .refine((r) => Boolean(r.sender) !== Boolean(r.domain));
export const sortFields = {
  folders: z
    .array(folder)
    .min(1)
    .max(100)
    .optional()
    .describe(
      'Specify exact source folders, e.g. ["INBOX"]. Omitting this includes all eligible ordinary folders, even ones already organized.',
    ),
  destinations: z
    .strictObject({
      work: folder.optional(),
      delivery: folder.optional(),
      promotion: folder.optional(),
      newsletter: folder.optional(),
      shopping: folder.optional(),
      finance: folder.optional(),
    })
    .refine((x) => Object.values(x).some(Boolean))
    .describe(
      'Only categories to move, mapped to exact existing mailbox names. Leave others for review.',
    ),
  rules: z
    .array(matches)
    .max(30)
    .optional()
    .describe(
      'Exact sender or domain hints. Conflicts and private topics such as payments, sign-ins or health stay in place. Bodies are not inspected.',
    ),
};
export const sortInputSchema = z.strictObject(sortFields);
export type SortInput = z.infer<typeof sortInputSchema>;
export type SortRule = z.infer<typeof matches>;
export type Enqueue = (ticket: string, delaySeconds: number) => Promise<void>;
export type SortRun = {
  id: string;
  grant: string;
  client: string;
  clientHash: string;
  state: 'pending' | 'running' | 'paused' | 'completed' | 'cancelled' | 'expired';
  reason?: 'expired' | 'revoked' | 'interrupted' | 'budget' | 'queue' | 'mailbox' | 'limit';
  expires: number;
  updated: number;
  seq: number;
  arming?: number;
  dispatch?: number;
  sources: Awaited<ReturnType<typeof snapshotMail>>;
  destinations: SortInput['destinations'];
  rules: SortRule[];
  total: number;
  scanned: number;
  moved: number;
  review: number;
  unconfirmed: number;
  index: number;
  failures: number;
  groups: Batch[];
  writing?: boolean;
  lease?: { id: string; until: number };
  alert?: 'pending' | 'sent' | 'failed' | 'limited';
};
export function stopSort(r: SortRun, reason?: 'revoked' | 'expired') {
  r.state = reason === 'expired' ? 'expired' : 'cancelled';
  if (reason) r.reason = reason;
  else delete r.reason;
  if (r.writing) r.unconfirmed += r.groups[0]?.uids.length ?? 0;
  r.groups = [];
  delete r.lease;
  delete r.writing;
}
