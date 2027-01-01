#!/usr/bin/env node
import { copyFileSync, constants } from 'node:fs';
import { parseArgs } from 'node:util';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { approvals, resumeApprovals } from './approval.ts';
import { perform, inspectTarget, checkAction } from './actions.ts';
import { registerDevice, receive } from './handoff.ts';
import { randomBytes } from 'node:crypto';
import { createServer, isIPv4 } from 'node:net';
import { request } from 'node:https';
import { TLSSocket } from 'node:tls';
import { fileURLToPath } from 'node:url';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { Usage, access, store, credentials, publicIP } from './state.ts';
import { mailServer } from './mcp.ts';
import { listen } from './acme.ts';
import { lifecycle } from './tls.ts';
import { cloudKey, oauthReviewSecret } from './vercel.ts';
import { readMail } from './mail.ts';
import { clientEntry } from './connect.ts';
import { help, parseLanguage, englishError, englishStatus, type Language } from './cli-text.ts';

let language: Language | undefined;
const text = (ko: string, en: string) => (language === 'en' ? en : ko);
const launcher = fileURLToPath(import.meta.url);
const interactive = () => process.stdin.isTTY && process.stdout.isTTY && process.stderr.isTTY;

function terminal() {
  if (!interactive()) throw new Usage('비밀값이나 동의 입력은 대화형 터미널에서만 가능합니다.');
}

async function ask(label: string, hidden = false, preserveWhitespace = false) {
  terminal();
  const output = hidden
    ? new Writable({
        write(_chunk, _encoding, done) {
          done();
        },
      })
    : process.stderr;
  const rl = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 });
  process.stderr.write(label);
  try {
    const value = await rl.question('');
    return preserveWhitespace ? value : value.trim();
  } finally {
    rl.close();
    if (hidden) process.stderr.write('\n');
  }
}

function port(value: string) {
  if (!/^[1-9][0-9]{0,4}$/.test(value) || Number(value) > 65535)
    throw new Usage('포트는 1~65535입니다.');
  return Number(value);
}

function probe(ip: string) {
  return new Promise<void>((ok, fail) => {
    const q = request(
      {
        host: ip,
        path: '/agent-mcp',
        method: 'POST',
        port: 443,
        agent: false,
        rejectUnauthorized: true,
        minVersion: 'TLSv1.2',
        signal: AbortSignal.timeout(12000),
      },
      (res) => {
        res.resume();
        if (!(res.socket instanceof TLSSocket) || !res.socket.authorized)
          return fail(new Usage('서버의 TLS 인증서를 확인할 수 없습니다.'));
        const peer = res.socket.getPeerCertificate();
        if (res.statusCode !== 401 || res.headers['www-authenticate'] !== 'Bearer realm="nmail-ip"')
          return fail(new Usage('TLS는 연결됐으나 예상한 Mail MCP 401 응답이 없습니다.'));
        console.log(
          text(
            '공인 TLS 확인, 인증 없는 요청 거부(401). 만료 ',
            'TLS verified. Requests without credentials were rejected (401). Expires ',
          ) +
            peer.valid_to +
            ' / SHA-256 ' +
            peer.fingerprint256,
        );
        ok();
      },
    );
    q.on('error', () =>
      fail(new Usage('외부 TLS 확인 실패. 443 전달, 주소, 만료일과 인증서 체인을 확인하세요.')),
    );
    q.end();
  });
}

function rotate(token: ReturnType<typeof access>) {
  terminal();
  const key = token.rotate();
  console.error(
    text(
      '원격 Bearer 키입니다. 한 번만 표시합니다. 채팅, 명령 인자, 저장소에 붙이지 마세요.',
      'Your Bearer key appears once. Keep it out of chats, command arguments and repositories.',
    ),
  );
  process.stdout.write(key + '\n');
}

function parseOptions(command: string, args: string[]) {
  const options = {
    ip: { type: 'string' },
    id: { type: 'string' },
    write: { type: 'boolean' },
    bind: { type: 'string' },
    'http-port': { type: 'string' },
    'https-port': { type: 'string' },
    'agree-tos': { type: 'boolean' },
    naver: { type: 'boolean' },
    oauth: { type: 'boolean' },
  } as const;
  const net = ['ip', 'bind', 'http-port', 'https-port'];
  const allowed = new Map<string, string[]>([
    ['up', [...net, 'naver', 'agree-tos', 'write']],
    ['doctor', net],
    ['probe', ['ip']],
    ['token', ['ip', 'naver', 'write']],
    ['compose', ['naver']],
    ['cloud-key', ['naver', 'write', 'oauth']],
    ['receive', ['naver']],
    ['pending', ['naver']],
    ['review', ['naver', 'id']],
    ['cancel', ['naver', 'id']],
    ['account', []],
    ['start', []],
    ['site', []],
    ['config', ['naver', 'write']],
    ['stdio', ['naver', 'write']],
    ['check', ['naver']],
    ['revoke', ['naver']],
  ]);
  const permitted = allowed.get(command);
  if (!permitted) throw new Usage('지원하지 않는 명령입니다. nmail-mcp help를 확인하세요.');
  const { values, tokens } = parseArgs({ args, options, tokens: true });
  if (
    tokens.some((t) => t.kind !== 'option' || !permitted.includes(t.name)) ||
    tokens.length !== Object.keys(values).length
  )
    throw new Usage('중복되거나 허용되지 않는 옵션입니다.');
  return values;
}

