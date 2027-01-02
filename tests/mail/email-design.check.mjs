import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderEmail } from '../../src/shared/ui/email.ts';

const email = {
  label: '정리 결과',
  urgent: true,
  title: '메일 정리가 끝났습니다',
  lines: ['첫 문단', '둘째 문단'],
  code: '048213',
  facts: [['시각', '2027. 1. 2.']],
  counts: [['이동 완료', 12345]],
  care: { title: '확인하세요', lines: ['할 일'] },
  english: { title: 'Finished', lines: ['First', 'Second'] },
};

test('글자 본문과 화면에 같은 내용을 같은 순서로 담는다', () => {
  const { text, html } = renderEmail(email);
  const parts = [
    '메일 정리가 끝났습니다',
    '첫 문단',
    '둘째 문단',
    '048213',
    '할 일',
    'Finished',
    'First',
    'Second',
    '링크와 첨부파일은 넣지 않습니다',
  ];
  const screen = html.slice(html.indexOf('<table'));
  for (const source of [text, screen]) {
    const places = parts.map((part) => source.indexOf(part));
    assert.ok(!places.includes(-1));
    assert.deepEqual(
      places,
      places.toSorted((a, b) => a - b),
    );
  }
  assert.ok(text.includes('시각: 2027. 1. 2.\n\n이동 완료: 12,345\n'));
  for (const part of ['시각', '2027. 1. 2.', '이동 완료', '12,345', '확인 필요'])
    assert.ok(screen.includes('>' + part + '<'), part);
});

test('웹메일이 지우는 스타일 태그에 기대지 않고 링크, 이미지와 외부 주소를 넣지 않는다', () => {
  const { html } = renderEmail(email);
  assert.doesNotMatch(
    html,
    /<(?:a|img|svg|style|link|script|form|input|button|iframe|object|video|audio)\b/iu,
  );
  assert.doesNotMatch(html, /https?:|url\(|@import|\b(?:src|href|class)=|cid:/iu);
  // 네이버 필터는 숫자로 바꾼 문자나 스크립트 표현이 든 style 속성을 통째로 지운다.
  for (const [, style] of html.matchAll(/style="([^"]*)"/gu))
    assert.doesNotMatch(style, /&|expression|javascript/iu);
});

test('값에 든 태그와 따옴표는 글자로 보여 준다', () => {
  const value = '<img src=x onerror="alert(1)">&';
  const { html, text } = renderEmail({
    ...email,
    label: value,
    title: value,
    lines: [value],
    code: value,
    facts: [[value, value]],
    care: { title: value, lines: [value] },
    english: { title: value, lines: [value] },
  });
  assert.ok(text.includes(value));
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;&amp;'));
});
