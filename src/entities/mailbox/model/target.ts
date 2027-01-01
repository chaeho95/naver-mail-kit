import { z } from 'zod';
import { validateLetter } from '../api/smtp.ts';
import type { Action } from './action.ts';

export const folder = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]+$/u);
export const reference = z.strictObject({
  folder,
  uidValidity: z
    .string()
    .regex(/^[1-9][0-9]{0,9}$/)
    .refine((v) => Number(v) <= 4294967295),
  uid: z.number().int().positive().max(4294967295),
});
export function letter(a: Extract<Action, { type: 'send' }>) {
  const { to, subject, text } = a;
  return { to, subject, text };
}
export function checkAction(a: Action) {
  if (a.type === 'send') validateLetter(letter(a));
  else {
    reference.parse(a.ref);
    if (a.type === 'move') {
      folder.parse(a.destination);
      if (a.ref.folder === a.destination) throw Error('SAME_FOLDER');
    }
  }
}
