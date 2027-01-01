// This local plugin loads only the exact app installed from the matching starter ZIP.
// It never downloads packages, runs a shell or receives Naver credentials from the AI.
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { lstatSync, realpathSync } from 'node:fs';

const digest = '__INSTALLER_SHA256__';
const personal = '__MAIL_MODE__' === 'personal';
const root = join(homedir(), '.nmail-mcp-app');
const installation = join(root, digest);
const entry = join(installation, 'node_modules', '@chaeho95', 'naver-mail-mcp', 'dist', 'cli.js');
try {
  for (const dir of [root, installation]) {
    const stat = lstatSync(dir);
    if (!stat.isDirectory() || stat.uid !== process.getuid() || stat.mode & 0o077) throw Error();
  }
  if (realpathSync(entry) !== entry || !lstatSync(entry).isFile()) throw Error();
} catch {
  console.error(
    '같은 시작 ZIP에서 앱을 먼저 설치하세요. Run the launcher from the matching starter ZIP first.',
  );
  process.exit(1);
}
process.argv = [process.execPath, entry, 'stdio', ...(personal ? ['--naver'] : []), '--write'];
await import(pathToFileURL(entry).href);
