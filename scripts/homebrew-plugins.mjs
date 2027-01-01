import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeHomebrewPlugins } from './make-plugins.mjs';

// The formula passes opt_bin, which stays stable when the Cellar version changes.
if (process.argv.length !== 3) throw new Error('Expected one Homebrew command path.');
const stage = mkdtempSync(join(process.cwd(), '.nmail-build-'));
try {
  const archives = new Map();
  makeHomebrewPlugins(stage, process.argv[2], (name, bytes) => archives.set(name, bytes));
  // Only create fresh files in a clean build directory.
  mkdirSync('plugins');
  for (const [name, bytes] of archives) writeFileSync(name, bytes, { flag: 'wx', mode: 0o644 });
} finally {
  rmSync(stage, { recursive: true, force: true });
}
