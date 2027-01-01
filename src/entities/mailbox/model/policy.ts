import { z } from 'zod';
import { letterFields } from '../api/smtp.ts';

const owner = z.union([z.literal('demo'), z.uuid()]);
const exact = (x: string) =>
  x.trim() === x && !/[?*\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]/u.test(x);
const folder = z.string().min(1).max(256).refine(exact);
const pair = z
  .strictObject({ from: folder, to: folder })
  .refine((v) => v.from.toLowerCase() !== v.to.toLowerCase());
const distinct = (items: unknown[]) =>
  new Set(items.map((item) => JSON.stringify(item))).size === items.length;

// Only the owner-facing setup UI can persist these rules. No pattern matching.
export const policyFields = z
  .strictObject({
    owner,
    moves: z.array(pair).max(30).refine(distinct),
    read: z.array(folder).max(30).refine(distinct),
    recipients: z.array(letterFields.to.refine(exact)).max(30).refine(distinct),
  })
  .refine((v) => v.moves.length + v.read.length + v.recipients.length > 0);
export const claimFields = z.strictObject({
  owner,
  entries: z
    .array(z.strictObject({ hash: z.string().regex(/^[0-9a-f]{64}$/u), created: z.int() }))
    .max(500),
});
