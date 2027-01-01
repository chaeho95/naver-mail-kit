import { generateRegistrationOptions, generateAuthenticationOptions } from '@simplewebauthn/server';
import {
  type Context,
  sendMail,
  readMail,
  equal,
  Fault,
  randomId,
  tokenPattern,
  digest,
  validSession,
} from '../../../entities/mailbox/index.ts';
import { confirmAddress, accountFrom, verifyAddress } from './email.ts';
import { enroll, login } from './passkey.ts';
import { stage, lifetime, prompt, pending } from './session.ts';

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
        rpName: 'Naver Mail MCP',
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
        if (validSession(owner.session, session)) delete owner.session;
        if (validSession(owner.pending, session)) delete owner.pending;
        if (owner.logins) owner.logins = owner.logins.filter((t) => !validSession(t, session));
        return stage(ctx, owner, '');
      });
      return { body, cookie: '' };
    }
    default:
      throw new Fault(400, 'bad_request');
  }
}
