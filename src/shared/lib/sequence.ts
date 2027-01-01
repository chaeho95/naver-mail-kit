// 1부터 시작하는 순번에서 양의 정수 키가 엄격히 증가할 때, before 미만인
// 마지막 순번을 찾는다. 해당 키가 없으면 0이다. 키 간격은 일정할 필요가 없다.
export async function lastBefore(
  length: number,
  before: number,
  read: (position: number) => Promise<number>,
) {
  let lo = 0;
  let hi = Math.min(length, before - 1);
  // 직전 페이지를 모두 옮긴 경우 끝에서 한 번만 읽는다.
  let position = hi;
  let minOffset = 0;
  let maxOffset = Number.MAX_SAFE_INTEGER;
  while (lo < hi) {
    const value = await read(position);
    const offset = value - position;
    // 키는 한 칸마다 최소 1씩 증가하므로 키와 순번의 차이는 줄어들 수 없다.
    if (!Number.isSafeInteger(value) || offset < minOffset || offset > maxOffset) throw new Error();
    const bound = before - 1 - offset;
    if (value < before) {
      lo = position;
      minOffset = offset;
      hi = Math.min(hi, bound);
    } else {
      hi = position - 1;
      maxOffset = offset;
      lo = Math.max(lo, bound);
    }
    position = Math.ceil((lo + hi) / 2);
  }
  return lo;
}
