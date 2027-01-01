import assert from 'node:assert/strict';
import { lastBefore } from '../src/shared/lib/sequence.ts';

// 이전 버전과 같은 끝 순번 확인 후 이진 탐색을 대조군으로 유지한다.
async function binary(length, before, read) {
  let lo = 0;
  let hi = Math.min(length, before - 1);
  let position = hi;
  while (lo < hi) {
    if ((await read(position)) < before) lo = position;
    else hi = position - 1;
    position = Math.ceil((lo + hi) / 2);
  }
  return lo;
}

export async function missingAnchor() {
  const size = 100_000;
  const scenarios = [];
  const maxCalls = 2 + Math.ceil(Math.log2(size));
  for (const stride of [1, 3, 4096]) {
    for (const newer of [0, 1, 3, 100, 50_000, 99_999, size]) {
      const older = size - newer;
      const before = 4_000 + stride * older + 1;
      async function measure(find) {
        let calls = 1; // 이전 UID를 직접 조회했으나 이미 사라진 경우
        const end = await find(size, before, async (seq) => {
          calls++;
          assert.ok(seq > 0 && seq <= size);
          return 4_000 + stride * seq + (seq > older ? 1 : 0);
        });
        assert.equal(end, older);
        assert.ok(calls <= maxCalls);
        return calls;
      }
      scenarios.push({
        stride,
        newer,
        binary: await measure(binary),
        bounded: await measure(lastBefore),
      });
    }
  }
  return {
    metric: 'synthetic fetchOne calls including the missing anchor, excluding the page fetch',
    size,
    maxCalls,
    scenarios,
  };
}
