import { recentRange } from '../src/entities/mailbox/index.ts';
import assert from 'node:assert/strict';
import { missingAnchor } from './bench-pages.mjs';

// 원격 요청 없이 IMAP FETCH가 지정하는 순번 수만 비교한다.
const examples = [1, 5, 10, 1_000, 100_000];
const sizes = [...new Set(examples.flatMap((n) => [n - 1, n, n + 1]))];
const limits = Array.from({ length: 10 }, (_, i) => i + 1);
const orders = {
  ascending: (rows) => rows,
  descending: (rows) => rows.toReversed(),
  oddFirst: (rows) => rows.filter((n) => n % 2 === 1).concat(rows.filter((n) => n % 2 === 0)),
};

function requestedRows(exists, limit) {
  const range = recentRange(exists, limit);
  if (range === null) return [];
  const [first, last] = range.split(':').map(Number);
  assert.ok(Number.isInteger(first) && first >= 1 && first <= last && last <= exists);
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

const samples = [];
let checked = 0;
for (const size of sizes) {
  const mailbox = Array.from({ length: size }, (_, i) => i + 1);
  for (const [order, arrange] of Object.entries(orders)) {
    // 무제한 수집 후 선별하는 비교군에는 범위 계산을 사용하지 않는다.
    const full = arrange(mailbox).toSorted((a, b) => b - a);
    for (const limit of limits) {
      const bounded = arrange(requestedRows(size, limit)).toSorted((a, b) => b - a);
      assert.deepEqual(bounded, full.slice(0, limit), JSON.stringify({ size, limit, order }));
      checked++;
      if (order === 'ascending' && examples.includes(size) && [1, 5, 10].includes(limit)) {
        samples.push({ limit, fullRows: full.length, boundedRows: bounded.length });
      }
    }
  }
}

// EXAMINE과 FETCH 사이에 크기가 바뀌면 과거 순번 범위는 새 스냅샷과 같지 않을 수 있다.
const changes = [9, 11].map((atFetch) => {
  const atOpen = 10;
  const limit = 5;
  const oldRange = requestedRows(atOpen, limit).filter((n) => n <= atFetch);
  const newRange = requestedRows(atFetch, limit);
  assert.notDeepEqual(oldRange, newRange);
  return { atOpen, atFetch, limit, oldRange, newRange };
});

console.log(
  JSON.stringify(
    {
      node: process.version,
      metric: 'synthetic IMAP sequence rows per FETCH, no network or latency measurement',
      sameSnapshot: { sizes, limits, orders: Object.keys(orders), checked, samples },
      changedDuringLookup: changes,
      missingAnchor: await missingAnchor(),
    },
    null,
    2,
  ),
);
