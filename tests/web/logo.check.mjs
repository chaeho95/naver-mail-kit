import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { serverIcons } from '../../src/shared/config/server-info.ts';

const page = readFileSync('web/index.html', 'utf8');
const file = (path) => readFileSync('web' + path);
const size = (png) => {
  assert.equal(png.subarray(1, 4).toString('latin1'), 'PNG');
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
};

test('브라우저 탭, 휴대폰 홈 화면과 AI에 같은 로고를 제공한다', () => {
  const links = [...page.matchAll(/<link rel="(?:icon|apple-touch-icon)" href="([^"]+)"/gu)];
  assert.deepEqual(
    links.map((match) => match[1]),
    ['/favicon.ico', '/icon.svg', '/apple-touch-icon.png'],
  );
  const drawing = (source) => [...source.matchAll(/<path\s+d="([^"]+)"/gu)].map((m) => m[1]);
  assert.equal(drawing(page).length, 3);
  assert.deepEqual(drawing(file('/icon.svg').toString()), drawing(page));

  const ico = file('/favicon.ico');
  assert.deepEqual([ico.readUInt16LE(0), ico.readUInt16LE(2)], [0, 1]);
  const images = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => {
    const entry = ico.subarray(6 + 16 * i, 22 + 16 * i);
    const start = entry.readUInt32LE(12);
    return size(ico.subarray(start, start + entry.readUInt32LE(8)));
  });
  assert.deepEqual(
    images,
    [16, 32, 48].map((n) => [n, n]),
  );
  assert.deepEqual(size(file('/apple-touch-icon.png')), [180, 180]);

  // ChatGPT는 256픽셀 이상, 10KB 이하의 PNG만 받는다.
  assert.deepEqual(size(file('/icon.png')), [256, 256]);
  assert.ok(file('/icon.png').length <= 10_000);
  const origin = 'https://fixture.vercel.app';
  for (const { src } of serverIcons(origin)) {
    assert.ok(src.startsWith(origin + '/'));
    assert.ok(file(src.slice(origin.length)).length);
  }
});

test('이미지는 내 서버의 로고만 허용하고 로고만 공개 캐시에 둔다', () => {
  const { headers } = JSON.parse(readFileSync('vercel.json', 'utf8'));
  const value = (rule, key) => rule.headers.find((header) => header.key === key).value;
  const policies = [
    value(headers[0], 'Content-Security-Policy'),
    page.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/u)[1],
  ];
  for (const policy of policies)
    assert.deepEqual(policy.match(/default-src [^;]+|img-src [^;]+/gu), [
      "default-src 'none'",
      "img-src 'self'",
    ]);
  assert.equal(value(headers[0], 'Cache-Control'), 'private, no-store');
  assert.equal(headers.length, 2);
  assert.match(value(headers[1], 'Cache-Control'), /^public, max-age=\d+$/);
  const cached = new RegExp('^' + headers[1].source.replaceAll('.', '\\.') + '$', 'u');
  for (const path of ['/favicon.ico', '/icon.svg', '/icon.png', '/apple-touch-icon.png'])
    assert.match(path, cached);
  for (const path of ['/', '/index.html', '/app.js', '/api/owner', '/api/agent-mcp'])
    assert.doesNotMatch(path, cached);
});
