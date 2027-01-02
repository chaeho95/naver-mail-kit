import { randomInt } from 'node:crypto';
import type { sendMail, readMail } from '../../../entities/mailbox/index.ts';
import {
  type OwnerAccount,
  Fault,
  type Context,
  randomId,
  type Pending,
  digest,
  equal,
} from '../../../entities/mailbox/index.ts';
import { renderEmail } from '../../../shared/ui/email.ts';
import { lifetime, pending, minute } from './session.ts';

export function accountFrom(data: Record<string, unknown>): OwnerAccount {
  const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
  const password = typeof data.password === 'string' ? data.password.trim() : '';
  if (
    email.length > 74 ||
    !/^[a-z0-9_-]+(?:\.[a-z0-9_-]+)*@naver\.com$/.test(email) ||
    !/^[!-~]{1,256}$/.test(password)
  )
    throw new Fault(400, 'invalid_account');
  return { login: email.slice(0, -10), password };
}

const verification = (code: string) =>
  renderEmail({
    label: '이메일 인증',
    title: '이메일 인증번호',
    lines: ['내 서버의 설정 화면에 아래 숫자 6자리를 입력하세요. 5분이 지나면 새로 받아야 합니다.'],
    code,
    care: {
      title: '다른 사람이나 AI에게 알려 주지 마세요',
      lines: [
        '직접 요청하지 않았다면 누군가 내 앱 비밀번호로 메일에 접속한 것입니다. 네이버에서 앱 비밀번호를 바로 삭제하세요.',
      ],
    },
    english: {
      title: 'Email verification code',
      lines: [
        'Enter the six digits above on your own setup page within 5 minutes. Never share them with anyone or an AI.',
        'If you did not ask for this code, someone signed in to your mail with your app password. Delete that password in Naver right away.',
      ],
    },
  });

export async function confirmAddress(
  ctx: Context,
  session: string,
  first: OwnerAccount | undefined,
  send: typeof sendMail,
  inspect: typeof readMail,
) {
  const cookie = first ? randomId() : session;
  const code = String(randomInt(1_000_000)).padStart(6, '0');
  const mac = ctx.sign('otp:' + cookie + ':' + code);
  // 발송 횟수를 먼저 예약한다. 저장소의 충돌 재시도 중에는 외부 요청을 하지 않는다.
  const account = await ctx.vault.change(({ owner }) => {
    if (owner.active) throw new Fault(409, 'already_setup');
    const now = Date.now();
    const draft: Pending = first
      ? {
          account: first,
          setupBinding: digest(ctx.setup),
          token: digest(cookie),
          end: now + lifetime,
        }
      : pending(ctx, owner, session);
    if (!first && !draft.otp) throw new Fault(401, 'expired');
    const times = (owner.mails ?? []).filter((t) => t > now - 1440 * minute);
    if (
      times.length >= 10 ||
      times.filter((t) => t > now - lifetime).length >= 5 ||
      times.some((t) => t > now - minute)
    )
      throw new Fault(429, 'cooldown');
    owner.mails = [...times, now];
    owner.pending = { ...draft, otp: { mac, end: now + 5 * minute, attempts: 0 } };
    return draft.account;
  });
  let checking = !!first;
  try {
    if (first) await inspect(account, 'list_folders');
    checking = false;
    const { text, html } = verification(code);
    await send(
      account,
      { to: account.login + '@naver.com', subject: 'Naver Mail Kit 이메일 인증', text },
      html,
    );
  } catch {
    await ctx.vault.change(({ owner }) => {
      if (owner.pending?.otp?.mac === mac) delete owner.pending;
    });
    throw new Fault(502, checking ? 'imap_failed' : 'mail_failed');
  }
  return { body: { stage: 'verify' }, cookie };
}

export async function verifyAddress(ctx: Context, session: string, code: unknown) {
  const cookie = randomId();
  const result = await ctx.vault.change(({ owner }) => {
    const draft = pending(ctx, owner, session);
    const otp = draft.otp;
    if (!otp || otp.end <= Date.now() || otp.attempts >= 5) throw new Fault(401, 'expired');
    if (
      typeof code !== 'string' ||
      !/^\d{6}$/.test(code) ||
      !equal(otp.mac, ctx.sign('otp:' + session + ':' + code))
    ) {
      // 실패 횟수도 원자적으로 저장한 뒤 오류를 반환한다.
      otp.attempts++;
      return otp.attempts === 5 ? 'expired' : 'invalid_code';
    }
    delete draft.otp;
    draft.token = digest(cookie);
  });
  if (result) throw new Fault(401, result);
  return { body: { stage: 'enroll' }, cookie };
}
