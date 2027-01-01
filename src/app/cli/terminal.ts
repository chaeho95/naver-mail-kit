import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { Usage } from '../../shared/lib/usage.ts';

export const interactive = () =>
  process.stdin.isTTY && process.stdout.isTTY && process.stderr.isTTY;

export function terminal() {
  if (!interactive()) throw new Usage('비밀값이나 동의 입력은 대화형 터미널에서만 가능합니다.');
}

export async function ask(label: string, hidden = false, preserveWhitespace = false) {
  terminal();
  const output = hidden
    ? new Writable({
        write(_chunk, _encoding, done) {
          done();
        },
      })
    : process.stderr;
  const rl = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 });
  process.stderr.write(label);
  try {
    const value = await rl.question('');
    return preserveWhitespace ? value : value.trim();
  } finally {
    rl.close();
    if (hidden) process.stderr.write('\n');
  }
}
