import { sendMail, validateLetter } from '../../src/entities/mailbox/index.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import nodemailer from 'nodemailer';
import { renderEmail } from '../../src/shared/ui/email.ts';

const fake = { login: 'smtp_test', password: 'for-tests-only' };
const from = 'smtp_test@naver.com';
const letter = { to: 'User+Test@example.org', subject: '자료 공유', text: '첫 줄\n두 번째 줄' };
const receipt = {
  accepted: [letter.to],
  rejected: [],
  envelope: { from, to: [letter.to] },
  response: '250 2.0.0 queued',
};

function mockSMTP(t, respond = async () => receipt) {
  const send = t.mock.fn(respond);
  const close = t.mock.fn();
  const create = t.mock.method(nodemailer, 'createTransport', () => ({ sendMail: send, close }));
  return { create: create.mock, send: send.mock, close: close.mock };
}

test('제목과 본문은 유니코드 코드 포인트 기준으로 제한하고 본문의 LF와 CRLF를 허용한다', () => {
  const exact = { ...letter, subject: '📬'.repeat(120), text: '📧'.repeat(4000) };
  assert.doesNotThrow(() => validateLetter(exact));
  assert.doesNotThrow(() => validateLetter({ ...letter, text: '첫 줄\r\n다음 줄' }));
  for (const patch of [
    { subject: exact.subject + '가' },
    { text: exact.text + '나' },
    { subject: '   ' },
    { text: '\r\n' },
    { subject: '=?UTF-8?B?SGVsbG8=?=' },
    { text: '앞\r뒤' },
    { text: '\ud800\n\udc00' },
    { subject: '안내\nBcc: b@example.org' },
    { subject: '안내\r\nCc: c@example.org' },
  ])
    assert.throws(() => validateLetter({ ...letter, ...patch }));
  for (const value of [
    '\u0000',
    '\t',
    '\u007f',
    '\u200b',
    '\u2028',
    '\u2029',
    '\u202e',
    '\u2066',
    '\u3164',
    '\ud800',
  ]) {
    for (const key of ['to', 'subject', 'text']) {
      assert.throws(() => validateLetter({ ...letter, [key]: letter[key] + value }));
    }
  }
});

test('수신자 목록, 이름과 주석, 잘못된 도메인과 로컬 파트를 전송 전에 거부한다', async (t) => {
  const { create } = mockSMTP(t);
  for (const to of [
    null,
    ['user@example.org'],
    'user@example.org,other@example.org',
    'user@example.org;other@example.org',
    'user@example.org\r\nBcc: other@example.org',
    'user@example.org\n',
    ' Person <user@example.org>',
    'user(comment)@example.org',
    'user@localhost',
    'user@a-.example.org',
    'user@-a.example.org',
    'user@@example.org',
    'user..name@example.org',
    '.a@example.org',
    'a.@example.org',
    'a'.repeat(65) + '@example.org',
    'a@' + 'x'.repeat(64) + '.org',
    'a@' + ('x'.repeat(63) + '.').repeat(4) + 'org',
  ]) {
    const input = { ...letter, to };
    assert.throws(() => validateLetter(input));
    await assert.rejects(sendMail(fake, input));
  }
  assert.equal(create.callCount(), 0);
});

test('발신자와 봉투를 덮어쓰는 필드, 파일 및 URL 본문과 부가 콘텐츠를 거부한다', async (t) => {
  const { create } = mockSMTP(t);
  for (const patch of [
    { from: 'other@example.org' },
    { cc: 'other@example.org' },
    { bcc: 'other@example.org' },
    { envelope: { to: ['other@example.org'] } },
    { headers: { 'Reply-To': 'other@example.org' } },
    { text: { path: 'example.txt' } },
    { text: { href: 'https://example.org' } },
    { html: '<h1>Hello</h1>' },
    { attachments: [] },
    { raw: 'hello' },
    { auth: fake },
  ])
    await assert.rejects(sendMail(fake, { ...letter, ...patch }));
  for (const auth of [
    null,
    {},
    { ...fake, login: 'other@example.org' },
    { ...fake, login: 'name\r\nBcc:' },
    { ...fake, login: 'x,y' },
    { ...fake, password: '' },
    { ...fake, password: 'key\u200b' },
  ]) {
    await assert.rejects(sendMail(auth, letter));
  }
  assert.equal(create.callCount(), 0);
});

