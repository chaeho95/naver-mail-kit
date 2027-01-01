import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { delimiter, dirname, join, resolve } from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const root = resolve(import.meta.dirname, '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const folder = 'NaverMail-Start';
const starter = resolve(
  root,
  process.env.GITHUB_ACTIONS === 'true' ? '.' : '..',
  folder + '-' + pkg.version + '.zip',
);
const prefix = folder + '/plugins/';
const variants = ['Practice', 'Personal'];
const skill = 'skills/organize-naver-mail/SKILL.md';
const license = readFileSync(join(root, 'LICENSE'));
const shared = ['LICENSE', 'mcp.json', 'plugin.json', skill];
const schema = 'https://agent-plugins.org/schemas/1.0.0/';
const home = mkdtempSync(join(root, '.plugin-test-'));
const env = { HOME: home, PATH: dirname(process.execPath), NMAIL_LANG: 'ko' };

function unzip(...args) {
  return execFileSync('unzip', args, {
    cwd: home,
    env: { HOME: home, PATH: process.env.PATH, LC_ALL: 'C' },
    timeout: 15000,
    maxBuffer: 16 * 1024 * 1024,
  });
}
const entries = (file) => unzip('-Z1', file).toString().trimEnd().split('\n').sort();

function extract(variant, { digest, installer }) {
  const mode = variant.toLowerCase();
  const name = 'naver-mail-' + mode;
  const dir = join(home, (installer ? 'npm ' : '') + '플러그인 ' + variant);
  const file = dir + '.zip';
  const archive = 'NaverMail-' + variant + '.zip';
  const parts = installer ? shared : [...shared, 'start.mjs'];
  const bytes = installer
    ? execFileSync('tar', ['-xzOf', '-', 'package/plugins/' + archive], { input: installer })
    : unzip('-p', starter, prefix + archive);
  writeFileSync(file, bytes);
  assert.deepEqual(entries(file), parts);
  // Only materialize the known files. Ignore paths and attributes supplied by the archive.
  for (const part of parts) {
    const target = join(dir, part);
    mkdirSync(dirname(target), { recursive: true });
    const bytes = unzip('-p', file, part);
    if (part === 'LICENSE') assert.deepEqual(bytes, license);
    assert.ok(
      !/@naver\.com|NMAIL_|Bearer\s+\S+|PRIVATE KEY|\/(?:home|Users)\/|__MAIL_MODE__|__INSTALLER_SHA256__/i.test(
        bytes.toString(),
      ),
      'Unexpected private data or template marker in ' + part,
    );
    writeFileSync(target, bytes);
  }
  const read = (path) => readFileSync(join(dir, path), 'utf8');
  const manifest = JSON.parse(read('plugin.json'));
  assert.deepEqual(Object.keys(manifest).sort(), ['$schema', 'description', 'name', 'version']);
  assert.equal(manifest.$schema, schema + 'plugin.schema.json');
  assert.equal(manifest.name, name);
  assert.equal(manifest.version, pkg.version);
  assert.match(manifest.description, mode === 'personal' ? /Live mail/ : /Practice only/);
  const mcp = JSON.parse(read('mcp.json'));
  const entry = mcp.mcpServers[name];
  assert.deepEqual(mcp, {
    $schema: schema + 'mcp.schema.json',
    mcpServers: {
      [name]: installer
        ? {
            type: 'stdio',
            command: 'nmail-mcp',
            args: ['stdio', ...(mode === 'personal' ? ['--naver'] : []), '--write'],
          }
        : { type: 'stdio', command: 'node', args: ['${PLUGIN_ROOT}/start.mjs'] },
    },
  });
  if (!installer) {
    const launcher = readFileSync(join(root, 'starter/plugin.mjs'), 'utf8')
      .replace('__INSTALLER_SHA256__', digest)
      .replace('__MAIL_MODE__', mode);
    assert.ok(read('start.mjs') === launcher, 'Unexpected launcher for ' + mode);
  }
  assert.ok(
    read(skill) === readFileSync(join(root, 'starter/organize-naver-mail/SKILL.md'), 'utf8'),
  );
  return {
    command: entry.command,
    args: entry.args.map((arg) => arg.replace('${PLUGIN_ROOT}', () => dir)),
    cwd: home,
    env: installer ? { ...env, PATH: join(home, 'bin') + delimiter + env.PATH } : env,
    stderr: 'pipe',
  };
}

async function checkPlugin(params, refusal) {
  const client = new Client({ name: 'plugin-check', version: '1' });
  const transport = new StdioClientTransport(params);
  let stderr = '';
  transport.stderr.setEncoding('utf8').on('data', (chunk) => {
    stderr += chunk;
  });
  try {
    if (refusal) {
      await assert.rejects(client.connect(transport));
      assert.match(stderr, refusal);
      return;
    }
    await client.connect(transport);
    assert.equal(client.getServerVersion().name, pkg.name);
    assert.equal(client.getServerVersion().version, pkg.version);
    assert.deepEqual((await client.listTools()).tools.map((t) => t.name).sort(), [
      'get_message',
      'list_folders',
      'make_calendar_file',
      'make_map_link',
      'prepare_move',
      'prepare_read',
      'prepare_send',
      'recent_messages',
      'select_messages',
    ]);
    async function call(name, args = {}) {
      const result = await client.callTool({ name, arguments: args });
      assert.ok(!result.isError);
      const data = JSON.parse(result.content[0].text);
      assert.equal(data.mode, 'demo');
      return data;
    }
    const before = await call('list_folders');
    const plan = await call('select_messages', { organize: true, limit: 100 });
    assert.equal(plan.status, 'preview_only');
    assert.deepEqual(plan.counts, { work: 2, delivery: 1, promotion: 1, review: 2 });
    const { ref } = plan.messages.find((row) => row.category === 'work');
    const move = await call('prepare_move', { ref, destination: '업무' });
    assert.equal(move.status, 'pending_owner_approval');
    assert.match(move.id, /^[a-f0-9-]{36}$/);
    assert.deepEqual(await call('list_folders'), before);
    return move.id;
  } finally {
    await client.close();
  }
}

try {
  const names = entries(starter);
  assert.deepEqual(unzip('-p', starter, folder + '/LICENSE'), license);
  assert.ok(!names.some((name) => /\.html$/iu.test(name)), 'Unexpected web page in the starter');
  assert.deepEqual(
    names.filter((f) => f.startsWith(prefix)),
    variants.map((v) => prefix + 'NaverMail-' + v + '.zip').sort(),
  );
  const installer = unzip('-p', starter, folder + '/installer.tgz');
  const digest = createHash('sha256').update(installer).digest('hex');
  const [practice, personal] = variants.map((v) => extract(v, { digest }));
  await checkPlugin(practice, /matching starter ZIP/);
  // verify-package.mjs already installed the package. Reuse the build and existing dependencies offline.
  const app = join(home, '.nmail-mcp-app', digest, 'node_modules', pkg.name);
  mkdirSync(app, { recursive: true, mode: 0o700 });
  writeFileSync(join(app, 'package.json'), JSON.stringify({ type: pkg.type }));
  cpSync(join(root, 'dist'), join(app, 'dist'), { recursive: true });
  cpSync(join(root, 'starter/windows-access.mjs'), join(app, 'starter/windows-access.mjs'));
  await checkPlugin(personal, /먼저 account/);
  const id = await checkPlugin(practice);
  const pending = execFileSync(process.execPath, [join(app, 'dist/cli.js'), 'pending'], {
    cwd: home,
    env,
    encoding: 'utf8',
    timeout: 10000,
  });
  assert.deepEqual(JSON.parse(pending), [{ mode: '합성 연습', id, type: 'move' }]);
  // Resolve the packaged plugin through a controlled PATH, as in a global npm install.
  mkdirSync(join(home, 'bin'));
  symlinkSync(join(app, 'dist/cli.js'), join(home, 'bin/nmail-mcp'));
  const [npmPractice, npmPersonal] = variants.map((v) => extract(v, { installer }));
  await checkPlugin(npmPersonal, /먼저 account/);
  await checkPlugin(npmPractice);
  console.log(
    'npm 및 기존 설치용 플러그인 검증 성공 · 연습 도구 9개, 제목 분류, 이동 승인 대기, 미등록 실계정 차단',
  );
} finally {
  rmSync(home, { recursive: true, force: true });
}
