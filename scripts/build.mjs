import { execFileSync } from 'node:child_process';
import { chmodSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const output = new URL('../dist/', import.meta.url);
rmSync(output, { recursive: true, force: true });
execFileSync(
  process.execPath,
  [
    fileURLToPath(new URL('../node_modules/typescript/bin/tsc', import.meta.url)),
    '-p',
    'tsconfig.json',
  ],
  { stdio: 'inherit', cwd: new URL('../', import.meta.url) },
);
chmodSync(new URL('cli.js', output), 0o755);
