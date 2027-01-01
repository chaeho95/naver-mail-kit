import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const read = (file) => readFileSync(join(root, file));

export function makePlugins(stage, digest, put) {
  const pkg = JSON.parse(read('package.json'));
  const stamp = new Date('2027-01-01T00:00:00Z');
  for (const variant of ['Practice', 'Personal']) {
    const mode = variant.toLowerCase();
    const dir = join(stage, mode);
    const skill = 'skills/organize-naver-mail/SKILL.md';
    mkdirSync(join(dir, 'skills', 'organize-naver-mail'), { recursive: true });
    const schema = 'https://agent-plugins.org/schemas/1.0.0/';
    const manifest = {
      $schema: schema + 'plugin.schema.json',
      name: 'naver-mail-' + mode,
      version: pkg.version,
      description:
        mode === 'personal'
          ? '네이버 메일을 정리하고 허용한 작업을 실행합니다. Live mail with optional pre-approved actions.'
          : '가상 메일로 받은메일함 정리를 연습합니다. Practice only. No real mail.',
    };
    const mcp = {
      $schema: schema + 'mcp.schema.json',
      mcpServers: {
        ['naver-mail-' + mode]: {
          type: 'stdio',
          command: 'node',
          args: ['${PLUGIN_ROOT}/start.mjs'],
        },
      },
    };
    const launcher = read('starter/plugin.mjs')
      .toString()
      .replace('__INSTALLER_SHA256__', digest)
      .replace('__MAIL_MODE__', mode);
    const parts = new Map([
      ['plugin.json', JSON.stringify(manifest, null, 2) + '\n'],
      ['mcp.json', JSON.stringify(mcp, null, 2) + '\n'],
      ['start.mjs', launcher],
      [skill, read('starter/organize-naver-mail/SKILL.md').toString()],
    ]);
    for (const [name, contents] of parts) {
      const path = join(dir, name);
      writeFileSync(path, contents);
      chmodSync(path, 0o644);
      utimesSync(path, stamp, stamp);
    }
    const files = Array.from(parts.keys()).sort();
    const options = { cwd: dir, env: { PATH: process.env.PATH, TZ: 'UTC', LC_ALL: 'C' } };
    try {
      execFileSync('zip', ['-q', '-X', '-0', 'plugin.zip', ...files], options);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      // Minimal Ubuntu/WSL installations may include Python 3 but no zip executable.
      execFileSync(
        'python3',
        [
          '-I',
          '-S',
          '-c',
          'import sys, zipfile\nwith zipfile.ZipFile("plugin.zip", "x") as archive:\n    for name in sys.argv[1:]: archive.write(name)',
          ...files,
        ],
        options,
      );
    }
    put('plugins/NaverMail-' + variant + '.zip', readFileSync(join(dir, 'plugin.zip')));
  }
}
