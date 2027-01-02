import { webHandler } from '../../src/app/http/owner.ts';
import { digest, memoryVault, randomId, sortSummary } from '../../src/entities/mailbox/index.ts';
import { manage } from '../../src/features/manage-access/index.ts';
import {
  manageSort,
  prepareSort,
  parseTicket,
  runTicket,
  classify,
} from '../../src/features/organize-mail/index.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
const routes = {
  work: '업무',
  delivery: '배송',
  promotion: '광고',
  shopping: '쇼핑',
  finance: '재무',
  newsletter: '소식지',
};
const titles = ['업무 회의', '택배', '[광고] 행사', '쇼핑', '정산서', '뉴스레터'];
const folders = Object.values(routes);
async function setup(count = 150, sourceCount = 1) {
  const vault = memoryVault(),
    id = randomId(),
    session = randomId(),
    secret = randomId();
  const ctx = { vault, origin: 'https://fixture.vercel.app', sign: (s) => digest(secret + s) };
  await vault.change((s) => {
    s.owner = {
      active: { account: { login: 'fixture', password: randomId() } },
      session: { end: Date.now() + 900000, token: digest(session) },
    };
    s.grants.active = [
      {
        id,
        client: 'Claude',
        clientHash: randomId(),
        access: randomId(),
        expires: Date.now() + 86400000,
        scopes: ['mail:read', 'mail:prepare'],
      },
    ];
  });
  const queue = [],
    moved = new Set(),
    notices = [];
  const enqueue = async (value, delay) => {
    assert.ok(parseTicket(ctx, value));
    assert.ok(delay > 0 && delay <= 300);
    assert.ok(!value.includes('INBOX'));
    queue.push({ value, delay });
  };
  const plan = (input = { destinations: routes }) =>
    prepareSort(ctx, id, input, async () =>
      Array.from({ length: sourceCount }, (_, i) => ({
        folder: i ? 'Folder' + i : 'INBOX',
        total: count / sourceCount,
        uidValidity: '8',
        before: count / sourceCount + 1,
      })),
    );
  const messageId = (folder, uid) => (folder === 'INBOX' ? uid : folder + ':' + uid);
  const act = (action, run, send = enqueue) =>
    manageSort(ctx, action, { id: run.id }, session, send);
  const mail = {
    async pageMail(_, folder, n, cursor) {
      assert.ok(folder === 'INBOX' || (sourceCount > 1 && /^Folder[0-9]+$/u.test(folder)));
      assert.equal(cursor.uidValidity, '8');
      const messages = Array.from({ length: n }, (_, i) => cursor.before - 1 - i).map((uid) => ({
        uid,
        uidValidity: '8',
        subject: titles[uid % 6],
        sender: 'secret@example.org',
      }));
      return {
        messages,
        next: cursor.before - n > 1 ? { before: cursor.before - n, uidValidity: '8' } : null,
      };
    },
    async changeBatch(_, batch, reserve) {
      await reserve();
      assert.equal(batch.change.type, 'move');
      for (const uid of batch.uids) {
        assert.equal(batch.change.destination, folders[uid % 6]);
        assert.ok(!moved.has(messageId(batch.folder, uid)));
        moved.add(messageId(batch.folder, uid));
      }
    },
    async inspectRemaining(_, batch) {
      return batch.uids.filter((uid) => !moved.has(messageId(batch.folder, uid)));
    },
    async sendMail(_, letter, html) {
      notices.push({ ...letter, html });
    },
  };
  const consume = (overrides = {}, publish = enqueue) =>
    runTicket(ctx, queue.shift().value, publish, { ...mail, ...overrides });
  const current = async () => (await vault.read()).sort;
  return {
    vault,
    ctx,
    id,
    session,
    queue,
    enqueue,
    plan,
    act,
    mail,
    consume,
    current,
    notices,
    moved,
  };
}
test('가이드에 사용한 모의 명령 수와 폴더별 묶음 횟수가 일치한다', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2027, 0, 2, 12) });
  for (const [total, sources, deliveries, commands] of [
    [5000, 1, 50, 6142],
    [5000, 100, 100, 12248],
    [20000, 1, 200, 24461],
  ]) {
    const f = await setup(total, sources);
    const initial = (await f.vault.usage()).commands;
    await f.act('sortApprove', await f.plan());
    for (let i = 0; i < deliveries; i++) {
      assert.equal(f.queue.length, 1);
      t.mock.timers.tick(f.queue[0].delay * 1000);
      await f.consume();
    }
    assert.equal(f.queue.length, 0);
    // Exclude the usage query itself from the workload.
    assert.equal((await f.vault.usage()).commands - initial - 2, commands);
    const result = await f.current();
    assert.equal(result.state, 'completed');
    assert.equal(result.moved, total);
    assert.equal(f.moved.size, total);
    assert.equal(result.unconfirmed, 0);
    // Keep the next scenario aligned with the start of a minute.
    t.mock.timers.tick(60000 - (Date.now() % 60000));
  }
});

