import { api, ownerSignal } from '../../shared/api/owner.js';
import { home } from '../../shared/ui/elements.js';

// Browsers with WebAuthn JSON support perform base64url conversion natively.
export async function authenticate(enroll) {
  const { navigator, PublicKeyCredential } = globalThis;
  const type = enroll ? 'enroll' : 'login';
  if (
    !PublicKeyCredential?.parseCreationOptionsFromJSON ||
    !PublicKeyCredential.parseRequestOptionsFromJSON
  )
    throw Error('passkey_failed');
  const signal = ownerSignal();
  const options = await api(type + 'Options');
  const result = enroll
    ? await navigator.credentials.create({
        signal,
        publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(options),
      })
    : await navigator.credentials.get({
        signal,
        publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(options),
      });
  signal.throwIfAborted();
  if (!result?.toJSON) throw Error('passkey_failed');
  return api(type, { response: result.toJSON() });
}
export async function signIn(afterSignIn) {
  await authenticate(false);
  await afterSignIn();
}
export async function logout() {
  await api('logout');
  home();
}
