import { parseArgs } from 'node:util';
import type { credentials } from '../../features/local-mail/index.ts';
import { Usage } from '../../shared/lib/usage.ts';

export function parseOptions(command: string, args: string[]) {
  const options = {
    ip: { type: 'string' },
    id: { type: 'string' },
    write: { type: 'boolean' },
    bind: { type: 'string' },
    'http-port': { type: 'string' },
    'https-port': { type: 'string' },
    'agree-tos': { type: 'boolean' },
    naver: { type: 'boolean' },
    oauth: { type: 'boolean' },
  } as const;
  const net = ['ip', 'bind', 'http-port', 'https-port'];
  const allowed = new Map<string, string[]>([
    ['up', [...net, 'naver', 'agree-tos', 'write']],
    ['doctor', net],
    ['probe', ['ip']],
    ['token', ['ip', 'naver', 'write']],
    ['compose', ['naver']],
    ['cloud-key', ['naver', 'write', 'oauth']],
    ['receive', ['naver']],
    ['pending', ['naver']],
    ['review', ['naver', 'id']],
    ['cancel', ['naver', 'id']],
    ['account', []],
    ['start', []],
    ['site', []],
    ['config', ['naver', 'write']],
    ['stdio', ['naver', 'write']],
    ['check', ['naver']],
    ['revoke', ['naver']],
  ]);
  const permitted = allowed.get(command);
  if (!permitted) throw new Usage('지원하지 않는 명령입니다. nmail-mcp help를 확인하세요.');
  const { values, tokens } = parseArgs({ args, options, tokens: true });
  if (
    tokens.some((t) => t.kind !== 'option' || !permitted.includes(t.name)) ||
    tokens.length !== Object.keys(values).length
  )
    throw new Usage('중복되거나 허용되지 않는 옵션입니다.');
  return values;
}

export type Options = ReturnType<typeof parseOptions>;
export type LocalUser = ReturnType<typeof credentials> | null;
export type Text = (ko: string, en: string) => string;
