import { createHmac } from 'node:crypto';
import { type Context, equal } from '../../model/vault.ts';
import { redisVault, rest } from './redis.ts';

export function builtIn(env: NodeJS.ProcessEnv) {
  return (
    env.NMAIL_AUTH === 'builtin' ||
    env.NMAIL_VAULT_KEY !== undefined ||
    env.NMAIL_SETUP_CODE !== undefined
  );
}
export function configuration(env: NodeJS.ProcessEnv): Context | undefined {
  const host = env.NMAIL_HOST ?? env.VERCEL_PROJECT_PRODUCTION_URL;
  const master = env.NMAIL_VAULT_KEY,
    setup = env.NMAIL_SETUP_CODE ?? '';
  const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN;
  if (
    env.VERCEL_ENV !== 'production' ||
    (env.KV_REST_API_URL === undefined) !== (env.KV_REST_API_TOKEN === undefined) ||
    (env.UPSTASH_REDIS_REST_URL === undefined) !== (env.UPSTASH_REDIS_REST_TOKEN === undefined) ||
    (env.UPSTASH_REDIS_REST_URL !== undefined &&
      (env.UPSTASH_REDIS_REST_URL !== url || env.UPSTASH_REDIS_REST_TOKEN !== token)) ||
    env.NODE_TLS_REJECT_UNAUTHORIZED === '0' ||
    (env.NMAIL_AUTH !== undefined && env.NMAIL_AUTH !== 'builtin') ||
    [
      'NMAIL_KEY_SHA256',
      'NMAIL_REVIEW_SECRET',
      'NMAIL_OAUTH_ISSUER',
      'NMAIL_OAUTH_SUBJECT',
      'NMAIL_OAUTH_CLIENT_ID',
      'NMAIL_LOGIN',
      'NMAIL_APP_PASSWORD',
      'NMAIL_MODE',
      'NMAIL_EXPIRES',
    ].some((k) => env[k] !== undefined) ||
    !host ||
    !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.vercel\.app$/.test(host) ||
    !url ||
    !/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.upstash\.io\/?$/.test(url) ||
    !token ||
    !/^[!-~]{16,4096}$/.test(token) ||
    !master ||
    !/^[a-f0-9]{64}$/.test(master) ||
    new Set(master).size < 8 ||
    (setup && (!/^[a-f0-9]{64}$/.test(setup) || new Set(setup).size < 8 || equal(master, setup)))
  )
    return;
  const origin = 'https://' + host;
  const derive = (purpose: string) =>
    createHmac('sha256', Buffer.from(master, 'hex'))
      .update(JSON.stringify(['nmail-v1', origin, purpose]))
      .digest();
  const signing = derive('sign');
  return {
    origin,
    setup,
    sign: (input) => createHmac('sha256', signing).update(input).digest('base64url'),
    vault: redisVault(origin, derive('store'), rest(url, token)),
  };
}