test('465 TLS와 단일 봉투만 사용하고 SMTP 수신자가 접수되면 연결을 닫는다', async (t) => {
  // 직렬화 결과는 메모리에서만 만든다. SMTP 발송은 모의 구현이 가로챈다.
  const stream = nodemailer.createTransport({ streamTransport: true, buffer: true });
  const { create, send, close } = mockSMTP(t);
  const input = { ...letter, to: 'User+Test@EXAMPLE.ORG', text: '<b>plain text</b>' };
  assert.equal(await sendMail(fake, input), undefined);
  assert.equal(create.callCount(), 1);
  assert.equal(send.callCount(), 1);
  assert.equal(close.callCount(), 1);
  const [options] = create.calls[0].arguments;
  assert.equal(options.host, 'smtp.naver.com');
  assert.equal(options.port, 465);
  assert.equal(options.secure, true);
  assert.equal(options.forceAuth, true);
  assert.deepEqual(options.auth, { user: fake.login, pass: fake.password });
  assert.deepEqual(options.tls, { rejectUnauthorized: true, minVersion: 'TLSv1.2' });
  assert.equal(options.maxRecipients, 1);
  for (const key of ['disableFileAccess', 'disableUrlAccess']) assert.equal(options[key], true);
  for (const key of ['pool', 'logger', 'debug', 'transactionLog'])
    assert.equal(options[key], false);
  const [mail] = send.calls[0].arguments;
  assert.equal(mail.to.address, letter.to);
  assert.equal(mail.from.address, from);
  assert.deepEqual(mail.envelope, receipt.envelope);
  assert.equal(mail.subject, input.subject);
  assert.equal(mail.text, input.text);
  assert.ok(mail.signal instanceof AbortSignal);
  const { message, envelope } = await stream.sendMail(mail);
  assert.deepEqual(envelope, receipt.envelope);
  const raw = message.toString();
  assert.match(raw, /^Content-Type: text\/plain\b/im);
  assert.doesNotMatch(raw, /^(?:Cc|Bcc|Reply-To|Content-Disposition):/im);
  assert.ok(!raw.includes(fake.password));
});

test('서버가 만든 안내 메일만 글자 본문 뒤에 화면을 붙이고 첨부파일은 만들지 않는다', async (t) => {
  const stream = nodemailer.createTransport({ streamTransport: true, buffer: true });
  const { send } = mockSMTP(t);
  const { text, html } = renderEmail({
    label: '보안 알림',
    title: '제목',
    lines: ['본문'],
    english: { title: 'Title', lines: ['Body'] },
  });
  await sendMail(fake, { ...letter, text }, html);
  const [mail] = send.calls[0].arguments;
  assert.deepEqual([mail.text, mail.html], [text, html]);
  const raw = (await stream.sendMail(mail)).message.toString();
  assert.match(raw, /^Content-Type: multipart\/alternative;/im);
  assert.deepEqual(
    [...raw.matchAll(/^Content-Type: (text\/[a-z]+)/gim)].map((match) => match[1]),
    ['text/plain', 'text/html'],
  );
  assert.doesNotMatch(raw, /^(?:Cc|Bcc|Reply-To|Content-Disposition|Content-ID):/im);
});

test('수신자, 발신자 또는 접수 응답이 다르거나 응답이 유실되면 내용 노출과 재전송 없이 종료한다', async (t) => {
  const other = 'other@example.org';
  const outcomes = [
    { accepted: [] },
    { accepted: [other] },
    { accepted: [letter.to, other] },
    { rejected: [other] },
    { envelope: { from: other, to: [letter.to] } },
    { envelope: { from, to: [other] } },
    { response: '550 rejected' },
    { response: '2500' },
    null,
  ];
  const { create, send, close } = mockSMTP(t, async () => {
    const result = outcomes.shift();
    if (!result) throw Error([fake.login, fake.password, letter.to, letter.text].join(' '));
    return { ...receipt, ...result };
  });
  const count = outcomes.length;
  for (let i = 0; i < count; i++) {
    await assert.rejects(sendMail(fake, letter), {
      message: 'SMTP 접수 여부를 확인할 수 없습니다. 자동으로 다시 보내지 않습니다.',
    });
    assert.equal(create.callCount(), i + 1);
    assert.equal(send.callCount(), i + 1);
    assert.equal(close.callCount(), i + 1);
  }
});
