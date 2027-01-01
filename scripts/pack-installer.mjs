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
  'docs/CONNECT.ko.md',
  'docs/CONNECT.md',
  'docs/HOSTING.ko.md',
  'docs/HOSTING.md',
  'docs/README.md',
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
    manifest.publishConfig = {
      access: 'public',
      tag: 'preview',
      registry: 'https://registry.npmjs.org/',
    };
    manifest.scripts = { start: 'node dist/cli.js' };
    writeFileSync(join(stage, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');
    cpSync(join(root, 'starter/windows-access.mjs'), join(stage, 'starter/windows-access.mjs'));
    for (const name of guides) cpSync(join(root, name), join(stage, name));
    // npm renders its own README. Keep registry installs pinned and links independent of the checkout.
    if (pkg.name === 'naver-agent-kit') {
      for (const file of ['README.md', 'README.en.md']) {
        const path = join(stage, file);
        const repo = 'https://github.com/chaeho95/naver-agent-kit';
        const readme = readFileSync(path, 'utf8')
          .replace(
            repo + '/releases/download/v' + pkg.version + '/naver-agent-kit.tgz',
            pkg.name + '@' + pkg.version,
          )
          .replaceAll('](./README.', '](' + repo + '/blob/main/README.')
          .replaceAll(
            '](docs/assets/mail.svg)',
            '](https://raw.githubusercontent.com/chaeho95/naver-agent-kit/main/docs/assets/mail.svg)',
          )
          .replaceAll('](LICENSE)', '](' + repo + '/blob/main/LICENSE)')
          .replaceAll('](VERIFICATION.md)', '](' + repo + '/blob/main/VERIFICATION.md)');
        writeFileSync(path, readme);
      }
    }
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
    return join(
      destination,
      pkg.name.replace(/^@/u, '').replace('/', '-') + '-' + pkg.version + '.tgz',
    );
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}
