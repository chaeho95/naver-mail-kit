import { site } from './site.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix } from 'node:path';
import { marked } from 'marked';
import { packInstaller } from './pack-installer.mjs';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const cwd = mkdtempSync(join(tmpdir(), 'nmail-install-'));
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const run = (cmd, args, where = cwd) =>
  execFileSync(cmd, args, { cwd: where, encoding: 'utf8', timeout: 120000 });

function checkGuides(file, files) {
  for (const entry of files.filter((name) => name.endsWith('.md'))) {
    const guide = run('tar', ['-xOzf', file, entry]);
    if (['package/README.md', 'package/README.en.md'].includes(entry)) {
      assert.ok(guide.includes('npm install --global ' + pkg.name + '\nnmail-mcp start'));
      assert.ok(
        guide.includes(
          'https://raw.githubusercontent.com/chaeho95/naver-mail-kit/main/docs/assets/mail.svg',
        ),
      );
    }
    marked.walkTokens(marked.lexer(guide), (token) => {
      if (token.type !== 'link' && token.type !== 'image') return;
      const path = token.href.split(/[?#]/u)[0];
      if (!path || /^(https:|mailto:)/iu.test(path)) return;
      const target = posix.join(posix.dirname(entry), decodeURIComponent(path));
      assert.ok(files.includes(target), entry + ' → ' + token.href);
    });
    if (/^package\/docs\/HOSTING(?:\.ko)?\.md$/u.test(entry)) {
      assert.ok(guide.includes('https://vercel.com/new/clone?repository-url='), entry);
      assert.ok(guide.includes('/api/agent-mcp'), entry);
      assert.ok(guide.includes('NMAIL_VAULT_KEY') && guide.includes('NMAIL_SETUP_CODE'), entry);
      assert.doesNotMatch(guide, /^\s*npm (?:install|exec|pack) .*@chaeho95\//mu);
    }
  }
}

function verifyArchive() {
  assert.equal(pkg.private, true);
  assert.equal(new URL(pkg.homepage).protocol, 'https:');
  const file = packInstaller(process.cwd());
  const files = run('tar', ['-tzf', file]).trim().split('\n').sort();
  assert.deepEqual(
    files,
    [
      'LICENSE',
      'README.md',
      'README.en.md',
      'README.ko.md',
      'VERIFICATION.md',
      'index.html',
      'docs/README.md',
      'docs/HOSTING.ko.md',
      'docs/HOSTING.md',
      'docs/CONNECT.ko.md',
      'docs/CONNECT.md',
      'docs/NAVER.md',
      'docs/NAVER.en.md',
      'docs/assets/mail.svg',
      'starter/windows-access.mjs',
      'plugins/NaverMail-Practice.zip',
      'plugins/NaverMail-Personal.zip',
      'package.json',
      ...[
        'app/cli/cloud-key',
        'app/cli/messages',
        'app/cli/network',
        'app/cli/options',
        'app/cli/review',
        'app/cli/run',
        'app/cli/terminal',
        'app/http/agent',
        'app/http/external-oauth',
        'app/http/keys',
        'app/http/owner',
        'app/http/workflow',
        'app/mcp/https',
        'app/mcp/preview',
        'app/mcp/server',
        'app/mcp/tools',
        'app/tls/lifecycle',
        'cli',
        'entities/mailbox/api/imap/batch',
        'entities/mailbox/api/imap/list',
        'entities/mailbox/api/imap/message',
        'entities/mailbox/api/imap/session',
        'entities/mailbox/api/imap/snapshot',
        'entities/mailbox/api/read',
        'entities/mailbox/api/smtp',
        'entities/mailbox/api/vault/commands',
        'entities/mailbox/api/vault/config',
        'entities/mailbox/api/vault/memory',
        'entities/mailbox/api/vault/redis',
        'entities/mailbox/index',
        'entities/mailbox/model/action',
        'entities/mailbox/model/automation',
        'entities/mailbox/model/checkpoint',
        'entities/mailbox/model/grants',
        'entities/mailbox/model/owner',
        'entities/mailbox/model/owner-record',
        'entities/mailbox/model/permission',
        'entities/mailbox/model/policy',
        'entities/mailbox/model/privacy',
        'entities/mailbox/model/progress',
        'entities/mailbox/model/reservations',
        'entities/mailbox/model/security-log',
        'entities/mailbox/model/sort',
        'entities/mailbox/model/sort-summary',
        'entities/mailbox/model/target',
        'entities/mailbox/model/vault',
        'features/connect-agent/index',
        'features/connect-agent/probe',
        'features/connect-agent/workspace',
        'features/local-mail/access',
        'features/local-mail/approvals',
        'features/local-mail/demo',
        'features/local-mail/handoff',
        'features/local-mail/index',
        'features/local-mail/messages',
        'features/local-mail/policy',
        'features/local-mail/propose',
        'features/local-mail/storage/codec',
        'features/local-mail/storage/files',
        'features/local-mail/storage/schema',
        'features/local-mail/storage/store',
        'features/manage-access/index',
        'features/manage-access/notices',
        'features/manage-access/oauth/client',
        'features/manage-access/oauth/consent',
        'features/manage-access/oauth/handler',
        'features/manage-access/oauth/tokens',
        'features/manage-access/owner/email',
        'features/manage-access/owner/handler',
        'features/manage-access/owner/passkey',
        'features/manage-access/owner/session',
        'features/organize-mail/classify',
        'features/organize-mail/index',
        'features/organize-mail/pages',
        'features/organize-mail/plan',
        'features/organize-mail/preview',
        'features/organize-mail/stage',
        'features/organize-mail/worker',
        'features/web-review/execute',
        'features/web-review/index',
        'features/web-review/queue',
        'features/web-review/review',
        'shared/api/acme',
        'shared/config/server-info',
        'shared/lib/public-ip',
        'shared/lib/sequence',
        'shared/lib/usage',
        'shared/ui/email',
        'views/terminal/connect-agent',
        'views/terminal/home',
        'views/terminal/index',
        'views/terminal/link-account',
        'views/terminal/mailbox/compose',
        'views/terminal/mailbox/context',
        'views/terminal/mailbox/inbox',
        'views/terminal/mailbox/menu',
        'views/terminal/mailbox/review',
        'views/terminal/policy',
        'views/terminal/prompts',
      ].map((name) => 'dist/' + name + '.js'),
    ]
      .map((f) => 'package/' + f)
      .sort(),
  );
  const manifest = JSON.parse(run('tar', ['-xOzf', file, 'package/package.json']));
  assert.equal(manifest.private, undefined);
  assert.equal(manifest.name, 'naver-mail-kit');
  assert.equal(manifest.name, pkg.name);
  assert.equal(manifest.version, pkg.version);
  assert.deepEqual(manifest.bin, { 'naver-mail-kit': 'dist/cli.js', 'nmail-mcp': 'dist/cli.js' });
  assert.deepEqual(manifest.publishConfig, {
    access: 'public',
    tag: 'latest',
    registry: 'https://registry.npmjs.org/',
  });
  assert.equal(manifest.license, 'MIT');
  assert.equal(run('tar', ['-xOzf', file, 'package/LICENSE']), readFileSync('LICENSE', 'utf8'));
  assert.ok(manifest.os.includes('win32'));
  assert.equal(manifest.homepage, pkg.homepage);
  assert.deepEqual(manifest.repository, pkg.repository);
  assert.deepEqual(manifest.bugs, pkg.bugs);
  assert.deepEqual(manifest.dependencies, pkg.dependencies);
  assert.equal(manifest.devDependencies, undefined);
  assert.deepEqual(manifest.scripts, { start: 'node dist/cli.js' });
  checkGuides(file, files);
  assert.equal(run('tar', ['-xOzf', file, 'package/index.html']), site());
  console.log(
    '배포 파일 검사 성공',
    files.length,
    '파일',
    createHash('sha256').update(readFileSync(file)).digest('hex'),
  );
  return file;
}

async function verifyInstall(file) {
  copyFileSync(file, join(cwd, 'installer.tgz'));
  run('npm', [
    'install',
    '--ignore-scripts',
    '--no-fund',
    '--no-audit',
    '--omit=dev',
    '--no-save',
    './installer.tgz',
  ]);
  const command = join(cwd, 'node_modules', '.bin', 'nmail-mcp');
  assert.match(
    run(join(cwd, 'node_modules', '.bin', pkg.name), ['check', '--lang', 'en']),
    /Practice mailbox folder check passed/u,
  );
  for (const language of ['ko', 'en']) {
    const help = run('npm', [
      'exec',
      '--offline',
      '--yes',
      '--package=./installer.tgz',
      '--',
      'nmail-mcp',
      'help',
      '--lang',
      language,
    ]);
    assert.ok(help.includes(pkg.version));
    assert.match(help, language === 'ko' ? /처음이라면/ : /New here/);
  }
  run(command, ['site']);
  assert.equal(readFileSync(join(cwd, 'index.html'), 'utf8'), site());
  assert.throws(() => execFileSync(command, ['site'], { cwd, stdio: 'pipe' }));
  assert.equal(readFileSync(join(cwd, 'index.html'), 'utf8'), site());
  const config = JSON.parse(run(command, ['config', '--write'])).mcpServers['naver-mail'];
  // macOS 임시 경로의 별칭을 해소하고 설치한 CLI 파일과 정확히 대조한다.
  const expectedCli = join(realpathSync(cwd), 'node_modules', pkg.name, 'dist', 'cli.js');
  assert.equal(config.args[0], expectedCli);
  const client = new Client({ name: 'installed-check', version: '1' });
  try {
    await client.connect(
      new StdioClientTransport({
        command: config.command,
        args: config.args,
        env: { HOME: cwd },
        cwd,
      }),
    );
    assert.equal(client.getServerVersion().name, 'naver-mail-mcp');
    assert.equal(client.getServerVersion().version, pkg.version);
    assert.deepEqual(
      (await client.listTools()).tools.map((t) => t.name).sort(),
      config.enabledTools,
    );
    const output = await client.callTool({ name: 'recent_messages', arguments: { limit: 1 } });
    assert.equal(JSON.parse(output.content[0].text).mode, 'demo');
    const plan = await client.callTool({
      name: 'select_messages',
      arguments: { organize: true, limit: 10 },
    });
    const preview = JSON.parse(plan.content[0].text);
    assert.equal(preview.mode, 'demo');
    assert.equal(preview.status, 'preview_only');
    assert.equal(preview.counts.work, 2);
    assert.equal(preview.counts.promotion, 1);
    const draft = await client.callTool({
      name: 'prepare_send',
      arguments: { to: 'test@example.org', subject: '설치 확인', text: '합성 데이터' },
    });
    assert.equal(JSON.parse(draft.content[0].text).status, 'pending_owner_approval');
  } finally {
    await client.close();
  }
  const api = (await import('../api/agent-mcp.js')).default;
  assert.equal(
    (await api.fetch(new Request('https://unconfigured.invalid/api/agent-mcp'))).status,
    503,
  );
  console.log('새 폴더 설치 및 MCP 호출 성공');
}

try {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 1 || args[0] !== '--archive-only'))
    throw Error('Expected --archive-only or no arguments');
  const file = verifyArchive();
  if (!args.length) await verifyInstall(file);
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
