import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lastBefore } from '../../src/shared/lib/sequence.ts';

test('1~10의 모든 부분집합과 각 경계에서 순차 탐색과 같은 마지막 순번을 돌려준다', async () => {
  const keys = Array.from({ length: 10 }, (_, i) => i + 1);
  for (let mask = 0; mask < 2 ** keys.length; mask++) {
    const values = keys.filter((_, i) => mask & (1 << i));
    for (let before = 1; before <= 11; before++) {
      const probes = new Set();
      const index = await lastBefore(values.length, before, async (position) => {
        assert.ok(position >= 1 && position <= values.length);
        assert.ok(!probes.has(position));
        probes.add(position);
        return values[position - 1];
      });
      assert.equal(index, values.filter((value) => value < before).length);
      assert.ok(probes.size <= 1 + Math.ceil(Math.log2(values.length || 1)));
    }
  }
});

test('32비트 상한에서도 순번과 키를 반올림하거나 잘라내지 않는다', async () => {
  const max = 0xffff_ffff;
  const read = async (position) => position * 2 + 1;
  const size = Math.floor(max / 2);
  assert.equal(await lastBefore(size, max + 1, read), size);
  assert.equal(await lastBefore(size, max, read), size - 1);
  assert.equal(await lastBefore(size, max - 2, read), size - 2);
  assert.equal(await lastBefore(max, max, async (position) => position), max - 1);
});

test('순번보다 작은 키, 순서가 모순되는 응답, 조회 실패는 그대로 중단한다', async () => {
  await assert.rejects(lastBefore(8, 7, async () => 1));
  await assert.rejects(lastBefore(8, 7, async (seq) => (seq === 6 ? 11 : 15)));
  await assert.rejects(lastBefore(8, 7, async (seq) => (seq === 6 ? 11 : seq === 3 ? 5 : 4)));
  const failure = new Error('cancelled');
  await assert.rejects(
    lastBefore(8, 7, async () => {
      throw failure;
    }),
    (error) => error === failure,
  );
});
