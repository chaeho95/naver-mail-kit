import { sendMail } from '../../src/entities/mailbox/index.ts';
import { approvals, store } from '../../src/features/local-mail/index.ts';
import { startMenu } from '../../src/views/terminal/index.ts';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { test } from 'node:test';
import { createServer } from 'node:tls';
import { ImapFlow } from 'imapflow';
import nodemailer from 'nodemailer';

const host = '127.0.0.1';
const credentials = { login: 'smtp_test', password: 'only-for-loopback' };
const letter = {
  to: 'User+tag@example.org',
  subject: 'Local check',
  text: 'line one\n.leading dot',
};

function certificate() {
  const cwd = mkdtempSync(join(tmpdir(), 'nmail-smtp-'));
  try {
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const key = privateKey.export({ type: 'pkcs8', format: 'pem' });
    writeFileSync(join(cwd, 'test.key'), key, { mode: 0o600 });
    writeFileSync(
      join(cwd, 'test.cnf'),
      '[req]\ndistinguished_name=dn\n[dn]\n[leaf]\nsubjectAltName=DNS:localhost\nextendedKeyUsage=serverAuth\n',
    );
    const cert = execFileSync(
      'openssl',
      [
        'req',
        '-new',
        '-x509',
        '-key',
        'test.key',
        '-subj',
        '/CN=localhost',
        '-days',
        '1',
        '-config',
        'test.cnf',
        '-extensions',
        'leaf',
      ],
      {
        cwd,
        env: { PATH: process.env.PATH, HOME: cwd },
        stdio: 'pipe',
        encoding: 'utf8',
        timeout: 5000,
      },
    );
    return { key, cert };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

async function loopback(t) {
  const pair = certificate();
  const connections = new Set();
  const messages = [];
  let sessions = 0;
  const auth = Buffer.from('\0' + credentials.login + '\0' + credentials.password).toString(
    'base64',
  );
  const dialogue = [
    [/^EHLO /, '250-localhost\r\n250 AUTH PLAIN'],
    ['AUTH PLAIN ' + auth, '235 2.7.0 authenticated'],
    ['MAIL FROM:<smtp_test@naver.com>', '250 ok'],
    ['RCPT TO:<' + letter.to + '>', '250 ok'],
    ['DATA', '354 send message'],
  ];
  const server = createServer({ ...pair, minVersion: 'TLSv1.2' }, (socket) => {
    sessions++;
    connections.add(socket);
    socket.once('close', () => connections.delete(socket));
    socket.setTimeout(3000, () => socket.destroy());
    let index = 0;
    const data = [];
    const reader = createInterface({ input: socket, crlfDelay: Infinity });
    reader.on('line', (line) => {
      if (index < dialogue.length) {
        const [expected, reply] = dialogue[index++];
        if (expected instanceof RegExp ? !expected.test(line) : line !== expected)
          return socket.end('500 unexpected command\r\n');
        socket.write(reply + '\r\n');
        return;
      }
      if (line !== '.') return data.push(line);
      messages.push(data.join('\r\n'));
      reader.close();
      // 두 번째 요청은 서버가 본문을 받은 직후 최종 응답을 보내지 않고 연결을 끊는다.
      if (messages.length === 1) socket.end('250 2.0.0 queued\r\n');
      else socket.destroy();
    });
    socket.write('220 localhost ESMTP\r\n');
  });
  t.after(async () => {
    for (const socket of connections) socket.destroy();
    await new Promise((resolve) => server.close(resolve));
  });
  server.listen(0, host);
  await once(server, 'listening');
  const original = nodemailer.createTransport;
  const transport = t.mock.method(nodemailer, 'createTransport', (options) => {
    assert.equal(options.host, 'smtp.naver.com');
    assert.equal(options.port, 465);
    assert.equal(options.secure, true);
    assert.equal(options.tls.rejectUnauthorized, true);
    return original({
      ...options,
      host,
      port: server.address().port,
      tls: { ...options.tls, ca: pair.cert, servername: 'localhost' },
    });
  });
  function assertCount(expected) {
    assert.equal(transport.mock.callCount(), expected);
    assert.equal(sessions, expected);
    assert.equal(messages.length, expected);
  }
  return { messages, assertCount };
}

test(
  '로컬 TLS SMTP로 접수를 확인하고 DATA 전송 뒤 응답이 끊겨도 재전송하지 않는다',
  { timeout: 12000 },
  async (t) => {
    const { messages, assertCount } = await loopback(t);
    await sendMail(credentials, letter);
    assert.equal(messages.length, 1);
    await assert.rejects(sendMail(credentials, letter), /SMTP 접수 여부를 확인할 수 없습니다/);
    assertCount(2);
    for (const raw of messages) {
      assert.match(raw, /^From: smtp_test@naver\.com$/im);
      assert.match(raw, /^To: User\+tag@example\.org$/im);
      assert.match(raw, /^Subject: Local check$/im);
      assert.match(raw, /^Content-Type: text\/plain\b/im);
      assert.match(raw, /\r\n\r\nline one\r\n\.\.leading dot/);
      assert.ok(!raw.includes(credentials.password));
    }
  },
);

test(
  '개인 메일 메뉴에서 보류·취소하면 전송하지 않고 승인한 요청만 한 번씩 TLS 서버에 전달한다',
  { timeout: 12000 },
  async (t) => {
    const { messages, assertCount } = await loopback(t);
    const home = mkdtempSync(join(tmpdir(), 'nmail-smtp-menu-'));
    t.after(() => rmSync(home, { recursive: true, force: true }));
    const state = store(join(home, '.nmail-ip'));
    const id = randomUUID();
    state.save('account.json', { ...credentials, id });
    const queue = approvals(state, id);
    const imap = t.mock.method(ImapFlow.prototype, 'connect', () => {
      throw new Error('발송 메뉴에서는 IMAP에 연결하지 않습니다.');
    });
    const output = [];
    t.mock.method(console, 'log', (line) => output.push(line));
    const confirm = Symbol('confirm');
    const beforeApproval = [];
    async function mailbox(language, ...steps) {
      const answers = ['3', ...steps, '0', '0'];
      const offset = output.length;
      await startMenu(
        join(home, 'cli.js'),
        async (prompt) => {
          assert.ok(answers.length, '예상하지 못한 질문: ' + prompt);
          const next = answers.shift();
          if (next !== confirm) return next;
          const code = prompt.match(/\b[1-9]\d{3}\b/u);
          assert.ok(code);
          beforeApproval.push(messages.length);
          return code[0];
        },
        language,
        home,
      );
      assert.equal(answers.length, 0);
      return output.slice(offset).join('\n');
    }
    const subject = 'Meeting time';
    const body = 'Please meet at ten tomorrow.';
    const compose = ['2', letter.to, subject, body];
    const preview = await mailbox('ko', ...compose, '');
    assert.ok(preview.includes(letter.to) && preview.includes(subject) && preview.includes(body));
    assert.deepEqual(
      queue.pending().map((item) => item.action),
      [{ type: 'send', to: letter.to, subject, text: body }],
    );
    assertCount(0);
    await mailbox('en', '3', '1', '1', '0');
    assert.deepEqual(queue.pending(), []);
    assertCount(0);

    const accepted = await mailbox('ko', ...compose, confirm);
    assert.match(accepted, /발송을 접수/);
    assertCount(1);
    assert.deepEqual(queue.pending(), []);
    assert.match(messages[0], /^Subject: Meeting time$/m);
    assert.equal(messages[0].split('\r\n\r\n')[1].trimEnd(), body);

    // 두 번째 승인 건은 DATA 수신 직후 연결이 끊긴다. 다시 열어도 이 요청은 남지 않는다.
    const lost = await mailbox(
      'en',
      '2',
      letter.to,
      'Second request',
      'A different message.',
      confirm,
    );
    assert.doesNotMatch(lost, /Naver accepted the message/);
    assert.match(lost, /No automatic retry/);
    assertCount(2);
    assert.deepEqual(beforeApproval, [0, 1]);
    assert.deepEqual(queue.pending(), []);
    assert.match(messages[1], /^Subject: Second request$/m);
    assert.equal(messages[1].split('\r\n\r\n')[1].trimEnd(), 'A different message.');
    await mailbox('ko', '3');
    assertCount(2);
    assert.equal(imap.mock.callCount(), 0);
    assert.ok(!output.join('\n').includes(credentials.password));
  },
);
