import { randomId } from '../../src/entities/mailbox/index.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BufferTransport, QueueClient } from '@vercel/queue';
import { sortQueue } from '../../scripts/sort-queue.mjs';

const ticket = randomId() + '.12.' + randomId();
const url = 'https://fixture.invalid/api/sort-worker';
const topic = 'nmail-sort-v1';
const env = { VERCEL_ENV: 'production' };
const callback = (payload = ticket, headers = {}) =>
  new Request(url, {
    method: 'POST',
    headers: {
      'ce-type': 'com.vercel.queue.v2beta',
      'ce-vqsqueuename': topic,
      'ce-vqsconsumergroup': 'sort-worker',
      'ce-vqsmessageid': 'fixture',
      'ce-vqsreceipthandle': 'lease',
      'content-type': 'application/octet-stream',
      ...headers,
    },
    body: payload,
  });

// Use the installed SDK for serialization, delivery, rescheduling and acknowledgement.
// The network boundary is the only stub. No developer credentials or real queue.
function fixture(t) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ url: String(url), ...init });
    return init.method === 'POST'
      ? Response.json({ messageId: 'fixture' })
      : new Response(null, { status: 204 });
  });
  const client = new QueueClient({
    region: 'icn1',
    deploymentId: 'dpl_fixture',
    token: 'fixture',
    transport: new BufferTransport(),
    telemetry: { isEnabled: false },
  });
  return { ...sortQueue(env, client), calls };
}

test('Vercel은 웹 작업자 한 개만 비공개 큐에 연결하고 npm 설치용 패키지와 분리한다', () => {
  const config = JSON.parse(readFileSync('vercel.json', 'utf8'));
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  const worker = config.functions['api/sort-worker.js'];
  assert.deepEqual(worker.experimentalTriggers, [
    { type: 'queue/v2beta', topic, maxConcurrency: 1, retryAfterSeconds: 60 },
  ]);
  assert.equal(worker.maxDuration, 240);
  assert.deepEqual(config.regions, ['icn1']);
  assert.match(config.installCommand, /--prod=false/);
  assert.ok(pkg.devDependencies['@vercel/queue']);
  assert.equal(pkg.dependencies['@vercel/queue'], undefined);
  assert.match(
    readFileSync('api/sort-worker.js', 'utf8'),
    /consumer\(configuration\(process.env\), runTicket\)/,
  );
  assert.match(readFileSync('api/owner.js', 'utf8'), /sendMail, enqueue\)/);
});

test('실행 신호에는 서명한 식별자만 담고 7일 보관하며 처리가 성공한 뒤에만 확인한다', async (t) => {
  const { enqueue, consumer, calls } = fixture(t);
  await enqueue(ticket, 8);
  const [send] = calls;
  assert.equal(send.method, 'POST');
  assert.equal(new URL(send.url).hostname, 'icn1.vercel-queue.com');
  assert.ok(new URL(send.url).pathname.endsWith('/' + topic));
  assert.equal(send.headers.get('vqs-retention-seconds'), '604800');
  assert.equal(send.headers.get('vqs-delay-seconds'), '8');
  assert.equal(send.headers.get('vqs-idempotency-key'), null);
  assert.equal(send.headers.get('vqs-deployment-id'), 'dpl_fixture');
  assert.equal(Buffer.from(send.body).toString(), ticket);
  assert.ok(send.body.byteLength < 128);
  const ctx = {};
  let received;
  const consume = consumer(ctx, async (...args) => {
    received = args;
    assert.equal(calls.length, 1);
  });
  const response = await consume(callback(send.body));
  assert.equal(response.status, 200);
  assert.deepEqual(received, [ctx, ticket, enqueue]);
  assert.deepEqual(
    calls.map((c) => c.method),
    ['POST', 'DELETE'],
  );
  assert.ok(!(await response.text()).includes(ticket));
});

test('일시 장애는 확인 처리하지 않고 60~300초 후 재개하도록 전달한다', async (t) => {
  const { consumer, calls } = fixture(t);
  const consume = consumer({}, async () => {
    throw Error(ticket);
  });
  for (const count of [1, 2, 3, 4, 32]) {
    const response = await consume(callback(ticket, { 'ce-vqsdeliverycount': String(count) }));
    assert.equal(response.status, 200);
    assert.ok(!(await response.text()).includes(ticket));
  }
  assert.ok(calls.every((c) => c.method === 'PATCH'));
  assert.deepEqual(
    calls.map((c) => JSON.parse(c.body).visibilityTimeoutSeconds),
    [60, 120, 240, 300, 300],
  );
});

test('미리보기 배포, 일반 HTTP, 다른 주제와 잘못된 요청은 정리를 시작하지 않는다', async (t) => {
  const consume = fixture(t);
  const run = t.mock.fn();
  for (const options of [{}, { VERCEL_ENV: 'preview' }, { ...env, VERCEL_QUEUE_DEBUG: '1' }]) {
    const disabled = sortQueue(options);
    assert.equal(disabled.enqueue, undefined);
    assert.equal((await disabled.consumer({}, run)(callback())).status, 503);
  }
  assert.equal((await consume.consumer(undefined, run)(callback())).status, 503);
  const handler = consume.consumer({}, run);
  for (const r of [
    new Request(url),
    new Request(url, { method: 'POST', body: ticket }),
    callback(ticket, { 'ce-vqsqueuename': 'other' }),
    callback(ticket, { 'ce-type': 'other' }),
  ])
    assert.equal((await handler(r)).status, 404);
  for (const [payload, delay] of [
    [ticket, 301],
    [ticket, -1],
    [ticket, 3.5],
    [null, 3],
    ['invalid', 3],
    [ticket + '\n', 3],
    [{ ticket }, 3],
  ])
    await assert.rejects(consume.enqueue(payload, delay), /Invalid sort ticket/);
  assert.equal(consume.calls.length, 0);
  // Ignore malformed queue payloads instead of retrying them.
  for (const payload of ['invalid', 'x'.repeat(200), ticket + '\n'])
    assert.equal((await handler(callback(payload))).status, 200);
  assert.equal(run.mock.callCount(), 0);
  assert.deepEqual(
    consume.calls.map((c) => c.method),
    ['DELETE', 'DELETE', 'DELETE'],
  );
});

test('발행 장애가 나면 승인 경로에 실패를 알리고 SDK 오류나 신호를 노출하지 않는다', async () => {
  let attempts = 0;
  const { enqueue } = sortQueue(env, {
    send: async () => {
      attempts++;
      throw Error(ticket);
    },
  });
  await assert.rejects(enqueue(ticket, 0), { message: 'Queue unavailable' });
  assert.equal(attempts, 1);
});
