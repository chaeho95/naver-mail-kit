import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { screenshots } from '../scripts/screenshots.mjs';
import { createHash } from 'node:crypto';
import { guideData, site } from '../scripts/site.mjs';
const read = (path) => readFileSync(path, 'utf8');
const pkg = JSON.parse(read('package.json'));
test('배포 전 npm 게시 방지, 한국어와 영어 문서, npm 설치 명령의 버전과 링크가 일치한다', () => {
  assert.equal(pkg.private, true);
  for (const [locale, filename, other] of [
    ['.ko', 'README.md', 'README.en.md'],
    ['', 'README.en.md', 'README.md'],
  ]) {
    const main = read(filename);
    assert.ok(main.startsWith(locale ? '**한국어**' : '**English**'));
    assert.ok(main.includes('](./' + other + ')'));
    for (const guide of [
      'CONNECT' + locale,
      'CLI' + locale,
      'HOSTING' + locale,
      'WINDOWS' + locale,
      'NPM' + locale,
      'START' + locale,
      'ADVANCED' + locale,
      locale ? 'NAVER' : 'NAVER.en',
    ]) {
      assert.ok(read('docs/' + guide + '.md').includes('](../' + filename + ')'), guide);
    }
    for (const phrase of locale
      ? ['오전 회의 일정', '업무', '발송 연습 완료']
      : ['Morning meeting', 'Work', 'Practice email sent']) {
      assert.ok(read('docs/START' + locale + '.md').includes(phrase), phrase);
    }
    assert.ok(
      main.includes(
        '![Version ' +
          pkg.version +
          '](https://img.shields.io/badge/version-' +
          pkg.version.replaceAll('-', '--') +
          '-',
      ),
    );
    assert.equal(pkg.engines.node, '>=24.24.0 <25 || >=26.15.1 <27');
    assert.ok(main.includes('https://img.shields.io/badge/Node.js-24%20%7C%2026%20LTS-'));
    assert.ok(main.includes('](LICENSE)'));
    assert.equal(pkg.license, 'MIT');
    assert.ok(site().includes(read('LICENSE')));
    assert.ok(
      main.includes(
        'brew tap chaeho95/naver-mail-mcp https://github.com/chaeho95/naver-mail-mcp.git && brew install chaeho95/naver-mail-mcp/naver-mail-mcp',
      ),
    );
    const installUrl =
      'https://github.com/chaeho95/naver-mail-mcp/releases/download/v' +
      pkg.version +
      '/naver-mail-mcp.tgz';
    assert.doesNotMatch(main, /releases\/download|\.tgz/iu);
    for (const name of ['START', 'WINDOWS', 'NPM']) {
      const guide = read('docs/' + name + locale + '.md');
      const npm = name === 'WINDOWS' ? 'npm.cmd' : 'npm';
      assert.ok(guide.includes(npm + ' install --global --ignore-scripts ' + installUrl), name);
    }
    assert.ok(read('docs/WINDOWS' + locale + '.md').includes('https://nodejs.org/en/download'));
    assert.doesNotMatch(main, /img\.shields\.io\/npm\/|\*\*(?:미리보기|Preview)\*\* `/u);
    assert.ok(main.includes('docs/START' + locale + '.md'));
    assert.ok(main.includes('docs/ADVANCED' + locale + '.md'));
    assert.ok(main.includes('docs/assets/mail.svg'));
    assert.match(read('docs/assets/mail.svg'), />ChatGPT\s+[/]\s+Claude\s+[/]\s+Gemini<[/]text>/u);
    assert.ok(
      read('docs/NPM' + locale + '.md').includes(
        'nmail-mcp start --lang ' + (locale ? 'ko' : 'en'),
      ),
    );
    assert.ok(read('docs/ADVANCED' + locale + '.md').includes(pkg.version));
  }
  assert.ok(site().includes(pkg.version));
  for (const path of [
    'README.md',
    'README.en.md',
    'README.ko.md',
    'VERIFICATION.md',
    ...readdirSync('docs')
      .filter((x) => x.endsWith('.md'))
      .map((x) => 'docs/' + x),
  ]) {
    for (const match of read(path).matchAll(/\]\(([^)]+)\)/g)) {
      if (/^https:\/\//u.test(match[1])) continue;
      const [target, section] = match[1].split('#');
      const file = target ? resolve(dirname(path), target) : path;
      assert.ok(existsSync(file), path + ' → ' + target);
      if (section) {
        const markdown = read(file);
        const headings = [...markdown.matchAll(/^#{1,6} (.+)$/gmu)].map(([, heading]) =>
          heading
            .toLowerCase()
            .replace(/[^\p{L}\p{N}_ -]/gu, '')
            .replaceAll(' ', '-'),
        );
        assert.ok(
          headings.includes(section) || markdown.includes('<a id="' + section + '">'),
          path + ' → ' + match[1],
        );
      }
    }
  }
});
test('설치 없이 여는 가이드에는 외부 스크립트나 입력창이 없다', () => {
  const s = site();
  assert.doesNotMatch(s, /<(form|input|iframe|textarea|script\s+src)\b/i);
  assert.match(s, /default-src 'none'/);
  assert.doesNotMatch(
    s,
    /Gemini · Antigravity|시작 파일|starter files|NaverMail-Start|start\.(?:cmd|sh|command)|installer\.tgz/iu,
  );
  for (const text of [
    'NaverMail-Practice.zip',
    'NaverMail-Personal.zip',
    'Claude Desktop',
    'Antigravity CLI',
    'Gemini',
    '+ Custom',
    '제목만',
    'nmail-mcp.cmd start',
    'GitHub Pages',
    'Vercel',
    '/api/agent-mcp',
    '오전 회의 일정',
    'Copy Config File Path',
    'npm install --global --ignore-scripts',
    'IMAP/SMTP',
  ])
    assert.ok(s.includes(text), text);
});

test('프로그램과 설치 문서는 운영 주체를 밝히고 각 AI 연결 화면을 구분한다', () => {
  for (const [lang, word, main] of [
    ['ko', '공용 MCP 서버나 접속 주소를 제공하지 않습니다', 'README.md'],
    ['en', 'does not provide a hosted MCP server', 'README.en.md'],
  ]) {
    const code = lang === 'ko' ? '.ko.md' : '.md';
    const guide = read('docs/CONNECT' + code) + '\n' + read('docs/CLI' + code);
    for (const target of [
      main,
      'docs/HOSTING' + code,
      'docs/START' + code,
      'docs/CONNECT' + code,
      'docs/NPM' + code,
      'src/menu.ts',
    ]) {
      const data = read(target);
      assert.ok(data.includes(word), target);
      assert.doesNotMatch(
        data,
        /한국에서는.{0,18}등록할 수 없|unavailable in Korea|eligible US users/iu,
      );
    }
    for (const heading of [
      'ChatGPT Desktop',
      'ChatGPT Web',
      'Claude Desktop',
      'Antigravity App',
      'Antigravity CLI',
      'Codex CLI',
      'Claude Code',
      'Gemini Web',
      'Web',
      'OAuth',
    ]) {
      assert.ok(guide.includes('## ' + heading + '\n'), heading);
      if (heading !== 'OAuth')
        assert.ok(
          read(main).includes(
            pkg.homepage + '#' + lang + '/' + heading.toLowerCase().replaceAll(' ', '-'),
          ),
          heading,
        );
    }
    assert.ok(guide.includes('Customize → Connectors → + Custom'));
    assert.ok(guide.includes('Copy Config File Path'));
  }
});
test('실제 캡처와 단독 안내 페이지를 검증하고 설정값이 포함되지 않게 한다', () => {
  const html = site();
  assert.ok(html.includes('img-src data:'));
  assert.doesNotMatch(
    html,
    /<(?:form|input|iframe|textarea|script\s+src)\b|\b(?:fetch|WebSocket|XMLHttpRequest)\s*\(|NMAIL_(?:LOGIN|APP_PASSWORD|REVIEW_SECRET)=/iu,
  );
  const docs = readdirSync('docs')
    .filter((name) => name.endsWith('.md'))
    .map((name) => read('docs/' + name))
    .join('\n');
  assert.equal(new Set(screenshots).size, screenshots.length);
  assert.deepEqual(
    readdirSync('docs/assets').sort(),
    ['mail.svg', ...screenshots.map((x) => x.split('/').at(-1))].sort(),
  );
  for (const name of screenshots) {
    const image = readFileSync(name);
    assert.equal(
      image.subarray(0, 3).toString('hex'),
      name.endsWith('.jpg') ? 'ffd8ff' : '89504e',
      name,
    );
    assert.ok(html.includes(image.toString('base64')), name);
    assert.ok(docs.includes(name.slice(5)), name);
  }
  assert.doesNotMatch(html, /data:image\/svg|data-host="github"/);
  const hash = createHash('sha256')
    .update(html.match(/<script>([\s\S]+?)<\/script>/u)[1])
    .digest('base64');
  assert.ok(html.includes("script-src 'sha256-" + hash + "'"));
  assert.doesNotMatch(
    docs + read('README.md') + read('README.en.md') + read('src/menu.ts') + html,
    /(?:[\w-]+\.)+vercel\.app|download\s+zip|start\.html|naver-mail-mcp-guide|ghzip\.jpg/iu,
  );
});

test('한국어와 영어의 모든 목차, 문서 링크, 다음 단계와 캡처가 같은 가이드로 연결된다', () => {
  const data = guideData();
  const ids = data.ko.map((p) => p.id);
  assert.deepEqual(
    ids,
    data.en.map((p) => p.id),
  );
  assert.equal(ids.length, new Set(ids).size);
  assert.ok(ids.length >= 36);
  assert.ok(ids.indexOf('connect') < ids.indexOf('install'));
  assert.equal(pkg.homepage, 'https://chaeho95.github.io/naver-mail-mcp/');
  for (const lang of ['ko', 'en']) {
    const main = read(lang === 'ko' ? 'README.md' : 'README.en.md');
    const prefix = pkg.homepage + '#' + lang + '/';
    for (const id of [
      'overview',
      'install',
      'windows',
      'mac',
      'linux',
      'npm',
      'connect',
      'verify',
      'cli',
      'codex-cli',
      'claude-code',
      'antigravity-cli',
      'review',
      'local-storage',
      'practice',
      'approve',
      'naver',
      'web',
      'vercel',
      'ip',
      'help',
    ])
      assert.ok(main.includes(prefix + id + ')'), id);
    for (const [, hash] of main.matchAll(/github\.io\/naver-mail-mcp\/#([^)]+)/gu))
      assert.ok(
        ids.some((id) => hash === lang + '/' + id),
        hash,
      );
    assert.ok(main.indexOf(prefix + 'connect)') < main.indexOf(prefix + 'windows)'));
    const families = {
      ChatGPT: ['chatgpt-desktop', 'chatgpt-web', 'codex-cli'],
      Claude: ['claude-desktop', 'claude-web', 'claude-code'],
      Gemini: ['antigravity-app', 'gemini-web', 'antigravity-cli'],
    };
    for (const [family, links] of Object.entries(families)) {
      assert.deepEqual(
        data[lang].filter((p) => p.group === family).map((p) => p.id),
        links,
      );
      for (const file of [main, read('docs/CONNECT' + (lang === 'ko' ? '.ko' : '') + '.md')]) {
        const rows = file
          .split('\n')
          .filter((line) => /^\| (?:ChatGPT|Claude|Gemini|Codex|Antigravity)\s/u.test(line));
        assert.deepEqual(
          rows.map((row) => row.split('|')[1].trim()),
          Object.keys(families),
        );
        const row = rows.find((line) => line.startsWith('| ' + family + ' '));
        for (const id of links)
          assert.ok(row.includes((file === main ? prefix : '#') + id + ')'), family + ' / ' + id);
      }
    }
    assert.match(data[lang].find((p) => p.id === 'review').html, /autoApprove: true/);
    assert.doesNotMatch(
      main + data[lang].map((p) => p.html).join(' '),
      /(?:홈|Home|메일함|mailbox) [0-8](?![0-9.])|[1-8] → [1-8](?![0-9])/u,
    );
    const found = new Set();
    for (const { id, html, next, group } of data[lang]) {
      if (['AI 연결', 'Connect your AI', '웹 연결 준비', 'Web setup'].includes(group)) {
        assert.doesNotMatch(html, /<img|data-shot=|<picture|<svg/iu, id);
      }
      if (/^(?:chatgpt|claude|antigravity|gemini|codex)-/.test(id)) {
        assert.equal(next, 'verify');
        assert.doesNotMatch(html, /<img|data-shot=|<picture|<svg/iu, id);
      }
      if (id === 'verify')
        for (const token of [
          'list_folders',
          'INBOX',
          'demo',
          'auto_executed',
          'duplicate_blocked',
          'result_unknown',
          'requires_local_import',
        ])
          assert.ok(html.includes(token), token);
      if (id === 'windows') {
        assert.match(html, /nmail-mcp[.]cmd start/iu);
        assert.match(html, /npm[.]cmd/iu);
      }
      assert.ok(ids.includes(next) && next !== id, id);
      if (id !== 'overview') assert.ok(html.length > 50, id);
      for (const [, href] of html.matchAll(/href="([^"]+)"/gu)) {
        if (href.startsWith('https://')) continue;
        assert.ok(
          ids.some((key) => href === '#' + lang + '/' + key),
          href,
        );
      }
      for (const [, image] of html.matchAll(/data-shot="([^"]+)"/gu)) {
        assert.ok(data.images[image], image);
        found.add(image);
      }
    }
    assert.deepEqual(
      found,
      new Set(screenshots.filter((f) => f.endsWith('.jpg') || f.endsWith('-' + lang + '.png'))),
    );
  }
});
