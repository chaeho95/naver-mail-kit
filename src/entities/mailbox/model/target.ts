import { z } from 'zod';
import { validateLetter } from '../api/smtp.ts';
import type { Action } from './action.ts';

// 정규식으로 지정한 조건은 AI에 보내는 도구 정의에도 실린다. ChatGPT는 \p{...} 표기를 읽지 못해
// 연결의 모든 도구를 거부하므로 서버에서만 검사한다.
const hidden = /[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u;
export const folder = z
  .string()
  .min(1)
  .max(256)
  .refine((v) => !hidden.test(v));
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
