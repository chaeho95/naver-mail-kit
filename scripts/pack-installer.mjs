import { screenshots } from './screenshots.mjs';
import { site } from './site.mjs';
import { makeNpmPlugins } from './make-plugins.mjs';
import { execFileSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');

export const guides = [
  'LICENSE',
  'README.md',
  'README.en.md',
  'README.ko.md',
  'VERIFICATION.md',
  'docs/NAVER.md',
  'docs/NAVER.en.md',
  'docs/START.md',
  'docs/START.ko.md',
  'docs/CLI.ko.md',
  'docs/CLI.md',
  'docs/CONNECT.ko.md',
  'docs/CONNECT.md',
  'docs/WINDOWS.ko.md',
  'docs/WINDOWS.md',
  'docs/RELEASE.md',
  'docs/HOSTING.ko.md',
  'docs/HOSTING.md',
  'docs/NPM.ko.md',
  'docs/NPM.md',
  ...screenshots,
  'docs/README.md',
  'docs/ADVANCED.ko.md',
  'docs/ADVANCED.md',
  'docs/assets/mail.svg',
];

export function packInstaller(destination) {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const stage = mkdtempSync(join(tmpdir(), 'nmail-pack-'));
  try {
    const manifest = {};
    for (const name of [
      'name',
      'version',
      'private',
      'description',
      'repository',
      'homepage',
      'bugs',
      'keywords',
      'license',
      'type',
      'bin',
      'engines',
      'os',
      'dependencies',
    ])
      manifest[name] = pkg[name];
    manifest.scripts = { start: 'node dist/cli.js' };
    writeFileSync(join(stage, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');
    cpSync(join(root, 'starter/windows-access.mjs'), join(stage, 'starter/windows-access.mjs'));
    for (const name of guides) cpSync(join(root, name), join(stage, name));
    writeFileSync(join(stage, 'index.html'), site());
    cpSync(join(root, 'dist'), join(stage, 'dist'), { recursive: true });
    // Build once before packing. Installation needs no postinstall or local ZIP utility.
    const work = join(stage, '.plugin-build');
    mkdirSync(join(stage, 'plugins'));
    makeNpmPlugins(work, (name, bytes) => writeFileSync(join(stage, name), bytes));
    rmSync(work, { recursive: true });
    // Package identical sources with identical modes even when the launcher runs with umask 077.
    for (const entry of readdirSync(stage, { recursive: true, withFileTypes: true })) {
      if (entry.isDirectory()) continue;
      if (!entry.isFile()) throw Error('Unexpected package entry');
      const file = join(entry.parentPath, entry.name);
      chmodSync(file, file === join(stage, 'dist/cli.js') ? 0o755 : 0o644);
    }
    execFileSync(
      'npm',
      ['pack', '--silent', '--ignore-scripts', '--pack-destination', destination],
      { cwd: stage, timeout: 120000 },
    );
    return join(destination, pkg.name.slice(1).replace('/', '-') + '-' + pkg.version + '.tgz');
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}
