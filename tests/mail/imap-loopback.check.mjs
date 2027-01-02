import {
  changeMail,
  inspectMail,
  messageText,
  selectMail,
} from '../../src/entities/mailbox/index.ts';
import { approvals, credentials, store } from '../../src/features/local-mail/index.ts';
import { startMenu } from '../../src/views/terminal/index.ts';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { test } from 'node:test';
import tls from 'node:tls';
import { ImapFlow } from 'imapflow';

const host = '127.0.0.1';
const servername = 'localhost';
const capabilities = 'IMAP4rev1 UIDPLUS MOVE';

function certificate() {
  const dir = mkdtempSync(join(tmpdir(), 'mail-loopback-'));
  try {
    const key = join(dir, 'key.pem');
    const cert = join(dir, 'cert.pem');
    execFileSync(
      'openssl',
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-nodes',
        '-days',
        '1',
        '-subj',
        '/CN=localhost',
        '-keyout',
        key,
        '-out',
        cert,
      ],
      { stdio: 'ignore' },
    );
    return { key: readFileSync(key), cert: readFileSync(cert) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const subject = '회의 일정 안내';
const text = '회의실에서 만나요.\r\nSee you tomorrow.';
const receivedAt = '2026-12-30T00:00:00.000Z';
const encoded = Buffer.from(text).toString('base64');
const mime = 'Content-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n';
const envelope =
  '("Wed, 30 Dec 2026 09:00:00 +0900" "=?UTF-8?B?' +
  Buffer.from(subject).toString('base64') +
  '?=" (("Sender" NIL "sender" "example.org")) NIL NIL NIL NIL NIL NIL "<local@example.org>")';
const literal = (value) => '{' + Buffer.byteLength(value) + '}\r\n' + value;

async function loopback(t) {
  const pair = certificate();
  const sockets = new Set();
  const changes = [];
  const opens = [];
  const statuses = [];
  const peeks = [];
  const unexpected = [];
  let seen = false;
  let folder = 'INBOX';
  const server = tls.createServer(pair, (socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.on('error', () => socket.destroy());
    socket.setNoDelay(true);
    socket.write('* OK [CAPABILITY ' + capabilities + '] loopback\r\n');
    const lines = createInterface({ input: socket, crlfDelay: Infinity });
    let authenticated = false;
    let selected;
    let writable = false;
    lines.on('line', (line) => {
      const [tag, command] = line.split(' ');
      const request = line.slice(tag.length + 1);
      const send = (data) => socket.write(data + '\r\n');
      const uid = folder === 'INBOX' ? 21 : 39;
      const flags = 'FLAGS (' + (seen ? '\\Seen' : '') + ')';
      const fetch = (fields) => send('* 1 FETCH (UID ' + uid + ' ' + fields + ')');
      const metadata =
        flags + ' ENVELOPE ' + envelope + ' INTERNALDATE "30-Dec-2026 09:00:00 +0900"';
      const active = selected === folder;
      if (command === 'CAPABILITY') send('* CAPABILITY ' + capabilities);
      else if (command === 'LOGIN') {
        if (!/^LOGIN "?fake"? "?loopback-only"?$/.test(request))
          return send(tag + ' NO authentication failed');
        authenticated = true;
        return send(tag + ' OK [CAPABILITY ' + capabilities + '] logged in');
      } else if (command === 'LOGOUT') send('* BYE closing');
      else if (!authenticated) return send(tag + ' NO login required');
      else if (request === 'LIST "" ""') send('* LIST (\\Noselect) "/" ""');
      else if (command === 'LIST' || command === 'LSUB') {
        for (const name of ['INBOX', 'Archive']) {
          if (request.includes('*') || request.includes(name))
            send('* ' + command + ' () "/" "' + name + '"');
        }
      } else if (command === 'STATUS') {
        const name = request.split(' ')[1].replaceAll('"', '');
        statuses.push(name);
        send(
          '* STATUS "' +
            name +
            '" (MESSAGES ' +
            Number(name === folder) +
            ' UNSEEN ' +
            Number(name === folder && !seen) +
            ')',
        );
      } else if (command === 'SELECT' || command === 'EXAMINE') {
        selected = request.split(' ')[1].replaceAll('"', '');
        writable = command === 'SELECT';
        opens.push(command + ' ' + selected);
        send('* FLAGS (\\Seen)');
        send('* ' + Number(selected === folder) + ' EXISTS');
        send('* OK [UIDVALIDITY ' + (selected === 'INBOX' ? 72 : 100) + '] stable');
        return send(tag + (writable ? ' OK [READ-WRITE]' : ' OK [READ-ONLY]') + ' selected');
      } else if (
        active &&
        (request === 'FETCH 1:1 (UID FLAGS ENVELOPE INTERNALDATE)' ||
          request === 'UID FETCH ' + uid + ' (UID FLAGS ENVELOPE INTERNALDATE)')
      ) {
        fetch(metadata);
      } else if (
        active &&
        [
          'UID FETCH ' + uid + ' (UID BODYSTRUCTURE)',
          'UID FETCH ' + uid + ' (UID ENVELOPE BODYSTRUCTURE)',
          'UID FETCH ' + uid + ' (UID BODYSTRUCTURE ENVELOPE)',
        ].includes(request)
      ) {
        fetch(
          'ENVELOPE ' +
            envelope +
            ' BODYSTRUCTURE ("TEXT" "PLAIN" ("CHARSET" "UTF-8") NIL NIL "BASE64" ' +
            encoded.length +
            ' 1)',
        );
      } else if (
        active &&
        request ===
          'UID FETCH ' + uid + ' (UID RFC822.SIZE BODY.PEEK[HEADER] BODY.PEEK[TEXT]<0.4096>)'
      ) {
        peeks.push(uid);
        fetch(
          'RFC822.SIZE ' +
            (mime.length + encoded.length) +
            ' BODY[HEADER] ' +
            literal(mime) +
            ' BODY[TEXT]<0> ' +
            literal(encoded),
        );
      } else if (active && request === 'UID FETCH ' + uid + ' (UID FLAGS)') fetch(flags);
      else if (active && writable && /^UID STORE 21 [+-]FLAGS \(\\Seen\)$/.test(request)) {
        changes.push(request);
        seen = request.includes('+FLAGS');
        fetch('FLAGS (' + (seen ? '\\Seen' : '') + ')');
      } else if (active && writable && /^UID MOVE 21 (Archive|"Archive")$/.test(request)) {
        changes.push('UID MOVE 21 Archive');
        folder = 'Archive';
        send('* OK [COPYUID 100 21 39] copied');
        send('* 1 EXPUNGE');
      } else {
        unexpected.push(request);
        return send(tag + ' BAD unsupported');
      }
      send(tag + ' OK complete');
    });
  });
  t.after(async () => {
    for (const socket of sockets) socket.destroy();
    await new Promise((resolve) => server.close(resolve));
  });
  server.listen(0, host);
  await once(server, 'listening');
  const { port } = server.address();
  // 실제 TLS 접속 직전에도 루프백 전용 주소 및 포트를 재검증한다.
  const connectTLS = tls.connect;
  const guard = t.mock.method(tls, 'connect', function (options, callback) {
    assert.equal(options.host, host);
    assert.equal(options.port, port);
    assert.equal(options.servername, servername);
    assert.equal(options.rejectUnauthorized, true);
    assert.equal(options.ca, pair.cert);
    assert.equal(options.socket, undefined);
    assert.equal(options.path, undefined);
    return connectTLS(options, callback);
  });
  const connect = ImapFlow.prototype.connect;
  t.mock.method(ImapFlow.prototype, 'connect', function () {
    assert.equal(this.host, 'imap.naver.com');
    assert.equal(this.port, 993);
    assert.equal(this.secureConnection, true);
    assert.equal(this.options.proxy, undefined);
    assert.equal(this.options.transport, undefined);
    // ImapFlow는 옵션뿐 아니라 생성 시 별도 필드에도 주소를 보관한다.
    Object.assign(this, { host, port, servername });
    Object.assign(this.options, { host, port, servername });
    this.options.tls = { ...this.options.tls, host, port, servername, ca: pair.cert };
    return connect.call(this);
  });

  t.after(() => assert.deepEqual(unexpected, []));
  return { changes, opens, statuses, peeks, guard, seen: () => seen };
}

test(
  '로컬 TLS에서 계정을 연결하고 실제 ImapFlow로 열람, 읽음 변경과 이동 후 새 UID를 검증한다',
  { timeout: 15000 },
  async (t) => {
    const wire = await loopback(t);
    const home = mkdtempSync(join(tmpdir(), 'nmail-imap-user-'));
    t.after(() => rmSync(home, { recursive: true, force: true }));
    const state = store(join(home, '.nmail-ip'));
    const output = [];
    t.mock.method(console, 'log', (message) => output.push(message));
    const run = async (language, ...answers) => {
      const offset = output.length;
      await startMenu(
        join(home, 'cli.js'),
        async (prompt, hidden) => {
          assert.ok(answers.length);
          const next = answers.shift();
          if (next === 'loopback-only' || next === 'wrong-password') assert.equal(hidden, true);
          if (next === 'confirm') {
            const code = prompt.match(/\b[1-9]\d{3}\b/u);
            assert.ok(code);
            return code[0];
          }
          return next;
        },
        language,
        home,
      );
      assert.equal(answers.length, 0);
      return output.slice(offset).join('\n');
    };
    const rejected = await run('en', '2', '1', 'fake', 'wrong-password', '0');
    assert.match(rejected, /Connection failed/);
    assert.doesNotMatch(rejected, /wrong-password/);
    assert.equal(state.read('account.json'), undefined);
    assert.deepEqual(wire.statuses, []);
    const linked = await run('ko', '2', '1', 'fake@naver.com', 'loopback-only', '0');
    assert.match(linked, /연결했습니다/);
    assert.doesNotMatch(linked, /loopback-only/);
    assert.deepEqual(wire.statuses.sort(), ['Archive', 'INBOX']);
    const account = credentials(state);
    assert.equal(account.login, 'fake');
    const ref = { folder: 'INBOX', uidValidity: '72', uid: 21 };
    const expected = { subject, receivedAt, seen: false };
    assert.deepEqual(await selectMail(account, 'INBOX', 10), [{ ...ref, ...expected }]);
    assert.deepEqual(await inspectMail(account, ref), { ...expected, from: 'sender@example.org' });
    assert.deepEqual(wire.peeks, []);
    assert.deepEqual(await messageText(account, ref), { subject, text });
    assert.equal(wire.seen(), false);
    assert.deepEqual(wire.opens, ['EXAMINE INBOX', 'EXAMINE INBOX', 'EXAMINE INBOX']);
    const log = await run('en', '3', '1', '1', '0', '0', '0');
    assert.match(log, /Inbox • Recent mail/);
    assert.match(log, /회의 일정 안내/);
    assert.match(log, /회의실에서 만나요/);
    assert.match(log, /See you tomorrow/);
    assert.match(log, /Mark read/);
    assert.equal(wire.seen(), false);
    assert.deepEqual(wire.changes, []);
    assert.deepEqual(await changeMail(account, ref, { type: 'read', seen: true }), {
      priorSeen: false,
    });
    assert.equal(wire.seen(), true);
    assert.deepEqual(await messageText(account, ref), { subject, text });
    assert.equal(wire.seen(), true);
    assert.deepEqual(await changeMail(account, ref, { type: 'read', seen: false }), {
      priorSeen: true,
    });
    assert.equal(wire.seen(), false);
    // 실제 메뉴에서 대상 미리보기와 확인을 거쳐야만 UID MOVE를 실행한다.
    const moved = await run('ko', '3', '1', '1', '2', '1', 'confirm', '0', '0');
    assert.match(moved, /마지막 확인/);
    assert.match(moved, /sender@example.org/);
    assert.match(moved, /변경했습니다/);
    const undoRef = { folder: 'Archive', uidValidity: '100', uid: 39 };
    assert.deepEqual(
      approvals(state, account.id)
        .pending()
        .map((row) => row.action),
      [{ type: 'move', ref: undoRef, destination: 'INBOX' }],
    );
    assert.deepEqual(await selectMail(account, 'INBOX', 10), []);
    assert.deepEqual(await selectMail(account, 'Archive', 10), [{ ...undoRef, ...expected }]);
    assert.deepEqual(await messageText(account, undoRef), { subject, text });
    assert.deepEqual(wire.peeks, [21, 21, 21, 21, 39]);
    assert.deepEqual(
      wire.opens.filter((op) => op.startsWith('SELECT')),
      Array(3).fill('SELECT INBOX'),
    );
    // 두 번의 계정 인증과 이동 전 폴더 목록 조회는 메일함을 열지 않는다.
    assert.equal(wire.guard.mock.callCount(), 3 + wire.opens.length);
    assert.deepEqual(wire.changes, [
      'UID STORE 21 +FLAGS (\\Seen)',
      'UID STORE 21 -FLAGS (\\Seen)',
      'UID MOVE 21 Archive',
    ]);
  },
);
