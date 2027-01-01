import { execFileSync } from 'node:child_process';
import { guides } from './pack-installer.mjs';
import { makePlugins } from './make-plugins.mjs';
import { createHash } from 'node:crypto';
import {
  chmodSync,
  utimesSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const read = (file) => readFileSync(join(root, file));
const pkg = JSON.parse(read('package.json'));
const archive = pkg.name.replace(/^@/u, '').replace('/', '-') + '-' + pkg.version + '.tgz';
const installer = read(archive); // Never fall back to an older build.
const digest = createHash('sha256').update(installer).digest('hex');
const folder = 'NaverMail-Start';
const output = resolve(
  root,
  process.env.GITHUB_ACTIONS === 'true' ? '.' : '..',
  folder + '-' + pkg.version + '.zip',
);
const stage = mkdtempSync(resolve(root, '..', '.nmail-zip-'));
try {
  const bundle = join(stage, folder);
  mkdirSync(join(bundle, 'docs'), { recursive: true });
  // ZIP timestamps use local time. Keep the contents independent of build time, timezone and umask.
  const stamp = new Date('2027-01-01T00:00:00Z');
  const files = [];
  const put = (name, bytes, mode = 0o644) => {
    const path = join(bundle, name);
    writeFileSync(path, bytes, { mode });
    chmodSync(path, mode);
    utimesSync(path, stamp, stamp);
    files.push(join(folder, name));
  };
  put('installer.tgz', installer);
  mkdirSync(join(bundle, 'docs', 'assets'));
  for (const name of guides) put(name, read(name));
  put('install.mjs', read('starter/install.mjs'));
  put('windows-access.mjs', read('starter/windows-access.mjs'));
  put('start.command', read('starter/start.command'), 0o755);
  for (const script of ['start.sh', 'start.cmd']) {
    const template = read('starter/' + script).toString();
    const marker = '__INSTALLER_SHA256__';
    if (template.split(marker).length !== 2)
      throw new Error('Expected one SHA-256 marker in ' + script);
    const bytes = template.replace(marker, digest);
    if (script === 'start.cmd') put(script, bytes.replace(/\r?\n/g, '\r\n'));
    else put(script, bytes, 0o755);
  }
  // Both plugin archives are built for this installer. Neither contains user paths or keys.
  mkdirSync(join(bundle, 'plugins'));
  makePlugins(stage, digest, put);
  // Build in an empty directory. Updating an old zip could retain removed files.
  execFileSync('zip', ['-q', '-X', '-0', 'start.zip', ...files.sort()], {
    cwd: stage,
    env: { PATH: process.env.PATH, TZ: 'UTC', LC_ALL: 'C' },
  });
  renameSync(join(stage, 'start.zip'), output);
  console.log(output, createHash('sha256').update(readFileSync(output)).digest('hex'));
} finally {
  rmSync(stage, { recursive: true, force: true });
}
