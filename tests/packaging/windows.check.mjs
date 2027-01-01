import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, linkSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

// Only the Windows job supplies a freshly extracted ZIP and a clean runner profile.
const starter = process.env.NMAIL_WINDOWS_STARTER;
test(
  'Windows starter • npm install, stdio, approvals and encrypted storage',
  {
    skip: !starter,
    timeout: 480_000,
  },
  async (t) => {
    assert.equal(process.platform, 'win32');
    assert.ok(isAbsolute(starter));
    for (const name of ['.nmail-ip', '.nmail-keys', '.nmail-mcp-app'])
      assert.ok(!existsSync(join(homedir(), name)), 'A clean profile is required');
    const run = (file, args) =>
      execFileSync(file, args, { cwd: starter, encoding: 'utf8', timeout: 150_000 }).trim();
    const digest = createHash('sha256')
      .update(readFileSync(join(starter, 'installer.tgz')))
      .digest('hex');
    assert.ok(readFileSync(join(starter, 'start.cmd'), 'utf8').includes(digest));
    const cmd = join(process.env.SystemRoot, 'System32', 'cmd.exe');
    const check = run(cmd, ['/d', '/c', 'start.cmd', '--check']);
    assert.match(check, /합성 데이터 폴더 조회 성공|Practice mailbox folder check passed/);
    const entry = run(process.execPath, ['install.mjs', digest]);
    const npmConfig = JSON.parse(
      run(cmd, [
        '/d',
        '/c',
        'npm.cmd',
        'exec',
        '--yes',
        '--ignore-scripts',
        '--package=./installer.tgz',
        '--',
        'nmail-mcp',
        'config',
        '--write',
      ]),
    );
    assert.equal(npmConfig.mcpServers['naver-mail'].command, process.execPath);

    assert.ok(isAbsolute(entry));
    const cli = (...args) => JSON.parse(run(process.execPath, [entry, ...args]));
    const config = cli('config', '--write').mcpServers['naver-mail'];
    assert.deepEqual(config.args, [entry, 'stdio', '--write']);
    assert.equal(config.enabledTools.length, 7);

    // Import the installed package only. Home 7 starts a separate stdio process for tools/list.
    const installed = (file) => import(new URL(file, pathToFileURL(entry)));
    const { startMenu, linkAccount } = await installed('views/terminal/index.js');
    const { store, credentials } = await installed('features/local-mail/index.js');
    const { selectMessages } = await installed('features/local-mail/index.js');
    const output = [];
    t.mock.method(console, 'log', (...parts) => output.push(parts.join(' ')));
    const menu = async (...steps) => {
      const ask = async (prompt) => {
        assert.ok(steps.length, 'Unexpected prompt');
        const step = steps.shift();
        if (step !== 'confirm') return step;
        const code = prompt.match(/\b[1-9]\d{3}\b/u);
        assert.ok(code);
        return code[0];
      };
      await startMenu(entry, ask, 'en');
      assert.equal(steps.length, 0);
    };
    await menu('7', '0');
    await menu('6', '1', '2', '0', '0');
    assert.ok(output.some((line) => line.includes('"mcpServers"') && !line.includes('wsl.exe')));

    assert.match(output.join('\n'), /Local check passed.*7 tools.*practice inbox/);
    const rows = async (folder) => (await selectMessages(null, store(), folder, 10)).messages;
    const [first] = await rows('INBOX');
    await menu('1', '1', '1', '2', '1', '', '0', '0');
    assert.equal((await rows('INBOX'))[0].subject, first.subject);
    assert.deepEqual(
      cli('pending').map((r) => r.type),
      ['move'],
    );
    await menu('1', '3', '1', '1', 'confirm', '3', '1', '2', '0', '0');
    assert.equal((await rows('업무'))[0].subject, first.subject);

    await menu('1', '2', '1', '', '0', '0');
    const pending = cli('pending');
    assert.deepEqual(
      pending.map((r) => r.type),
      ['send'],
    );
    assert.deepEqual(await rows('Sent'), []);
    const bytes = readFileSync(store().path('approvals-demo.db'));
    for (const value of ['SQLite format 3', pending[0].id, 'friend@example.org'])
      assert.ok(!bytes.includes(value));
    await menu('1', '3', '1', '1', 'confirm', '0', '0');
    assert.equal((await rows('Sent')).length, 1);
    assert.deepEqual(cli('pending'), []);

    const password = randomUUID();
    const inputs = ['1', 'demo.user', password];
    const mock = t.mock.fn(async () => ({ folders: [] }));
    await linkAccount(store(), async () => inputs.shift(), 'en', mock);
    assert.equal(mock.mock.callCount(), 1);
    assert.ok(credentials(store()).password === password);
    assert.ok(!output.join('\n').includes(password));
    assert.ok(!readFileSync(store().path('account.json')).includes(password));
    await menu('4', '1', '0');
    assert.equal(store().read('account.json'), undefined);
    // Leave an encrypted synthetic request so the next step can inspect its inherited ACL.
    await menu('1', '2', '1', '', '0', '0');
    assert.ok(existsSync(store().path('approvals-demo.db')));
  },
);

test('Windows ACL • reject linked paths and unexpected readers', { skip: !starter }, async (t) => {
  const { checkPrivatePath, ensurePrivateDirectory } = await import(
    pathToFileURL(join(starter, 'windows-access.mjs'))
  );
  const root = join(homedir(), '.nmail-check-' + randomUUID());
  ensurePrivateDirectory(root);
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const empty = join(root, 'empty');
  writeFileSync(empty, '', { flag: 'wx' });
  checkPrivatePath(empty);
  linkSync(empty, join(root, 'copy'));
  assert.throws(() => checkPrivatePath(empty));
  rmSync(join(root, 'copy'));

  // Only this disposable, empty file gets a test grant. Never modify the user profile ACL.
  execFileSync(join(process.env.SystemRoot, 'System32', 'icacls.exe'), [
    empty,
    '/grant',
    '*S-1-5-11:R',
  ]);
  assert.throws(() => checkPrivatePath(empty));

  const target = join(root, 'target');
  ensurePrivateDirectory(target);
  const alias = join(root, 'alias');
  symlinkSync(target, alias, 'junction');
  assert.throws(() => ensurePrivateDirectory(join(alias, 'child')));
  assert.ok(!existsSync(join(target, 'child')));
});