test('일괄 정리는 10만 통을 한 번 승인하고 대화와 로그인 종료 후에도 중복 없이 처리한다', async () => {
  const f = await setup(100000);
  const plan = await f.plan();
  assert.equal(plan.total, 100000);
  assert.equal(plan.status, 'sort_pending_owner_approval');
  assert.equal((await f.plan()).status, 'sort_in_progress');
  assert.equal(f.queue.length, 0);
  await f.act('sortApprove', plan);
  await f.vault.change((s) => {
    delete s.owner.session;
    s.grants.active[0].accessEnd = Date.now() - 1;
  });
  const initial = (await f.vault.usage()).commands;
  let deliveries = 0;
  while (f.queue.length && deliveries++ < 1001) await f.consume();
  const r = await f.current();
  assert.equal(r.state, 'completed');
  assert.equal(r.scanned, 100000);
  assert.equal(r.moved, 100000);
  assert.equal(f.moved.size, 100000);
  assert.equal(r.review + r.unconfirmed, 0);
  assert.equal(deliveries, 1000);
  assert.equal(f.notices.length, 1);
  assert.equal(f.notices[0].to, 'fixture@naver.com');
  const { text, html } = f.notices[0];
  assert.doesNotMatch(text + html, /secret@example|업무 회의/);
  assert.match(text, /이동 완료: 100,000\n직접 확인: 0\n결과 미확인: 0\n/);
  assert.match(html, />100,000</);
  assert.ok((await f.vault.usage()).commands - initial < 125000);
  assert.equal(r.rules.length + r.groups.length + r.sources.length, 0);
});
test('승인 전 연결과 유효 기간을 검증하고 AI의 임의 정책 변경과 초과 요청은 거부한다', async () => {
  const f = await setup();
  for (const each of [
    { autoApprove: true },
    { recipients: ['user@example.org'] },
    { destinations: { work: '*' } },
    { destinations: {} },
    { destinations: { delete: 'Trash' } },
    { rules: [{ domain: '*.example.org', category: 'work' }] },
  ])
    await assert.rejects(f.plan({ destinations: routes, ...each }));
  const large = await setup(100001);
  assert.equal((await large.plan()).status, 'sort_too_large');
  assert.equal(await large.current(), undefined);
  const plan = await f.plan();
  await assert.rejects(manageSort(f.ctx, 'sortApprove', plan, randomId(), f.enqueue), {
    code: 'unauthorized',
  });
  await f.vault.change((s) => {
    s.owner.session.end = Date.now() + 590000;
  });
  await assert.rejects(f.act('sortApprove', plan), { code: 'recent_login' });
  await f.vault.change((s) => {
    s.sort.expires = Date.now() - 1;
  });
  await assert.rejects(f.act('sortApprove', plan), { code: 'expired' });
  assert.equal((await f.current()).state, 'expired');
  assert.equal(f.queue.length, 0);
  const other = await setup();
  await other.vault.change((s) => {
    s.grants.active[0].scopes = ['mail:read'];
  });
  await assert.rejects(other.plan(), { code: 'unauthorized' });
});
test('서명 위변조와 승인 경쟁, 동시 인출, 중복 전달은 메일을 두 번 옮기지 않는다', async () => {
  const f = await setup(60);
  const plan = await f.plan();
  const early = async (value, delay) => {
    await assert.rejects(runTicket(f.ctx, value, f.enqueue, f.mail), /sort_retry/);
    assert.equal(f.moved.size, 0);
    await f.enqueue(value, delay);
  };
  await f.act('sortApprove', plan, early);
  await assert.rejects(f.act('sortApprove', plan), { code: 'conflict' });
  const { value } = f.queue.shift();
  for (const invalid of [value + 'b', value.replace('.1.', '.2.'), 'bad'])
    await runTicket(f.ctx, invalid, f.enqueue, f.mail);
  await runTicket({ ...f.ctx, origin: 'https://other.invalid' }, value, f.enqueue, f.mail);
  assert.equal(f.moved.size, 0);
  const run = () => runTicket(f.ctx, value, f.enqueue, f.mail);
  const results = await Promise.allSettled([run(), run()]);
  assert.ok(results.some((t) => t.status === 'fulfilled'));
  await run();
  assert.equal(f.moved.size, 60);
  assert.equal(f.notices.length, 1);
});
test('예약 전 오류와 큐 응답 유실은 안전하게 재개하고 이미 처리한 페이지를 반복하지 않는다', async () => {
  const f = await setup();
  const plan = await f.plan();
  const unavailable = async () => {
    throw Error('offline');
  };
  await assert.rejects(f.act('sortApprove', plan, unavailable));
  assert.equal((await f.current()).state, 'pending');
  await f.act('sortApprove', plan);
  await f.consume({ pageMail: unavailable });
  assert.equal(f.queue[0].delay, 60);
  const { value } = f.queue[0];
  await assert.rejects(f.consume({}, unavailable), /sort_retry/);
  assert.equal(f.moved.size, 100);
  await runTicket(f.ctx, value, f.enqueue, f.mail);
  assert.equal(f.queue.length, 1);
  await f.consume();
  assert.equal((await f.current()).moved, 150);
});
test('이동 후 응답 유실은 원본을 대조하고 결과 미확인 대상을 반복 실행하지 않는다', async () => {
  const f = await setup(120);
  await f.act('sortApprove', await f.plan());
  await f.consume({
    changeBatch: async (_, batch, reserve) => {
      await reserve();
      f.moved.add(batch.uids[0]);
      throw Error('timeout');
    },
  });
  const saved = await f.current();
  assert.ok(saved.writing);
  assert.doesNotMatch(JSON.stringify(saved), /업무 회의|secret@example/);
  const n = saved.groups[0].uids.length;
  while (f.queue.length) await f.consume();
  const r = await f.current();
  assert.equal(r.state, 'completed');
  assert.equal(r.unconfirmed, 1);
  assert.equal(r.review, n - 1);
  assert.equal(r.moved, 120 - n);
  assert.equal(f.moved.size, 121 - n);
});
test('이동 직전 권한 철회와 기한 만료는 다음 쓰기와 알림을 막는다', async () => {
  for (const mode of ['stop', 'revoke', 'expire']) {
    const f = await setup();
    const p = await f.plan();
    await f.act('sortApprove', p);
    await f.consume({
      changeBatch: async (_, b, reserve) => {
        if (mode === 'stop') await f.act('sortCancel', p);
        if (mode === 'expire')
          await f.vault.change((s) => {
            s.sort.expires = Date.now() - 1;
          });
        if (mode === 'revoke') await manage(f.ctx, 'disconnect', { id: f.id }, f.session);
        await f.mail.changeBatch(_, b, reserve);
      },
    });
    assert.equal(f.moved.size, 0);
    assert.equal((await f.current()).state, mode === 'expire' ? 'expired' : 'cancelled');
    assert.equal(f.queue.length + f.notices.length, 0);
  }
});
test('일시적 조회 실패는 지연을 늘려 재개하고 다섯 번 실패하면 본인의 결정을 기다린다', async () => {
  const f = await setup(1);
  const p = await f.plan();
  await f.act('sortApprove', p);
  for (const seconds of [4, 60, 120, 240, 300]) {
    assert.equal(f.queue[0].delay, seconds);
    await f.consume({
      pageMail: async () => {
        throw Error('offline');
      },
    });
  }
  assert.equal((await f.current()).state, 'paused');
  assert.equal(f.queue.length, 0);
  const deadline = (await f.current()).expires;
  await f.act('sortResume', p);
  assert.equal((await f.current()).expires, deadline);
  const last = f.queue[0].value;
  await f.consume({
    sendMail: async () => {
      throw Error('smtp unknown');
    },
  });
  assert.equal((await f.current()).alert, 'failed');
  await runTicket(f.ctx, last, f.enqueue, f.mail);
  assert.equal(f.notices.length, 0);
});
test('명령 수, 용량 추정치와 작업 수 예산을 넘으면 조회도 시작하지 않고 멈춘다', async () => {
  for (const trigger of ['commands', 'bytes', 'ticks']) {
    const f = await setup();
    const p = await f.plan();
    await f.act('sortApprove', p);
    const month = (await f.vault.usage()).month;
    if (trigger === 'commands') f.vault.usage = async () => ({ month, commands: 300000 });
    else
      await f.vault.change((s) => {
        s.sortBudget = {
          month,
          bytes: 0,
          ticks: 0,
          notices: 0,
          [trigger]: trigger === 'ticks' ? 2000 : 4000000000,
        };
      });
    let reads = 0;
    await f.consume({
      pageMail: async () => {
        reads++;
      },
    });
    assert.equal(reads, 0);
    assert.equal(f.moved.size, 0);
    assert.equal((await f.current()).reason, 'budget');
  }
});
test('월이 바뀌면 이전 명령 집계로 예약하지 않고 완료 알림은 실제 발송을 예약한 달에 집계한다', async (t) => {
  const boundary = Date.parse('2027-02-01T00:00:00Z');
  t.mock.timers.enable({ apis: ['Date'], now: boundary - 1 });
  const f = await setup(1);
  await f.act('sortApprove', await f.plan());
  const first = f.queue[0].value;
  const usage = f.vault.usage;
  f.vault.usage = async () => {
    const previous = await usage();
    t.mock.timers.tick(1);
    return previous;
  };
  await assert.rejects(f.consume(), /sort_retry/);
  assert.equal(f.moved.size, 0);
  assert.equal((await f.vault.read()).sortBudget, undefined);
  f.vault.usage = usage;
  await runTicket(f.ctx, first, f.enqueue, f.mail);
  assert.equal(f.moved.size, 1);
  assert.equal((await f.vault.read()).sortBudget.month, '2027-02');

  t.mock.timers.setTime(Date.parse('2027-03-01T00:00:00Z') - 1);
  const g = await setup(1);
  await g.act('sortApprove', await g.plan());
  await g.consume({
    changeBatch: async (...args) => {
      await g.mail.changeBatch(...args);
      t.mock.timers.tick(1);
    },
  });
  assert.equal(g.notices.length, 1);
  assert.deepEqual((await g.vault.read()).sortBudget, {
    month: '2027-03',
    bytes: 0,
    ticks: 0,
    notices: 1,
  });
});
test('강제 종료로 남은 임대는 만료 후에만 이어받고 재개 불가 상태는 소유자에게 표시한다', async () => {
  const f = await setup(10);
  const p = await f.plan();
  await f.act('sortApprove', p);
  const first = f.queue[0].value;
  await f.vault.change((s) => {
    s.sort.lease = { id: randomId(), until: Date.now() + 270000 };
  });
  await assert.rejects(runTicket(f.ctx, first, f.enqueue, f.mail), /sort_retry/);
  await f.vault.change((s) => {
    s.sort.lease.until = Date.now() - 1;
    s.sort.updated = Date.now() - 901000;
  });
  assert.equal(sortSummary(await f.vault.read()).sort.reason, 'queue');
  await f.consume();
  assert.equal(f.moved.size, 10);
});
test('보낸 사람 규칙도 민감하거나 여러 분류가 겹친 제목에 우선할 수 없다', async () => {
  const rules = [{ domain: 'example.org', category: 'shopping' }];
  assert.equal(classify('안내', 'post@example.org', rules), 'shopping');
  assert.equal(classify('안내', 'post@other.example.org', rules), 'review');
  assert.equal(classify('회의', 'post@example.org', rules), 'review');
  assert.equal(classify('[광고] 뉴스레터', undefined, []), 'review');
  const f = await setup(3);
  await f.act('sortApprove', await f.plan({ destinations: routes, rules }));
  await f.consume({
    pageMail: async () => ({
      messages: ['인증번호 123456', '회의 ' + '가'.repeat(121) + ' 택배', '회의 배송'].map(
        (subject, i) => ({ uid: 3 - i, uidValidity: '8', subject, sender: 'post@example.org' }),
      ),
      next: null,
    }),
  });
  assert.equal(f.moved.size, 0);
  assert.equal((await f.current()).review, 3);
});
test('웹 소유자만 첫 실행을 허용할 수 있고 요청에서 전달한 경로는 계획을 덮어쓰지 않는다', async () => {
  const f = await setup(6);
  const plan = await f.plan();
  const handle = webHandler({}, f.ctx, undefined, undefined, f.enqueue);
  const post = (action, origin = f.ctx.origin) =>
    handle(
      new Request(f.ctx.origin + '/api/owner', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin,
          cookie: '__Host-nmail-owner=' + f.session,
        },
        body: JSON.stringify({ action, id: plan.id, destinations: { work: '다른 곳' } }),
      }),
    );
  assert.equal((await post('sortApprove', 'https://foreign.invalid')).status, 403);
  const result = await (await post('connections')).json();
  assert.ok(result.sortingAvailable);
  assert.equal(result.sort.total, 6);
  assert.ok(!('groups' in result.sort));
  assert.ok(!('grant' in result.sort));
  assert.equal((await post('sortApprove')).status, 200);
  await f.consume();
  assert.equal(f.moved.size, 6);
});
