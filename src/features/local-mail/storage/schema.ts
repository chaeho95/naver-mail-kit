import { isIPv4 } from 'node:net';
import { z } from 'zod';
import { policyFields, claimFields } from '../../../entities/mailbox/index.ts';
import { Usage } from '../../../shared/lib/usage.ts';

const field = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^\p{Cc}\p{Z}]+$/u);
export const account = z.strictObject({ login: field, password: field, id: z.uuid() });
export const tokenData = z.strictObject({
  ip: z.string(),
  owner: z.string(),
  write: z.boolean().default(false),
  hash: z.string().regex(/^[0-9a-f]{64}$/),
  expires: z.number().int(),
});

export const fileProblem = () =>
  new Usage('개인 설정 또는 암호화 키를 확인하세요. 기존 키와 설정을 함께 복원하세요.');
const secret = z.string().regex(/^[0-9a-f]{64}$/);
const owner = z.union([z.literal('demo'), z.uuid()]);
const review = z.strictObject({ owner, secret, expires: z.int() });
const pair = z.strictObject({ cert: z.string().min(1), key: z.string().min(1) });
const demoRows = z
  .array(
    z.strictObject({
      uidValidity: z.string(),
      uid: z.int(),
      seen: z.boolean(),
      folder: z.string(),
      subject: z.string(),
      receivedAt: z.string(),
      text: z.string(),
    }),
  )
  .max(100);
export const database = z.string().min(1);
export function format(name: string) {
  if (name === 'account.json') return account;
  if (/^(demo|naver)-policy[.]json$/u.test(name)) return policyFields;
  if (/^(demo|naver)-claims[.]json$/u.test(name)) return claimFields;
  if (name === 'demo-mail.json') return demoRows;
  if (/^(demo|naver)-token\.json$/.test(name)) return tokenData;
  if (/^(demo|naver)-review\.json$/.test(name)) return review;
  if (/^acme-(production|staging)\.json$/.test(name)) return z.string().min(1);
  if (/^tls-[0-9.]+\.json$/.test(name) && isIPv4(name.slice(4, -5))) return pair;
  if (
    /^approvals-(demo|[a-f0-9-]{36})\.db$/.test(name) &&
    owner.safeParse(name.slice(10, -3)).success
  )
    return database;
}
