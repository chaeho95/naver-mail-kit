import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { receive, registerDevice, ticketFor } from '../src/handoff.ts';
import { store } from '../src/state.ts';

const ttl = 15 * 60_000;
const letter = {
  type: 'send',
  to: 'practice@example.org',
  subject: '합성 데이터 전달 시험',
  text: '이 자료는 테스트용입니다.\n개인 정보가 없습니다.',
};
const ref = { folder: '받은메일함', uidValidity: '1', uid: 23 };

function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), 'handoff-private-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const state = store(dir);
  const secret = randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + 3 * ttl).toISOString();
  registerDevice(state, 'demo', secret, expires);
  const markers = () => readdirSync(dir).filter((name) => name.startsWith('import-'));
  return { state, secret, markers };
}

test('발급마다 다른 암호문을 만들고 검토 후에는 빈 재사용 방지 파일만 남긴다', (t) => {
  const { state, secret, markers } = setup(t);
  const code = ticketFor(secret, letter);
  assert.match(code, /^v2\.[A-Za-z0-9_-]+$/);
  const bytes = Buffer.from(code.slice(3), 'base64url');
  const second = Buffer.from(ticketFor(secret, letter).slice(3), 'base64url');
  assert.notDeepEqual(bytes.subarray(0, 12), second.subarray(0, 12));
  for (const value of [letter.to, letter.subject, letter.text, secret]) {
    assert.ok(!bytes.includes(value));
    assert.ok(!code.includes(value));
  }
  assert.deepEqual(markers(), []);
  const review = t.mock.fn(() => 'reviewed');
  assert.equal(receive(state, 'demo', code, review), 'reviewed');
  assert.deepEqual(review.mock.calls[0].arguments[0], letter);
  assert.throws(() => receive(state, 'demo', code, review), { message: 'TICKET' });
  assert.equal(review.mock.callCount(), 1);
  const files = markers();
  assert.equal(files.length, 1);
  assert.match(files[0], /^import-\d+-[a-f0-9-]{36}$/);
  const marker = statSync(state.path(files[0]));
  assert.equal(marker.size, 0);
  assert.equal(marker.mode & 0o777, 0o600);
});

test('변조된 nonce, 암호문, 태그와 비표준 인코딩을 검토 전에 거부한다', (t) => {
  const { state, secret, markers } = setup(t);
  const review = t.mock.fn();
  const code = ticketFor(secret, letter);
  const bytes = Buffer.from(code.slice(3), 'base64url');
  const reject = (value) =>
    assert.throws(() => receive(state, 'demo', value, review), { message: 'TICKET' });
  for (const i of [0, 12, bytes.length - 1]) {
    const changed = Buffer.from(bytes);
    changed[i] ^= 1;
    reject('v2.' + changed.toString('base64url'));
  }
  for (const invalid of [
    code + '=',
    code + '\n',
    code.slice(0, 6) + ' ' + code.slice(6),
    code.slice(0, -1),
    code.replace('v2.', 'v1.'),
    Buffer.from(JSON.stringify(letter)).toString('base64url') + '.' + 'a'.repeat(43),
    'v2.' + 'a'.repeat(40_000),
    'v2.',
    '',
  ])
    reject(invalid);

  // 표준 base64url의 마지막 문자에서 사용하지 않는 비트도 0이어야 한다.
  const padded =
    bytes.length % 3 ? code : ticketFor(secret, { ...letter, text: letter.text + 'x' });
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const variant = padded.slice(0, -1) + alphabet[alphabet.indexOf(padded.at(-1)) + 1];
  assert.deepEqual(
    Buffer.from(variant.slice(3), 'base64url'),
    Buffer.from(padded.slice(3), 'base64url'),
  );
  reject(variant);
  assert.equal(review.mock.callCount(), 0);
  assert.deepEqual(markers(), []);
  receive(state, 'demo', code, review);
  assert.equal(review.mock.callCount(), 1);
});

test('최초 발급 시각부터 15분만 유효하며 검토 취소 후에도 재사용할 수 없다', (t) => {
  const { state, secret, markers } = setup(t);
  const created = Date.now();
  let now = created;
  t.mock.method(Date, 'now', () => now);
  const action = { type: 'move', ref, destination: '업무' };
  const code = ticketFor(secret, action);
  const unused = ticketFor(secret, action);
  const review = t.mock.fn(() => {
    throw Error('CANCEL');
  });
  now = created - 1;
  assert.throws(() => receive(state, 'demo', code, review), { message: 'EXPIRED' });
  now = created + ttl - 1;
  assert.throws(() => receive(state, 'demo', code, review), { message: 'CANCEL' });
  assert.deepEqual(review.mock.calls[0].arguments, [action, created + ttl]);
  assert.throws(() => receive(state, 'demo', code, review), { message: 'TICKET' });
  now++;
  assert.throws(() => receive(state, 'demo', unused, review), { message: 'EXPIRED' });
  assert.equal(review.mock.callCount(), 1);
  const oldMarker = markers()[0];
  const read = { type: 'read', ref, seen: false };
  assert.deepEqual(
    receive(state, 'demo', ticketFor(secret, read), (value) => value),
    read,
  );
  assert.equal(markers().length, 1);
  assert.ok(!markers().includes(oldMarker));
});

test('다른 기기·계정, 만료된 기기, 잘못된 작업 및 잘린 키를 거부한다', (t) => {
  const { state, secret, markers } = setup(t);
  const review = t.mock.fn();
  const owner = randomUUID();
  const future = new Date(Date.now() + ttl).toISOString();
  const code = ticketFor(secret, letter);
  registerDevice(state, owner, secret, future);
  assert.throws(() => receive(state, randomUUID(), code, review), { message: 'DEVICE' });
  registerDevice(state, owner, randomBytes(32).toString('hex'), future);
  assert.throws(() => receive(state, owner, code, review), { message: 'TICKET' });
  registerDevice(state, owner, secret, new Date(Date.now()).toISOString());
  assert.throws(() => receive(state, owner, code, review), { message: 'DEVICE' });
  assert.throws(() => ticketFor(secret.slice(2), letter), { message: 'DEVICE' });
  assert.throws(() => ticketFor(secret, { ...letter, confirm: true }), { message: 'TICKET' });
  assert.throws(() => ticketFor(secret, { type: 'delete', ref }), { message: 'TICKET' });
  assert.equal(review.mock.callCount(), 0);
  assert.deepEqual(markers(), []);
});
