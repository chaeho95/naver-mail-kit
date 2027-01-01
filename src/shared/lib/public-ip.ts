import { isIPv4 } from 'node:net';

export function publicIP(ip: unknown): ip is string {
  if (typeof ip !== 'string' || !isIPv4(ip)) return false;
  const [a = 0, b = 0, c = 0] = ip.split('.').map(Number);
  if (
    [0, 10, 127].includes(a) ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31)
  )
    return false;
  if (a === 192 && (b === 168 || (b === 0 && [0, 2].includes(c)) || (b === 88 && c === 99)))
    return false;
  if (a === 198 && ([18, 19].includes(b) || (b === 51 && c === 100))) return false;
  return !(a === 203 && b === 0 && c === 113);
}
