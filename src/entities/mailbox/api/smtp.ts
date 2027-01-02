import nodemailer from 'nodemailer';
import type { SMTPTransportOptions } from 'nodemailer';
import { z } from 'zod';
import type { Credentials } from '../model/owner-record.ts';

export type Letter = { to: string; subject: string; text: string };

const hidden = /[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]/u;
const address = z.email();

// 입력 즉시 확인하는 메뉴와 최종 전송에서 동일한 기준을 사용한다.
export const letterFields = {
  to: z
    .string()
    .max(254)
    .refine((to) => {
      const at = to.indexOf('@');
      return (
        to.length <= 254 &&
        address.safeParse(to).success &&
        at <= 64 &&
        to
          .slice(at + 1)
          .split('.')
          .every((part) => part.length <= 63 && !part.endsWith('-'))
      );
    }),
  // UTF-16 코드 단위 상한을 먼저 적용한 뒤 실제 유니코드 코드 포인트 수를 센다.
  subject: z
    .string()
    .max(240)
    .refine(
      (s) =>
        s.length <= 240 &&
        !!s.trim() &&
        !hidden.test(s) &&
        !s.includes('=?') &&
        [...s].length <= 120,
    ),
  text: z
    .string()
    .max(8000)
    .refine(
      (s) =>
        s.length <= 8000 &&
        !!s.trim() &&
        !hidden.test(s.replace(/\r?\n/g, ' ')) &&
        [...s].length <= 4000,
    ),
};
const fields = z.strictObject(letterFields);
function checkedLetter(letter: Letter): Letter {
  const result = fields.safeParse(letter);
  if (!result.success) throw Error('받는 주소 한 개와 제목, 일반 텍스트 본문을 확인하세요.');
  const { to, subject, text } = result.data;
  const at = to.indexOf('@');
  const domain = to.slice(at + 1);
  return { to: to.slice(0, at + 1) + domain.toLowerCase(), subject, text };
}

export function validateLetter(letter: Letter): void {
  checkedLetter(letter);
}

export async function sendMail(
  credentials: NonNullable<Credentials>,
  letter: Letter,
  // 서버가 직접 만든 안내 메일에만 쓴다. AI나 사용자가 쓴 편지는 승인한 글자 그대로 보낸다.
  html?: string,
): Promise<void> {
  const { to, subject, text } = checkedLetter(letter);
  const login = credentials?.login;
  const password = credentials?.password;
  if (
    typeof login !== 'string' ||
    login.length > 64 ||
    !/^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/.test(login) ||
    typeof password !== 'string' ||
    !password ||
    password.length > 256 ||
    hidden.test(password) ||
    /\s/u.test(password)
  )
    throw Error('네이버 아이디와 앱 비밀번호를 확인하세요.');
  const from = login + '@naver.com';
  const options: SMTPTransportOptions = {
    host: 'smtp.naver.com',
    port: 465,
    secure: true,
    tls: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
    auth: { user: login, pass: password },
    forceAuth: true,
    pool: false,
    maxRecipients: 1,
    disableFileAccess: true,
    disableUrlAccess: true,
    logger: false,
    debug: false,
    transactionLog: false,
    dnsTimeout: 5000,
    connectionTimeout: 7000,
    greetingTimeout: 5000,
    socketTimeout: 10000,
  };
  try {
    const transport = nodemailer.createTransport(options);
    try {
      const info = await transport.sendMail({
        from: { address: from, name: '' },
        to: { address: to, name: '' },
        envelope: { from, to: [to] },
        subject,
        text,
        ...(html !== undefined && { html }),
        signal: AbortSignal.timeout(20_000),
      });
      if (
        info.accepted.length !== 1 ||
        info.accepted[0] !== to ||
        info.rejected.length !== 0 ||
        info.envelope.from !== from ||
        info.envelope.to.length !== 1 ||
        info.envelope.to[0] !== to ||
        !/^250(?:[ -]|$)/.test(info.response)
      )
        throw Error('SMTP_UNCONFIRMED');
    } finally {
      transport.close();
    }
  } catch {
    // 응답이 끊긴 시점에는 서버가 이미 메일을 접수했을 수 있다.
    throw Error('SMTP 접수 여부를 확인할 수 없습니다. 자동으로 다시 보내지 않습니다.');
  }
}
