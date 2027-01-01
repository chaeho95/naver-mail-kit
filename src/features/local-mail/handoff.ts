import { hkdfSync, randomUUID, randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';
import { readdirSync, rmSync, openSync, constants, fsyncSync, closeSync } from 'node:fs';
import { dirname } from 'node:path';
import { z } from 'zod';
import { schema, type Action } from '../../entities/mailbox/index.ts';
import type { State } from './storage/store.ts';

// 서버리스 인스턴스에서는 권한이 제한된 검토 요청만 전달한다. 실행은 발급한 기기에서 담당한다.
const life = 15 * 60_000;
const maxLength = 40_000;
const prefix = 'v2.';
const nonceLength = 12;
const authTagLength = 16;
const secretKey = z.string().regex(/^[a-f0-9]{64}$/);
const record = z.strictObject({
  owner: z.string(),
  secret: secretKey,
  expires: z.number().int(),
});
const ticket = z.strictObject({ id: z.uuidv4(), created: z.int().nonnegative(), action: schema });

// 같은 기기 키를 사용하는 OAuth 검증과 이관 코드 암호화의 용도를 분리한다.
function encryptionKey(secret: string) {
  if (!secretKey.safeParse(secret).success) throw Error('DEVICE');
  return Buffer.from(hkdfSync('sha256', Buffer.from(secret, 'hex'), '', 'nmail-review-v2', 32));
}

const file = (owner: string) => (owner === 'demo' ? 'demo-review.json' : 'naver-review.json');
export function registerDevice(state: State, owner: string, secret: string, expires: string) {
  state.save(file(owner), record.parse({ owner, secret, expires: Date.parse(expires) }));
}
export function ticketFor(secret: string, action: Action) {
  const data = ticket.safeParse({ id: randomUUID(), created: Date.now(), action }).data;
  if (!data) throw Error('TICKET');
  const nonce = randomBytes(nonceLength);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(secret), nonce, { authTagLength });
  cipher.setAAD(Buffer.from(prefix));
  const bytes = Buffer.concat([
    nonce,
    cipher.update(JSON.stringify(data), 'utf8'),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  const code = prefix + bytes.toString('base64url');
  if (code.length > maxLength) throw Error('TICKET');
  return code;
}

function openTicket(secret: string, code: string) {
  try {
    if (typeof code !== 'string' || code.length > maxLength || !code.startsWith(prefix))
      throw Error();
    const encoded = code.slice(prefix.length);
    const bytes = Buffer.from(encoded, 'base64url');
    // Node는 패딩, 공백, 여분 비트 등도 디코딩하므로 발급한 표기만 허용한다.
    if (bytes.length <= nonceLength + authTagLength || bytes.toString('base64url') !== encoded)
      throw Error();
    const nonce = bytes.subarray(0, nonceLength);
    const decipher = createDecipheriv('aes-256-gcm', encryptionKey(secret), nonce, {
      authTagLength,
    });
    decipher.setAAD(Buffer.from(prefix));
    decipher.setAuthTag(bytes.subarray(-authTagLength));
    const plaintext = Buffer.concat([
      decipher.update(bytes.subarray(nonceLength, -authTagLength)),
      decipher.final(),
    ]);
    const data = ticket.parse(JSON.parse(plaintext.toString('utf8')));
    if (!plaintext.equals(Buffer.from(JSON.stringify(data)))) throw Error();
    return data;
  } catch {
    // 원문 일부가 들어갈 수 있는 JSON, 스키마 또는 암호화 라이브러리 오류를 노출하지 않는다.
    throw Error('TICKET');
  }
}

export function receive(
  state: State,
  owner: string,
  code: string,
  propose: (action: Action, expiresAt: number) => string,
) {
  const saved = record.safeParse(state.read(file(owner))).data;
  const now = Date.now();
  if (!saved || saved.owner !== owner || saved.expires <= now) throw Error('DEVICE');
  const t = openTicket(saved.secret, code);
  const expiresAt = t.created + life;
  if (t.created > now || now >= expiresAt) throw Error('EXPIRED');
  const marker = 'import-' + t.created + '-' + t.id;
  const dir = dirname(state.path(marker));
  for (const name of readdirSync(dir)) {
    const time = /^import-(\d{1,16})-[a-f0-9-]{36}$/.exec(name)?.[1];
    if (time && Number(time) + life <= now) rmSync(state.path(name), { force: true });
  }
  // 검토 전에 빈 파일만 원자적으로 만든다. 검토가 취소되거나 실패해도 재사용할 수 없다.
  // Windows cannot open directories through Node. Flush the marker itself there.
  const fd =
    process.platform === 'win32'
      ? undefined
      : openSync(dir, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
  try {
    const entry = openSync(state.path(marker), 'wx', 0o600);
    try {
      fsyncSync(fd ?? entry);
    } finally {
      closeSync(entry);
    }
  } catch {
    throw Error('TICKET');
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
  const importedAt = Date.now();
  if (importedAt < t.created || importedAt >= expiresAt || importedAt >= saved.expires)
    throw Error('EXPIRED');
  return propose(t.action, expiresAt);
}
