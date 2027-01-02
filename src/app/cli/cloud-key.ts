import { randomBytes } from 'node:crypto';
import { credentials, store, registerDevice } from '../../features/local-mail/index.ts';
import { Usage } from '../../shared/lib/usage.ts';
import { cloudKey, oauthReviewSecret } from '../http/keys.ts';
import type { Options, Text } from './options.ts';
import { terminal, ask } from './terminal.ts';

export async function createCloudKey(values: Options, text: Text) {
  terminal();
  const local = values.write && values.naver ? credentials(store()) : null;
  const login =
    local?.login ??
    (values.naver
      ? await ask(
          text(
            'Vercel에 등록할 네이버 아이디(@naver.com 제외) ',
            'Naver ID for Vercel (without @naver.com) ',
          ),
        )
      : '');
  if (
    values.naver &&
    (!login || login.includes('@') || login.length > 256 || /[\p{Cc}\p{Z}]/u.test(login))
  )
    throw new Usage('아이디를 확인하세요.');
  const secret = values.write ? randomBytes(32).toString('hex') : undefined;
  const { token, hash, expires } = cloudKey(login, secret);
  if (secret) {
    registerDevice(store(), local?.id ?? 'demo', secret, expires);
    console.error(
      text(
        '이 기기에 검토 권한을 연결했습니다. 이전 전달 코드는 만료됩니다. 다음 비밀값은 Vercel Production에만 설정하세요.',
        'Review access is linked to this device. Previous codes have expired. Store the following secret only in Vercel Production.',
      ),
    );
    process.stdout.write(
      'NMAIL_REVIEW_SECRET=' +
        (values.oauth ? oauthReviewSecret(login, expires, secret) : secret) +
        '\n',
    );
  }
  if (values.oauth) {
    console.error(
      text(
        'Vercel Production에 설정하세요. NMAIL_KEY_SHA256은 제거하세요. Auth0에서 확인한 값으로 NMAIL_OAUTH_ISSUER(발급자), NMAIL_OAUTH_SUBJECT(소유자), NMAIL_OAUTH_CLIENT_ID(클라이언트)도 등록하세요.',
        'Use these settings in Vercel Production. Remove NMAIL_KEY_SHA256. Also set NMAIL_OAUTH_ISSUER, NMAIL_OAUTH_SUBJECT (owner) and NMAIL_OAUTH_CLIENT_ID with the values from Auth0.',
      ),
    );
    console.log(
      'NMAIL_AUTH=oauth\nNMAIL_MODE=' + (login ? 'naver' : 'demo') + '\nNMAIL_EXPIRES=' + expires,
    );
    return;
  }
  console.error(
    text(
      '아래 세 줄은 Vercel Production 환경 변수입니다. 원문 키는 클라이언트에만 보관하세요.',
      'Use the next three lines as Vercel Production environment variables. Keep the original key only in the client.',
    ),
  );
  console.log(
    'NMAIL_MODE=' +
      (login ? 'naver' : 'demo') +
      '\nNMAIL_KEY_SHA256=' +
      hash +
      '\nNMAIL_EXPIRES=' +
      expires,
  );
  process.stdout.write(
    text('클라이언트 전용 Bearer 키 (한 번만 표시) ', 'Client Bearer key (shown once) ') +
      token +
      '\n',
  );
  return;
}
