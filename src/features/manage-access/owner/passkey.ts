import {
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
  verifyRegistrationResponse,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import { decodeClientDataJSON, decodeAttestationObject } from '@simplewebauthn/server/helpers';
import type { sendMail } from '../../../entities/mailbox/index.ts';
import {
  Fault,
  type Context,
  type Owner,
  type PasskeyRecord,
  randomId,
  digest,
  validSession,
} from '../../../entities/mailbox/index.ts';
import { reserveNotice, deliverNotice } from '../notices.ts';
import { pending, lifetime } from './session.ts';

function localResponse(value: unknown) {
  const response = value as AuthenticationResponseJSON | RegistrationResponseJSON;
  const data = decodeClientDataJSON(response.response.clientDataJSON);
  if (data.crossOrigin || data.topOrigin) throw new Fault(401, 'passkey_failed');
  return response;
}

export async function enroll(ctx: Context, session: string, value: unknown, send: typeof sendMail) {
  const get = (owner: Owner) => {
    const draft = pending(ctx, owner, session);
    const info = draft.registration;
    if (draft.otp || !info || info.end <= Date.now()) throw new Fault(401, 'expired');
    return info;
  };
  const info = get((await ctx.vault.read()).owner);
  let key: PasskeyRecord;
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

export async function login(ctx: Context, session: string, value: unknown) {
  const get = (owner: Owner) => {
    const challenge = owner.logins?.find((ticket) => validSession(ticket, session));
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
