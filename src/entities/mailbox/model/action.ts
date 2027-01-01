import { z } from 'zod';
import { letterFields } from '../api/smtp.ts';

const singleLine = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .regex(/^[^\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]+$/u)
    .refine((s) => s.trim().length > 0);
const folder = singleLine(256);
const ref = z.strictObject({
  folder,
  uidValidity: z
    .string()
    .regex(/^[1-9]\d{0,9}$/)
    .refine((v) => Number(v) <= 0xffffffff),
  uid: z.int().min(1).max(0xffffffff),
});
export const schema = z.discriminatedUnion('type', [
  z
    .strictObject({ type: z.literal('move'), ref, destination: folder })
    .refine((a) => a.ref.folder !== a.destination),
  z.strictObject({ type: z.literal('read'), ref, seen: z.boolean() }),
  z.strictObject({ type: z.literal('send'), ...letterFields }),
]);
export type MailRef = z.infer<typeof ref>;
export type Action = z.infer<typeof schema>;
