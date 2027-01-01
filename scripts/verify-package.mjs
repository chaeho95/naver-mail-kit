import { screenshots } from './screenshots.mjs';
import { site } from './site.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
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

function checkGuides(files) {
  const root = join(cwd, 'node_modules', pkg.name);
  for (const entry of files.filter((name) => name.endsWith('.md'))) {
    const guide = readFileSync(join(root, entry.slice('package/'.length)), 'utf8');
    marked.walkTokens(marked.lexer(guide), (token) => {
      if (token.type !== 'link' && token.type !== 'image') return;
      const path = token.href.split(/[?#]/u)[0];
      if (!path || /^(https:|mailto:)/iu.test(path)) return;
      const target = posix.join(posix.dirname(entry), decodeURIComponent(path));
      assert.ok(files.includes(target), entry + ' → ' + token.href);
    });
    if (entry === 'package/docs/NPM.ko.md' || entry === 'package/docs/NPM.md') {
      const lang = entry.endsWith('.ko.md') ? 'ko' : 'en';
      assert.ok(
        guide.includes('](START' + (lang === 'ko' ? '.ko' : '') + '.md)') &&
          guide.includes(pkg.version),
        entry,
      );
      assert.ok(guide.includes('nmail-mcp start --lang ' + lang), entry);
      for (const tool of ['npm', 'npm.cmd']) {
        assert.ok(
          guide.includes(
            tool +
              ' install --global --ignore-scripts https://github.com/chaeho95/naver-mail-mcp/releases/download/v' +
              pkg.version +
              '/naver-mail-mcp.tgz',
          ),
          entry,
        );
      }
      assert.doesNotMatch(guide, /^\s*npm (?:install|exec|pack) .*@chaeho95\//mu);
    }
  }
}

try {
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
      'docs/NPM.ko.md',
      'docs/NPM.md',
      ...screenshots,
      'docs/START.ko.md',
      'docs/CLI.ko.md',
      'docs/CLI.md',
      'docs/CONNECT.ko.md',
      'docs/CONNECT.md',
      'docs/WINDOWS.ko.md',
      'docs/WINDOWS.md',
      'docs/START.md',
      'docs/ADVANCED.md',
      'docs/ADVANCED.ko.md',
      'docs/NAVER.md',
      'docs/NAVER.en.md',
      'docs/RELEASE.md',
      'docs/assets/mail.svg',
      'starter/windows-access.mjs',
      'plugins/NaverMail-Practice.zip',
      'plugins/NaverMail-Personal.zip',
      'package.json',
      ...[
        'acme',
        'actions',
        'approval',
        'cli',
        'cli-text',
        'connect',
        'menu',
        'local-check',
        'oauth',
        'policy-fields',
        'policy',
        'policy-menu',
        'handoff',
        'imap-actions',
        'mail',
        'mcp',
        'smtp',
        'state',
        'tls',
        'vercel',
      ].map((name) => 'dist/' + name + '.js'),
    ]
      .map((f) => 'package/' + f)
      .sort(),
  );
  const manifest = JSON.parse(run('tar', ['-xOzf', file, 'package/package.json']));
  assert.equal(manifest.private, true);
  assert.equal(manifest.license, 'MIT');
  assert.equal(run('tar', ['-xOzf', file, 'package/LICENSE']), readFileSync('LICENSE', 'utf8'));
  assert.ok(manifest.os.includes('win32'));
  assert.equal(manifest.homepage, pkg.homepage);
  assert.deepEqual(manifest.repository, pkg.repository);
  assert.deepEqual(manifest.bugs, pkg.bugs);
  assert.deepEqual(manifest.dependencies, pkg.dependencies);
  assert.equal(manifest.devDependencies, undefined);
  assert.deepEqual(manifest.scripts, { start: 'node dist/cli.js' });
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
  checkGuides(files);
  const command = join(cwd, 'node_modules', '.bin', 'nmail-mcp');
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
  assert.ok(config.args[0].startsWith(cwd + '/'));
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
    assert.equal(client.getServerVersion().name, pkg.name);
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
  console.log(
    '새 폴더 설치 및 MCP 호출 성공',
    files.length,
    '파일',
    createHash('sha256').update(readFileSync(file)).digest('hex'),
  );
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
