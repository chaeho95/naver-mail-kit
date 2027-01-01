const header =
  /^(?:feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)\([a-z0-9]+(?:[/-][a-z0-9]+)*\)!?: (\S.*)$/u;

/** @param {string} message */
export function stripComments(message) {
  const lines = message.split(/\r?\n/u);
  const cut = lines.findIndex((line) => /^# -+ >8 -+$/u.test(line));
  return (cut === -1 ? lines : lines.slice(0, cut))
    .filter((line) => !line.startsWith('#'))
    .join('\n')
    .replace(/\n+$/u, '');
}

/**
 * @param {string} message
 * @returns {[boolean, string]}
 */
export function validateMessage(message) {
  const [title = '', blank, ...items] = stripComments(message).split('\n');
  const summary = header.exec(title)?.[1];
  if (!summary || !/\p{Script=Hangul}/u.test(summary)) {
    return [false, '제목은 type(scope) 뒤에 콜론과 공백을 두고 한국어로 작성하세요.'];
  }
  if (title.length > 100 || title.trimEnd().endsWith('.')) {
    return [false, '제목은 100자 이내로 쓰고 끝에 마침표를 붙이지 마세요.'];
  }
  if (blank !== '' || items.length === 0 || !items.every((line) => /^- \S/u.test(line))) {
    return [false, '제목 다음 한 줄을 비우고 각 본문 항목을 하이픈과 공백으로 시작하세요.'];
  }
  return [true, ''];
}

/**
 * @param {string} message
 * @returns {[boolean, string]}
 */
export function validateAttribution(message) {
  const text = stripComments(message).normalize('NFKC');
  if (
    /\bgenerated\b[^\n]*\b(?:by|with)\b/iu.test(text) ||
    /\bco[-\s]?authored[-\s]?by\s*:/iu.test(text) ||
    /@anthropic\.com\b/iu.test(text)
  ) {
    return [false, '자동 생성 문구와 공동 작성자 표기를 제거하세요.'];
  }
  return [true, ''];
}
