import { reserveNotice, deliverNotice } from './notices.ts';
import { randomInt } from 'node:crypto';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { decodeAttestationObject, decodeClientDataJSON } from '@simplewebauthn/server/helpers';
import { readMail, type Credentials } from './mail.ts';
import { sendMail } from './smtp.ts';
import { type Context, type State, Fault, randomId, digest, equal } from './vault.ts';

const minute = 60_000;
const prompt = 2 * minute;
const lifetime = 15 * minute;
const tokenPattern = /^[\w-]{43}$/;
type Account = NonNullable<Credentials>;
type Session = { token: string; end: number };
type Challenge = { challenge: string; end: number };
type Key = { id: string; publicKey: string; counter: number; user: string };
type Pending = Session & {
  account: Account;
  setupBinding?: string;
  otp?: { mac: string; end: number; attempts: number };
  registration?: Challenge & { user: string };
};

export type Owner = {
  active?: { account: Account; key: Key; recovery: string };
  pending?: Pending;
  mails?: number[];
  session?: Session;
  logins?: (Session & Challenge)[];
};

function valid(s: Session | undefined, cookie: string): s is Session {
  return !!s && s.end > Date.now() && tokenPattern.test(cookie) && equal(s.token, digest(cookie));
}

export function requireOwner({ owner }: State, session: string): void {
  if (!owner.active || !valid(owner.session, session)) throw new Fault(401, 'unauthorized');
}

export function credentials({ owner }: State): Credentials {
  return owner.active?.account ?? null;
}

function draftFor(ctx: Context, owner: Owner, session: string) {
  const draft = owner.pending;
  if (!valid(draft, session)) return;
  // 설치 도중 설정 코드를 변경하거나 제거하면 이전 브라우저의 등록도 막는다.
  if (owner.active) return draft.setupBinding === undefined ? draft : undefined;
  if (ctx.setup && draft.setupBinding && equal(draft.setupBinding, digest(ctx.setup))) return draft;
}
function pending(ctx: Context, owner: Owner, session: string) {
  const draft = draftFor(ctx, owner, session);
  if (!draft) throw new Fault(401, 'expired');
  return draft;
}

function stage(ctx: Context, owner: Owner, session: string) {
  if (owner.active && valid(owner.session, session))
    return {
      stage: 'ready',
      email: owner.active.account.login + '@naver.com',
      sessionExpires: owner.session.end,
    };
  const draft = draftFor(ctx, owner, session);
  if (draft) return { stage: draft.otp ? 'verify' : 'enroll' };
  return { stage: owner.active ? 'login' : 'setup' };
}

function accountFrom(data: Record<string, unknown>): Account {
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

async function confirmAddress(
  ctx: Context,
  session: string,
  first: Account | undefined,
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
    await send(account, {
      to: account.login + '@naver.com',
      subject: 'Naver Agent Kit 이메일 인증',
      text:
        '인증번호 ' +
        code +
        '\n5분 안에 본인의 설정 화면에서만 입력하세요. 다른 사람이나 AI에게 전달하지 마세요.\nEnter this verification code within 5 minutes on your own setup page only. Never share it with anyone or an AI.',
    });
  } catch {
    await ctx.vault.change(({ owner }) => {
      if (owner.pending?.otp?.mac === mac) delete owner.pending;
    });
    throw new Fault(502, checking ? 'imap_failed' : 'mail_failed');
  }
  return { body: { stage: 'verify' }, cookie };
}