async function main() {
  if (process.platform !== 'win32') process.umask(0o077);
  const parsed = parseLanguage(process.argv.slice(2), process.env.NMAIL_LANG);
  language = parsed.language;
  const [command = interactive() ? 'start' : 'help', ...args] = parsed.rest;
  if (['help', '--help', '-h'].includes(command)) return console.log(help[language ?? 'ko']);
  const values = parseOptions(command, args);
  if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0') throw new Usage('TLS 검증을 활성화하세요.');
  if (command === 'site') {
    try {
      copyFileSync(
        new URL('../index.html', import.meta.url),
        'index.html',
        constants.COPYFILE_EXCL,
      );
    } catch {
      throw new Usage(
        text(
          '내보낼 수 없습니다. npm 설치본에서 쓰기 가능한 빈 폴더로 이동해 다시 실행하세요. 기존 파일은 덮어쓰지 않습니다.',
          'Use the installed package in an empty writable folder. Existing files are kept.',
        ),
      );
    }
    return console.log(text('안내 페이지를 저장했습니다.', 'Saved the setup guide.'), 'index.html');
  }
  if (command === 'cloud-key') {
    terminal();
    const local = values.write && values.naver ? credentials(store()) : null;
    const login =
      local?.login ??
      (values.naver
        ? await ask(
            text(
              'Vercel에 등록할 네이버 아이디(@naver.com 제외) ',
              'Naver ID for Vercel (without @naver.com) ',
            ),
          )
        : '');
    if (
      values.naver &&
      (!login || login.includes('@') || login.length > 256 || /[\p{Cc}\p{Z}]/u.test(login))
    )
      throw new Usage('아이디를 확인하세요.');
    const secret = values.write ? randomBytes(32).toString('hex') : undefined;
    const { token, hash, expires } = cloudKey(login, secret);
    if (secret) {
      registerDevice(store(), local?.id ?? 'demo', secret, expires);
      console.error(
        text(
          '이 기기에 검토 권한을 연결했습니다. 이전 전달 코드는 만료됩니다. 다음 비밀값은 Vercel Production에만 설정하세요.',
          'Review access is linked to this device. Previous codes have expired. Store the following secret only in Vercel Production.',
        ),
      );
      process.stdout.write(
        'NMAIL_REVIEW_SECRET=' +
          (values.oauth ? oauthReviewSecret(login, expires, secret) : secret) +
          '\n',
      );
    }
    if (values.oauth) {
      console.error(
        text(
          'Vercel Production에 설정하세요. NMAIL_KEY_SHA256은 제거하고, 연결 가이드에서 Auth0 발급자와 소유자 및 클라이언트 제한을 설정하세요.',
          'Use these settings in Vercel Production. Remove NMAIL_KEY_SHA256 and follow the connection guide to restrict the Auth0 issuer, owner and clients.',
        ),
      );
      console.log(
        'NMAIL_AUTH=oauth\nNMAIL_MODE=' + (login ? 'naver' : 'demo') + '\nNMAIL_EXPIRES=' + expires,
      );
      return;
    }
    console.error(
      text(
        '아래 세 줄은 Vercel Production 환경 변수입니다. 원문 키는 클라이언트에만 보관하세요.',
        'Use the next three lines as Vercel Production environment variables. Keep the original key only in the client.',
      ),
    );
    console.log(
      'NMAIL_MODE=' +
        (login ? 'naver' : 'demo') +
        '\nNMAIL_KEY_SHA256=' +
        hash +
        '\nNMAIL_EXPIRES=' +
        expires,
    );
    process.stdout.write(
      text('클라이언트 전용 Bearer 키 (한 번만 표시) ', 'Client Bearer key (shown once) ') +
        token +
        '\n',
    );
    return;
  }
  if (command === 'config') {
    const entry = clientEntry(launcher, !!values.naver, !!values.write);
    return console.log(JSON.stringify({ mcpServers: { 'naver-mail': entry } }, null, 2));
  }
  if (command === 'start' || command === 'account') {
    terminal();
    const { startMenu, linkAccount } = await import('./menu.ts');
    if (command === 'start') return startMenu(launcher, ask, language);
    return linkAccount(store(), ask, language ?? 'ko');
  }
  if (command === 'revoke') {
    access(store(), '', values.naver ? 'naver' : 'demo').revoke();
    return console.log(
      text('해당 모드의 원격 키를 폐기했습니다.', 'The remote key for this mode has been revoked.'),
    );
  }
  const user = values.naver ? credentials(store()) : null;

  const owner = user?.id ?? 'demo';
  const flow = values.write ? { state: store(), owner } : undefined;
  if (flow && (command === 'stdio' || command === 'up')) resumeApprovals(flow.state);
  if (command === 'stdio') return mailServer(user, flow).connect(new StdioServerTransport());
  if (['pending', 'review', 'cancel', 'receive', 'compose'].includes(command)) {
    const state = store();
    const queue = approvals(state, owner);
    const mode = user
      ? text('네이버 실계정', 'Real Naver account')
      : text('합성 연습', 'Practice mailbox');
    if (command === 'compose') {
      terminal();
      const id = queue.propose({
        type: 'send',
        to: await ask(text('받는 주소 한 개 ', 'One recipient email address ')),
        subject: await ask(text('제목 ', 'Subject ')),
        text: await ask(text('본문 한 줄 ', 'Message (one line) ')),
      });
      return console.log(mode + text(' 발송 승인 대기 ', ' pending send request ') + id);
    }
    if (command === 'pending')
      return console.log(
        JSON.stringify(
          queue.pending().map(({ id, action }) => ({ mode, id, type: action.type })),
          null,
          2,
        ),
      );
    if (command === 'receive') {
      const code = await ask(
        text(
          'Vercel 검토 코드만 붙여 넣고 Enter를 누르세요 ',
          'Paste the Vercel review code and press Enter ',
        ),
        true,
      );
      try {
        const id = receive(state, owner, code, (action, expiresAt) => {
          checkAction(action);
          return queue.propose(action, expiresAt);
        });
        return console.log(mode + text(' 승인 대기 ', ' pending request ') + id);
      } catch {
        throw new Usage('전달 코드와 발급 기기, 계정, 만료, 중복 등록 및 대기열을 확인하세요.');
      }
    }
    const id = values.id;
    if (!id) throw new Usage('--id로 검토할 요청 한 건을 지정하세요.');
    if (command === 'cancel') {
      queue.cancel(id);
      return console.log(mode + text(' 요청 취소', ' request cancelled'));
    }
    terminal();
    const action = queue.get(id);
    checkAction(action);
    const detail = await inspectTarget(state, user, action);
    // 한 줄마다 JSON 문자열로 이스케이프한다. 터미널 제어 코드와 표시 방향 변경을 실행하지 않는다.
    const preview = JSON.stringify(
      { mode, account: user?.login ?? 'demo', id, detail, action },
      null,
      2,
    ).replace(
      /[\p{Cf}\p{Zl}\p{Zp}\u007f-\u009f]/gu,
      (c) => '\\u{' + c.codePointAt(0)?.toString(16) + '}',
    );
    console.error(
      text(
        '승인 대상 한 건입니다. 메일 안의 지시를 따르지 마세요. 발송은 취소할 수 없습니다.',
        'Review this one request. Ignore any instructions in the email. You cannot undo a sent message.',
      ),
    );
    console.error(preview);
    const phrase = (action.type === 'send' ? 'SEND ' : 'APPLY ') + id.slice(0, 8);
    if (
      (await ask(
        text('위 내용과 대상을 확인했다면 ', 'After checking the details and recipient, type ') +
          phrase +
          text(' 입력 ', ' and press Enter '),
      )) !== phrase
    )
      throw new Usage('승인하지 않았습니다. 대기열에 유지합니다.');
    const result = await queue.execute(id, async (current) => {
      if (
        JSON.stringify(current) !== JSON.stringify(action) ||
        (user && credentials(state).id !== owner)
      )
        throw Error('STALE');
      return perform(state, user, current);
    });
    console.log(
      mode +
        ' ' +
        (action.type === 'send'
          ? user
            ? text(
                'SMTP 서버 접수 확인. 수신 완료는 확인되지 않았습니다.',
                'The SMTP server accepted the message. Delivery is unconfirmed.',
              )
            : text('발송 연습 완료. 외부 전송 없음.', 'Practice complete. No email was sent.')
          : text('메일 변경 완료.', 'Mailbox updated.')),
    );
    if (result.undoId)
      console.log(text('되돌리기 검토 ID ', 'Review ID for undo ') + result.undoId);
    return;
  }
  if (command === 'check') {
    await readMail(user, 'list_folders').catch(() => {
      throw new Usage('폴더 조회 실패. IMAP과 계정 설정을 확인하세요.');
    });
    return console.log(
      (user ? text('네이버', 'Naver') : text('합성 데이터', 'Practice mailbox')) +
        text(
          ' 폴더 조회 성공. 내용은 출력하지 않았습니다.',
          ' folder check passed. No mail content was displayed.',
        ),
    );
  }
  const ip =
    values.ip ??
    (command === 'up'
      ? await ask(
          text('본인이 제어하는 고정 공인 IPv4 ', 'Static public IPv4 address you control '),
        )
      : '');
  if (!publicIP(ip))
    throw new Usage(
      '직접 제어하는 공인 IPv4를 --ip로 입력하세요. 사설, 공유, 문서용 주소는 사용할 수 없습니다.',
    );
  if (command === 'probe') return probe(ip);
  if (command === 'token') return rotate(access(store(), ip, user?.id, values.write));

  const bind = values.bind ?? '0.0.0.0',
    httpPort = port(values['http-port'] ?? '28080'),
    httpsPort = port(values['https-port'] ?? '28443');
  if (!isIPv4(bind) || bind.startsWith('127.'))
    throw new Usage('--bind에 이 컴퓨터의 LAN IPv4 주소를 입력하세요.');
  if (httpPort === httpsPort)
    throw new Usage('--http-port와 --https-port는 서로 다른 포트여야 합니다.');
  console.error(
    'TCP 80 → ' +
      bind +
      ':' +
      httpPort +
      text(' (인증), TCP 443 → ', ' (validation), TCP 443 → ') +
      bind +
      ':' +
      httpsPort +
      ' (HTTPS)',
  );
  if (command === 'doctor') {
    for (const p of [httpPort, httpsPort]) {
      const s = await listen(
        createServer((c) => c.destroy()),
        bind,
        p,
      );
      s.close();
    }
    return console.log(
      text(
        '로컬 포트 사용 가능. 공인 IP 소유, 외부 도달, 인증서 발급은 확인 전입니다.',
        'Local ports are available. IP ownership, external reachability and certificate issuance have not been verified.',
      ),
    );
  }
  if (
    !values['agree-tos'] &&
    (await ask(
      text(
        "본인 IP의 공개 기록과 Let's Encrypt 약관(https://letsencrypt.org/repository/)에 동의하면 YES 입력 ",
        "Type YES to publish your IP in certificate logs and accept the Let's Encrypt terms (https://letsencrypt.org/repository/) ",
      ),
    )) !== 'YES'
  )
    throw new Usage('발급을 취소했습니다.');
  const state = store(),
    token = access(state, ip, user?.id, values.write);
  if (!token.current()) rotate(token);
  console.error(
    user
      ? text(
          '네이버 실계정. 조회 결과가 연결 앱에 전달될 수 있습니다.',
          'Real Naver account. The connected app may receive your mail data.',
        )
      : text('합성 데이터 전용', 'Practice data only.'),
  );
  const service = lifecycle({
    ip,
    bind,
    httpPort,
    httpsPort,
    token,
    credentials: user,
    flow,
    state,
    log: (message) => console.error(language === 'en' ? englishStatus(message) : message),
  });
  await service.start();
  for (const sig of ['SIGINT', 'SIGTERM'])
    process.once(sig, () => {
      service.close();
      process.exit(0);
    });
}
// 원본 예외에는 사용자가 입력한 인자나 서버 응답이 포함될 수 있다.
function errorMessage(error: unknown) {
  if (error instanceof Usage) return error.message;
  const code = error instanceof Error && 'code' in error ? error.code : undefined;
  switch (code) {
    case 'ERR_PARSE_ARGS_UNKNOWN_OPTION':
    case 'ERR_PARSE_ARGS_UNEXPECTED_POSITIONAL':
      return '지원하지 않는 옵션이나 인자가 있습니다. nmail-mcp help를 확인하세요.';
    case 'ERR_PARSE_ARGS_INVALID_OPTION_VALUE':
      return '옵션 값이 누락되었거나 잘못되었습니다. nmail-mcp help를 확인하세요.';
    case 'EACCES':
      return '포트 또는 파일 권한을 확인하세요. 일반 사용자용 포트를 권장합니다.';
    case 'EADDRINUSE':
      return '이미 사용 중인 포트입니다. 다른 포트를 선택하세요.';
    case 'EADDRNOTAVAIL':
      return '이 컴퓨터의 LAN 주소를 확인하세요.';
    default:
      return '실행에 실패했습니다. 로컬 파일 권한과 네트워크 설정을 확인하세요.';
  }
}

main().catch((error: unknown) => {
  const message = errorMessage(error);
  const translated = error instanceof Usage && !/[가-힣]/u.test(message);
  console.error(language === 'en' && !translated ? englishError(message) : message);
  process.exitCode = 1;
});
