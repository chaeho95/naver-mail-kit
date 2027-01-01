import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const escape = (str) =>
  str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const roots = { CONNECT: 'overview', HOSTING: 'vercel', NAVER: 'naver', README: 'overview' };
const repository = 'https://github.com/chaeho95/naver-mail-kit';
function render(lang) {
  // A source checkout must be able to bootstrap before devDependencies exist.
  const { Marked } = createRequire(import.meta.url)('marked');
  const marked = new Marked({
    gfm: true,
    renderer: {
      link({ href, tokens }) {
        const label = this.parser.parseInline(tokens);
        if (href.startsWith('mailto:')) return label;
        if (href === '../VERIFICATION.md') href = repository + '/blob/main/VERIFICATION.md';
        if (/^https:\/\//u.test(href))
          return (
            '<a href="' + escape(href) + '" rel="noreferrer" target="_blank">' + label + '</a>'
          );
        const [file, fragment] = href.split('#');
        const id = fragment || roots[file.replace(/^\.\.\//u, '').split('.')[0]];
        if (!id || !/^[a-z-]+$/u.test(id)) throw Error('Unexpected guide link ' + href);
        return '<a href="#' + lang + '/' + id + '">' + label + '</a>';
      },
      image() {
        throw Error('Web connection guides must be text only');
      },
      html({ text }) {
        return escape(text);
      },
    },
  });
  return (source) => marked.parse(source, { async: false });
}

function chapters(lang) {
  const t = (a, b) => (lang === 'ko' ? a : b);
  const md = render(lang);
  function document(name, ids) {
    const suffix = name === 'NAVER' ? t('', '.en') : t('.ko', '');
    const source = read('docs/' + name + suffix + '.md');
    const sections = source.split(/^## /mu).slice(1);
    const entries = sections.map((section) => {
      const index = section.indexOf('\n');
      const id = section.slice(0, index).trim().toLowerCase().replaceAll(' ', '-');
      return [
        id,
        md(
          section
            .slice(index + 1)
            .trim()
            .replace(/^### /gmu, '## '),
        ),
      ];
    });
    if (entries.map(([id]) => id).join() !== ids.join())
      throw Error('Check web guide headings: ' + name + ' ' + lang);
    return Object.fromEntries(entries);
  }
  const html = {
    overview: '',
    ...document('CONNECT', ['chatgpt-web', 'claude-web', 'gemini-web', 'practice']),
    ...document('HOSTING', ['vercel', 'oauth', 'security']),
    ...document('NAVER', ['naver', 'approval', 'help']),
  };
  const pages = [];
  let group;
  function add(id, title, back, next) {
    pages.push({ id, title, group, back, next, html: html[id] });
  }
  group = t('시작하기', 'Get started');
  add('overview', t('네이버 메일 웹 연결', 'Connect Naver Mail on the web'), 'overview', 'vercel');
  group = t('AI별 웹 연결', 'Connect your AI');
  for (const name of ['ChatGPT', 'Claude', 'Gemini'])
    add(name.toLowerCase() + '-web', name, 'overview', 'vercel');
  group = t('내 서버 설정', 'Set up your server');
  add('vercel', t('Vercel에 배포', 'Deploy on Vercel'), 'overview', 'naver');
  add('naver', t('네이버와 패스키 등록', 'Naver and passkey'), 'vercel', 'oauth');
  add('oauth', t('AI 권한 선택', 'AI permissions'), 'naver', 'practice');
  add(
    'security',
    t('비용과 예상 사용량, 보안', 'Costs, estimated usage and security'),
    'vercel',
    'help',
  );
  group = t('메일 사용', 'Use your mail');
  add('practice', t('연결 확인과 전체 정리', 'Connect and sort mail'), 'oauth', 'approval');
  add('approval', t('변경 및 발송 승인', 'Approve changes and sends'), 'practice', 'help');
  add('help', t('문제 해결 및 연결 해제', 'Troubleshoot and disconnect'), 'approval', 'overview');
  return pages;
}

// Never infer the server from the guide visitor's URL. Preview builds can also
// have VERCEL_PROJECT_PRODUCTION_URL. Only embed a validated public hostname.
export function productionHost(env) {
  if (env.VERCEL_ENV !== 'production') return null;
  const host = env.NMAIL_HOST ?? env.VERCEL_PROJECT_PRODUCTION_URL;
  return typeof host === 'string' &&
    /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.vercel\.app$/u.test(host)
    ? host
    : null;
}

export function guideData(env = {}) {
  const { version } = JSON.parse(read('package.json'));
  return { version, ko: chapters('ko'), en: chapters('en'), host: productionHost(env) };
}

export function site(env = {}) {
  const template = read('scripts/guide/template.html');
  const style = read('scripts/guide/style.css');
  const source = read('scripts/guide/app.js');
  const marker = 'const data = {};';
  if (
    !source.includes(marker) ||
    !template.includes('<!-- GUIDE_STYLE -->') ||
    !template.includes('<!-- GUIDE_SCRIPT -->')
  )
    throw Error('Guide template marker missing');
  const script = source.replace(
    marker,
    () => 'const data = ' + JSON.stringify(guideData(env)).replaceAll('<', '\\u003c') + ';',
  );
  const hash = createHash('sha256').update(script).digest('base64');
  return template
    .replace('<!-- GUIDE_STYLE -->', () => '<style>' + style + '</style>')
    .replace('<!-- GUIDE_SCRIPT -->', () => '<script>' + script + '</script>')
    .replace('SCRIPT_HASH', hash)
    .replace('<head>', () => '<head>\n    <!--\n' + read('LICENSE') + '    -->');
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = new URL('../public/', import.meta.url);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL('index.html', dir), site(process.env));
  console.log('public/index.html');
}