async function verifyAddress(ctx: Context, session: string, code: unknown) {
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

function localResponse(value: unknown) {
  const response = value as AuthenticationResponseJSON | RegistrationResponseJSON;
  const data = decodeClientDataJSON(response.response.clientDataJSON);
  if (data.crossOrigin || data.topOrigin) throw new Fault(401, 'passkey_failed');
  return response;
}

async function enroll(ctx: Context, session: string, value: unknown, send: typeof sendMail) {
  const get = (owner: Owner) => {
    const draft = pending(ctx, owner, session);
    const info = draft.registration;
    if (draft.otp || !info || info.end <= Date.now()) throw new Fault(401, 'expired');
    return info;
  };
  const info = get((await ctx.vault.read()).owner);
  let key: Key;
  try {
    const response = localResponse(value) as RegistrationResponseJSON;
    // attestation:none만 사용한다. 임의의 인증서 검증을 위한 외부 요청은 불필요하다.
    const encoded = Buffer.from(response.response.attestationObject, 'base64url');
    if (decodeAttestationObject(encoded).get('fmt') !== 'none') throw Error();
    const result = await verifyRegistrationResponse({
      response,
      expectedChallenge: info.challenge,
      expectedOrigin: ctx.origin,
      expectedRPID: new URL(ctx.origin).hostname,
      requireUserVerification: true,
      requireUserPresence: true,
    });
    if (!result.verified || result.registrationInfo.credential.id !== response.id) throw Error();
    const { id, publicKey, counter } = result.registrationInfo.credential;
    key = { id, publicKey: Buffer.from(publicKey).toString('base64url'), counter, user: info.user };
  } catch {
    throw new Fault(401, 'passkey_failed');
  }
  const cookie = randomId(),
    recovery = randomId();
  const task = await ctx.vault.change((state) => {
    const { owner } = state;
    if (get(owner).challenge !== info.challenge || owner.active?.key.id === key.id)
      throw new Fault(401, 'passkey_failed');
    const { account } = pending(ctx, owner, session);
    // 첫 등록과 복구 모두 새 세션 하나만 허용한다. 이전 연결과 복구 코드도 함께 폐기한다.
    state.owner = {
      active: { account, key, recovery: digest(recovery) },
      session: { token: digest(cookie), end: Date.now() + lifetime },
    };
    state.grants = {};
    delete state.scans;
    delete state.sort;
    if (state.automation) state.automation.policies = {};
    return reserveNotice(state, owner.active ? 'recovered' : 'installed');
  });
  const notice = task ? await deliverNotice(ctx, task, send) : 'limited';
  return { body: { recovery, notice }, cookie };
}

async function login(ctx: Context, session: string, value: unknown) {
  const get = (owner: Owner) => {
    const challenge = owner.logins?.find((ticket) => valid(ticket, session));
    if (!challenge || !owner.active) throw new Fault(401, 'expired');
    return { challenge: challenge.challenge, key: owner.active.key };
  };
  const { challenge, key } = get((await ctx.vault.read()).owner);
  let counter: number;
  try {
    const response = localResponse(value) as AuthenticationResponseJSON;
    if (response.id !== key.id || response.response.userHandle !== key.user) throw Error();
    const result = await verifyAuthenticationResponse({
      response,
      expectedChallenge: challenge,
      expectedOrigin: ctx.origin,
      expectedRPID: new URL(ctx.origin).hostname,
      requireUserVerification: true,
      credential: {
        id: key.id,
        publicKey: Buffer.from(key.publicKey, 'base64url'),
        counter: key.counter,
      },
    });
    if (!result.verified) throw Error();
    counter = result.authenticationInfo.newCounter;
  } catch {
    throw new Fault(401, 'passkey_failed');
  }
  const cookie = randomId();
  await ctx.vault.change(({ owner }) => {
    const current = get(owner);
    if (
      current.challenge !== challenge ||
      current.key.id !== key.id ||
      current.key.counter !== key.counter
    )
      throw new Fault(401, 'expired');
    current.key.counter = counter;
    delete owner.logins;
    owner.session = { token: digest(cookie), end: Date.now() + lifetime };
  });
  return { body: { stage: 'ready' }, cookie };
}

export async function handleOwner(
  ctx: Context,
  action: string,
  data: Record<string, unknown>,
  session: string,
  send = sendMail,
  inspect = readMail,
): Promise<{ body: object; cookie?: string }> {
  const { vault } = ctx;
  const rpID = new URL(ctx.origin).hostname;
  switch (action) {
    case 'status':
      return { body: stage(ctx, (await vault.read()).owner, session) };
    case 'setup':
      if (typeof data.setup !== 'string' || !ctx.setup || !equal(data.setup, ctx.setup))
        throw new Fault(401, 'invalid_setup');
      return confirmAddress(ctx, session, accountFrom(data), send, inspect);
    case 'resend':
      return confirmAddress(ctx, session, undefined, send, inspect);
    case 'verify':
      return verifyAddress(ctx, session, data.code);
    case 'recover': {
      const cookie = randomId(),
        code = data.code;
      await vault.change(({ owner }) => {
        if (
          !owner.active ||
          typeof code !== 'string' ||
          !tokenPattern.test(code) ||
          !equal(owner.active.recovery, digest(code))
        )
          throw new Fault(401, 'invalid_recovery');
        owner.pending = {
          account: owner.active.account,
          token: digest(cookie),
          end: Date.now() + lifetime,
        };
      });
      return { body: { stage: 'enroll' }, cookie };
    }
    case 'enrollOptions': {
      const body = await generateRegistrationOptions({
        rpID,
        rpName: 'Naver Agent Kit',
        // 복구할 때에도 동일한 계정으로 표시하되 메일 주소는 인증기에 전달하지 않는다.
        userID: Buffer.from(ctx.sign('webauthn-user:' + ctx.origin), 'base64url'),
        userName: 'Naver Mail',
        userDisplayName: 'Naver Mail',
        timeout: prompt,
        attestationType: 'none',
        authenticatorSelection: { userVerification: 'required', residentKey: 'required' },
      });
      await vault.change(({ owner }) => {
        const draft = pending(ctx, owner, session);
        if (draft.otp) throw new Fault(401, 'unauthorized');
        draft.registration = {
          challenge: body.challenge,
          end: Date.now() + prompt,
          user: body.user.id,
        };
      });
      return { body };
    }
    case 'enroll':
      return enroll(ctx, session, data.response, send);
    case 'loginOptions': {
      const body = await generateAuthenticationOptions({
        rpID,
        timeout: prompt,
        userVerification: 'required',
      });
      const cookie = randomId();
      await vault.change(({ owner }) => {
        if (!owner.active) throw new Fault(401, 'unauthorized');
        const now = Date.now();
        owner.logins = (owner.logins ?? []).filter((t) => t.end > now).slice(-7);
        owner.logins.push({ token: digest(cookie), challenge: body.challenge, end: now + prompt });
      });
      return { body, cookie };
    }
    case 'login':
      return login(ctx, session, data.response);
    case 'logout': {
      const body = await vault.change(({ owner }) => {
        if (valid(owner.session, session)) delete owner.session;
        if (valid(owner.pending, session)) delete owner.pending;
        if (owner.logins) owner.logins = owner.logins.filter((t) => !valid(t, session));
        return stage(ctx, owner, '');
      });
      return { body, cookie: '' };
    }
    default:
      throw new Fault(400, 'bad_request');
  }
}
