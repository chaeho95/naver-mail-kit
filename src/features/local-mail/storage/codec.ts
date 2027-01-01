import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';
import { Usage } from '../../../shared/lib/usage.ts';
import { format, fileProblem, database } from './schema.ts';

export const header = Buffer.from('nmail-local-v1\0');
const nonceSize = 12;
const authTagLength = 16;
const overhead = header.length + nonceSize + authTagLength;
export const limit = (name: string) => (name.endsWith('.db') ? 8 * 1024 * 1024 : 65536 + overhead);

export function encode(name: string, data: unknown) {
  const schema = format(name);
  if (!schema) throw new Usage('설정 이름 오류');
  const checked = schema.safeParse(data);
  if (!checked.success) throw fileProblem();
  if (schema === database) {
    const value = checked.data;
    if (typeof value !== 'string' || value.length > 4 * Math.ceil(limit(name) / 3))
      throw fileProblem();
    const bytes = Buffer.from(value, 'base64');
    if (bytes.toString('base64') !== value) throw fileProblem();
    return bytes;
  }
  return Buffer.from(JSON.stringify(checked.data));
}

export function seal(name: string, key: Buffer, clear: Buffer) {
  if (clear.length + overhead > limit(name)) throw fileProblem();
  const nonce = randomBytes(nonceSize);
  const cipher = createCipheriv('aes-256-gcm', key, nonce, { authTagLength });
  cipher.setAAD(Buffer.concat([header, Buffer.from(name)]));
  const body = cipher.update(clear);
  return Buffer.concat([header, nonce, body, cipher.final(), cipher.getAuthTag()]);
}

export function parse(bytes: Buffer): unknown {
  try {
    return JSON.parse(bytes.toString('utf8'));
  } catch {
    throw fileProblem();
  }
}

export function decrypt(name: string, key: Buffer, bytes: Buffer) {
  if (bytes.length <= overhead || !bytes.subarray(0, header.length).equals(header))
    throw fileProblem();
  const start = header.length + nonceSize;
  const nonce = bytes.subarray(header.length, start);
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, nonce, { authTagLength });
    decipher.setAAD(Buffer.concat([header, Buffer.from(name)]));
    decipher.setAuthTag(bytes.subarray(-authTagLength));
    const data = Buffer.concat([
      decipher.update(bytes.subarray(start, -authTagLength)),
      decipher.final(),
    ]);
    try {
      return name.endsWith('.db') ? data.toString('base64') : parse(data);
    } finally {
      data.fill(0);
    }
  } catch {
    throw fileProblem();
  }
}
