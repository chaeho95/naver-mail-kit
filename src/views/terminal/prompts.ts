import type { credentials } from '../../features/local-mail/index.ts';

export type Ask = (
  label: string,
  hidden?: boolean,
  preserveWhitespace?: boolean,
) => Promise<string>;
export type Language = 'ko' | 'en';
export type User = ReturnType<typeof credentials> | null;
export type Say = (ko: string, en: string) => string;

export const translate =
  (language: Language): Say =>
  (ko, en) =>
    language === 'ko' ? ko : en;
export const clean = (s: string) => s.replace(/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/gu, ' ');
export const say = (text: string) => console.log(text);
export function choice(input: string, size: number) {
  if (input === '0' || !input) return -1;
  if (!/^[1-9]\d*$/.test(input) || Number(input) > size) return -2;
  return Number(input) - 1;
}
