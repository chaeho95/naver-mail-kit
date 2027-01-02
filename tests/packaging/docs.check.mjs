import { test } from 'node:test';
import { marked } from 'marked';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { guideData, productionHost, site } from '../../scripts/site.mjs';

const read = (path) => readFileSync(path, 'utf8');
const pkg = JSON.parse(read('package.json'));
const apps = ['chatgpt-web', 'claude-web', 'gemini-web'];
const routes = [
  'overview',
  ...apps,
  'vercel',
  'naver',
  'oauth',
  'security',
  'practice',
  'approval',
  'automate',
  'help',
];
const noOtherGuides =
  /Desktop|Codex CLI|Antigravity|Claude Code|\bWSL\b|start\.(?:html|cmd|sh)|시작 파일|NaverMail-Start|Download ZIP|installer\.tgz|naver-mail-(?:mcp|kit)-guide|(?:[\w-]+\.)+vercel\.app/iu;
test('README는 npm 정식 설치와 한영 웹 연결을 구분하고 실제 서비스 주소를 예시로 쓰지 않는다', () => {
  assert.equal(pkg.private, true);
  assert.equal(pkg.license, 'MIT');
  assert.equal(pkg.engines.node, '>=24.24.0 <25 || >=26.15.1 <27');
  assert.equal(pkg.name, 'naver-mail-kit');
  assert.equal(pkg.homepage, 'https://chaeho95.github.io/naver-mail-kit/');
  assert.match(read('docs/assets/mail.svg'), />ChatGPT\s+[/]\s+Claude\s+[/]\s+Gemini<[/]text>/u);
  for (const [lang, filename, other] of [
    ['ko', 'README.md', 'README.en.md'],
    ['en', 'README.en.md', 'README.md'],
  ]) {
    const main = read(filename);
    assert.ok(main.startsWith(lang === 'ko' ? '**한국어**' : '**English**'));
    assert.ok(main.includes('](./' + other + ')'));
    assert.ok(
      main.includes(
        '![Version ' +
          pkg.version +
          '](https://img.shields.io/badge/version-' +
          pkg.version.replaceAll('-', '--') +
          '-',
      ),
    );
    assert.ok(main.includes('](LICENSE)') && main.includes('docs/assets/mail.svg'));
    const releases = 'https://github.com/chaeho95/naver-mail-kit/releases';
    assert.ok(main.includes('](' + releases + '/tag/v' + pkg.version + ')'));
    assert.match(pkg.version, /^\d+\.\d+\.\d+$/u);
    assert.ok(main.includes('](https://www.npmjs.com/package/' + pkg.name + ')'));
    const target = pkg.name;
    const start = lang === 'ko' ? 'nmail-mcp start' : 'nmail-mcp start --lang en';
    assert.deepEqual(main.match(/^npm (?:install|i)\b.*$/gmu), ['npm install --global ' + target]);
    assert.ok(main.includes('npm install --global ' + target + '\n' + start + '\n'));
    assert.doesNotMatch(main, /npx\s|brew install|img\.shields\.io\/npm\//iu);
    const prefix = pkg.homepage + '#' + lang + '/';
    for (const id of [
      'overview',
      ...apps,
      'vercel',
      'practice',
      'naver',
      'approval',
      'automate',
      'help',
    ])
      assert.ok(main.includes(prefix + id + ')'), id);
    for (const [, hash] of main.matchAll(/github\.io\/naver-mail-kit\/#([^)]+)/gu))
      assert.ok(
        routes.some((id) => hash === lang + '/' + id),
        hash,
      );
    const costLink = main.indexOf(prefix + 'security)');
    assert.ok(costLink >= 0 && costLink < main.indexOf(prefix + 'vercel)'));
    assert.ok(
      main.includes(
        lang === 'ko'
          ? '무료 사용이나 처리 완료를 보장하지 않습니다'
          : 'Free operation and completion are not guaranteed',
      ),
    );
    assert.ok(main.includes(lang === 'ko' ? '실수로 유료 플랜' : 'paid plan or add-on by mistake'));
    assert.doesNotMatch(main, noOtherGuides);
    assert.ok(
      main.includes(
        lang === 'ko'
          ? '공용 MCP 서버나 접속 주소를 제공하지 않습니다'
          : 'does not provide a hosted MCP server',
      ),
    );
  }
  for (const name of readdirSync('docs').filter((n) => n.endsWith('.md')))
    assert.doesNotMatch(read('docs/' + name), noOtherGuides, name);
});
test('한영 설치 안내에 마크다운 기호가 노출되지 않고 도움말 링크와 설정 단계가 구분된다', () => {
  const data = guideData();
  for (const [lang, path] of [
    ['ko', 'README.md'],
    ['en', 'README.en.md'],
  ]) {
    const chapters = [
      { id: path, html: marked.parse(read(path), { async: false }) },
      ...data[lang],
    ];
    for (const { id, html } of chapters) {
      const visible = html.replace(/<[^>]+>/gu, '');
      assert.doesNotMatch(visible, /\*\*|\]\(|\[!|→/u, lang + '/' + id);
    }
    const naver = data[lang].find(({ id }) => id === 'naver').html;
    assert.match(naver, /<li>[^\n]*애플리케이션 비밀번호 관리/u);
    assert.match(naver, /<p><a href="https:\/\/help\.naver\.com\/service\/5640\/contents\/8584\?/u);
    assert.doesNotMatch(naver, /<li>[^\n]*contents\/8584/u);
  }
});

test('문서 파일과 문단 링크가 실제로 존재한다', () => {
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

test('로고와 화면에 보이는 이름이 패키지 이름과 같다', () => {
  const name = pkg.name
    .split('-')
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ');
  const pages = ['scripts/guide/template.html', 'web/index.html'];
  for (const file of [
    ...pages,
    'README.md',
    'README.en.md',
    'docs/assets/mail.svg',
    'scripts/guide/app.js',
    'web/shared/ui/screen.js',
    'src/views/terminal/home.ts',
  ]) {
    assert.ok(read(file).includes(name), file);
    assert.ok(!read(file).includes('Naver Mail MCP'), file);
  }
  const [guide, server] = pages.map((file) =>
    [...read(file).matchAll(/<path\s+d="([^"]+)"/gu)].map((match) => match[1]),
  );
  assert.equal(guide.length, 3);
  assert.deepEqual(server, guide);
});

test('한국어와 영어의 웹 가이드 목록과 링크가 모두 유효하다', () => {
  const data = guideData();
  assert.deepEqual(readdirSync('docs/assets'), ['mail.svg']);
  for (const lang of ['ko', 'en']) {
    const pages = data[lang];
    assert.deepEqual(
      pages.map((p) => p.id),
      routes,
    );
    assert.deepEqual(
      pages.filter((p) => apps.includes(p.id)).map((p) => p.title),
      ['ChatGPT', 'Claude', 'Gemini'],
    );
    const page = (id) => pages.find((p) => p.id === id).html;
    for (const { id, next, back, html } of pages) {
      assert.ok(routes.includes(next) && id !== next, id);
      assert.ok(routes.includes(back), id);
      if (id !== 'overview') assert.ok(html.length > 100, id);
      for (const [, target] of html.matchAll(/href="([^"]+)"/gu)) {
        if (target.startsWith('https://')) continue;
        assert.ok(
          routes.some((key) => target === '#' + lang + '/' + key),
          target,
        );
      }
      if (apps.includes(id)) {
        assert.match(html, /\/api\/agent-mcp/);
        assert.ok(
          html.includes('#' + lang + '/vercel') && html.includes('#' + lang + '/practice'),
          id,
        );
        assert.doesNotMatch(html, /nmail-mcp |npm install/);
      }
    }
    assert.match(page('chatgpt-web'), /Client ID/);
    assert.match(page('gemini-web'), /Redirect URI/i);
    assert.match(page('claude-web'), /Automatic registration \(DCR\)/);
    assert.ok(
      page('vercel').includes(
        'https://vercel.com/new/clone?repository-url=' +
          encodeURIComponent('https://github.com/chaeho95/naver-mail-kit'),
      ),
    );
    for (const key of [
      'cloning from GitHub',
      'Continue with GitHub',
      'Git Scope',
      'Private Repository Name',
      'setting-repository-visibility',
      '.env',
      lang === 'ko' ? '비공개 저장소' : 'private repository',
      'Vercel Team',
      'my-naver-mail',
    ])
      assert.ok(page('vercel').includes(key), key);
    assert.doesNotMatch(
      page('vercel'),
      /Auth0|고정 키|fixed key|['‘]Private['’]을 선택|Choose Private if available|저장소 이름이 .*인지 확인/u,
    );
    for (const key of [
      'NMAIL_VAULT_KEY',
      'NMAIL_SETUP_CODE',
      'KV_REST_API_URL',
      'KV_REST_API_TOKEN',
      'Production',
      'Redeploy',
      'Upstash',
    ])
      assert.ok(page('vercel').includes(key), key);
    for (const key of ['mail:read', 'mail:prepare', 'DCR', '/api/agent-mcp'])
      assert.ok(page('oauth').includes(key), key);
    for (const key of ['AES-256-GCM', 'Vercel Hobby', 'Upstash Redis Free'])
      assert.ok(page('security').includes(key), key);
    // 시험 문장에는 일반인이 모르는 도구 이름이나 내부 값을 넣지 않는다.
    assert.ok(
      page('practice').includes(
        lang === 'ko'
          ? '현재 메일함을 확인하고 어떤 메일이 왔는지 알려 줘.'
          : 'Check my Naver mailbox and tell me what mail has arrived.',
      ),
    );
    for (const { id, html } of pages)
      for (const [quote] of html.matchAll(/<blockquote>[\s\S]*?<\/blockquote>/g))
        assert.doesNotMatch(quote, /\w_\w|INBOX|autoApprove|\bmode\b/, id);
    for (const key of [
      'pending_owner_approval',
      '15',
      lang === 'ko' ? '승인하고 실행' : 'Approve and run',
    ])
      assert.ok(page('approval').includes(key), key);
    for (const key of [
      'IMAP/SMTP',
      'NMAIL_SETUP_CODE',
      lang === 'ko' ? '패스키 만들기' : 'Create passkey',
    ])
      assert.ok(page('naver').includes(key), key);
    assert.doesNotMatch(
      JSON.stringify(pages),
      /requires_local_import|NMAIL_REVIEW_SECRET|nmail-mcp receive|NMAIL_APP_PASSWORD|NMAIL_EXPIRES/,
    );
  }
});
test('가이드에는 메일, 인증 정보 입력, 외부 스크립트, 외부 호출이 없고 스크립트 해시가 일치한다', () => {
  const html = site();
  assert.doesNotMatch(html, noOtherGuides);
  assert.doesNotMatch(
    html,
    /<(?:img|form|input|iframe|textarea|script\s+src)\b|\b(?:fetch|WebSocket|XMLHttpRequest)\s*\(|NMAIL_(?:LOGIN|APP_PASSWORD|REVIEW_SECRET)=/iu,
  );
  assert.ok(html.includes(read('LICENSE')));
  assert.match(html, /default-src 'none'/);
  const hash = createHash('sha256')
    .update(html.match(/<script>([\s\S]+?)<\/script>/u)[1])
    .digest('base64');
  assert.ok(html.includes("script-src 'sha256-" + hash + "'"));
});
test('안내 페이지는 검색과 공유에 쓸 정보와 로고를 담고 내 서버 화면은 검색에서 뺀다', () => {
  const html = site();
  const head = html.slice(0, html.indexOf('</head>'));
  assert.doesNotMatch(head, /noindex|nofollow/);
  for (const part of [
    '<title>네이버 메일을 ChatGPT, Claude, Gemini에 연결하기 | Naver Mail Kit</title>',
    'name="description"',
    '<link rel="canonical" href="' + pkg.homepage + '" />',
    '<meta property="og:url" content="' + pkg.homepage + '" />',
  ])
    assert.ok(head.includes(part), part);
  // 스크립트를 실행하지 않는 검색 로봇도 제목과 차례는 읽는다.
  const main = html.match(/<main[^>]*>([\s\S]+?)<\/main>/u)[1];
  for (const { title } of guideData().ko.slice(1)) assert.ok(main.includes(title), title);
  const icons = [...head.matchAll(/<link rel="icon" [^>]*href="data:[a-z/+-]+;base64,([^"]+)"/gu)];
  assert.deepEqual(
    icons.map((match) => match[1]),
    ['web/favicon.ico', 'web/icon.svg'].map((file) => readFileSync(file).toString('base64')),
  );
  assert.match(head, /img-src data:;/);
  assert.match(read('web/index.html'), /<meta name="robots" content="noindex,nofollow" \/>/);
  const [{ source, headers }] = JSON.parse(read('vercel.json')).headers;
  assert.equal(source, '/(.*)');
  assert.equal(headers.find(({ key }) => key === 'X-Robots-Tag').value, 'noindex, nofollow');
});
test('개인 주소는 Vercel 운영 빌드로 한정하고 계정 정보와 개별 배포 주소는 제외한다', () => {
  const env = {
    VERCEL_ENV: 'production',
    VERCEL_PROJECT_PRODUCTION_URL: 'test-mail.vercel.app',
    VERCEL_URL: 'build-id.vercel.app',
    NMAIL_LOGIN: 'forbidden-id',
    NMAIL_APP_PASSWORD: 'forbidden-password',
    NMAIL_REVIEW_SECRET: 'forbidden-secret',
  };
  assert.equal(productionHost({}), null);
  assert.equal(productionHost({ ...env, VERCEL_ENV: 'preview' }), null);
  assert.equal(productionHost({ ...env, VERCEL_PROJECT_PRODUCTION_URL: undefined }), null);
  assert.equal(productionHost(env), 'test-mail.vercel.app');
  assert.equal(productionHost({ ...env, NMAIL_HOST: 'my-app.vercel.app' }), 'my-app.vercel.app');
  for (const bad of [
    '',
    'mail.test.vercel.app',
    't.vercel.app?secret',
    'https://a.vercel.app',
    'example.org',
    'user@t.vercel.app',
    '-bad.vercel.app',
    'x.vercel.app/',
    '</script>',
  ])
    assert.equal(productionHost({ ...env, NMAIL_HOST: bad }), null);
  const html = site(env);
  assert.doesNotMatch(html, /forbidden-|build-id\.vercel/);
  assert.ok(html.includes('"host":"test-mail.vercel.app"'));
  assert.ok(html.includes("location.origin === 'https://' + data.host"));
  assert.equal(site({ ...env, VERCEL_ENV: 'preview' }), site());
});

test('한영 웹 가이드의 대량 정리, 승인 범위와 사용량 안내가 함께 게시된다', () => {
  const guides = guideData();
  for (const lang of ['ko', 'en']) {
    const page = (id) => guides[lang].find((p) => p.id === id).html;
    for (const text of [
      'prepare_sort',
      'sort_pending_owner_approval',
      'organize_page',
      'prepare_batch',
      'compact=true',
      'pageKey',
      'step=finish',
    ])
      assert.ok(page('practice').includes(text), text);
    for (const text of [
      'Claude Duet',
      lang === 'ko' ? '어떤 메일이 왔는지 알려 줘' : 'what mail has arrived',
      lang === 'ko' ? '자동 승인으로 바로 실행해 줘' : 'right away with automatic approval',
      lang === 'ko' ? 'ChatGPT의 dot' : 'Dots in ChatGPT',
      lang === 'ko' ? 'Gemini의 태스크' : 'Tasks in Gemini',
      lang === 'ko' ? '15분 안에 승인' : 'within 15 minutes',
      lang === 'ko' ? '최대 24시간 뒤에 꺼집니다' : 'turns off after 24 hours at most',
      lang === 'ko' ? '최대 30일' : 'up to 30 days',
      lang === 'ko' ? '요청하지 않아도' : 'without being asked',
      lang === 'ko' ? '시험하지 않았으니' : 'tested scheduled runs',
    ])
      assert.ok(page('automate').includes(text), text);
    for (const text of ['10,000', 'autoApprove=true', 'result_unknown', 'not_allowed'])
      assert.ok(page('approval').includes(text), text);
    for (const text of [
      '5,000',
      '20,000',
      '80%',
      'queues/pricing',
      'upgrade-database',
      'spend-management',
      lang === 'ko' ? '실수로 선택한 경우' : 'including by mistake',
      lang === 'ko' ? '원칙적으로 본인이 부담합니다' : 'You are generally responsible',
      lang === 'ko' ? '별도 구독료는 남습니다' : 'separate subscriptions in place',
      'plans/pro-plan',
      lang === 'ko' ? '사용료가 0원이라는 보장은 없습니다' : 'Free operation is not guaranteed',
      lang === 'ko' ? '계산 예시' : 'two examples',
      '6,142',
      '12,248',
      '240,000',
      '300,000',
      '400,000',
      '500,000',
      '1,600',
      '2,000',
      '3.2',
      lang === 'ko' ? '실제 청구량은 측정하지 않았습니다' : 'We did not measure real bills',
    ])
      assert.ok(page('security').includes(text), text);
    for (const [id, ko, en] of [
      ['vercel', '프로젝트의 설정을 변경할 권한', 'can edit this project'],
      ['vercel', '클립보드', 'clipboard'],
      ['vercel', '새 배포에만 적용', 'only to new deployments'],
      ['oauth', '반복해서 조회', 'repeatedly request'],
      ['oauth', '로그아웃해도', 'Signing out does not revoke'],
      ['security', '예상 Redis 통신량', 'Estimated Redis traffic'],
    ])
      assert.ok(page(id).includes(lang === 'ko' ? ko : en), lang + '/' + id);
    const headings = Array.from(page('security').matchAll(/<h2>(.*?)<\/h2>/gu), (m) => m[1]);
    const alerts = headings.indexOf(
      lang === 'ko' ? '본인에게 오는 보안 알림' : 'Email security alerts',
    );
    assert.ok(alerts >= 2);
    assert.deepEqual(
      headings.slice(alerts - 2, alerts),
      lang === 'ko'
        ? ['사용량 때문에 멈출 때', '실수로 유료 플랜을 선택했다면 누가 비용을 부담하나요?']
        : ['When background sorting pauses', 'Who pays if I choose a paid plan by mistake?'],
    );
    assert.doesNotMatch(page('security'), /100,000 messages|10만 통|100,000통|5,460|2,857/u);
    assert.ok(page('approval').includes(lang === 'ko' ? '정리 중지' : 'Stop sorting'));
  }
});
