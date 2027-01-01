import { request } from 'node:https';
import { isIPv4, createServer } from 'node:net';
import { TLSSocket } from 'node:tls';
import { access, store } from '../../features/local-mail/index.ts';
import { listen } from '../../shared/api/acme.ts';
import { publicIP } from '../../shared/lib/public-ip.ts';
import { Usage } from '../../shared/lib/usage.ts';
import { lifecycle } from '../tls/lifecycle.ts';
import { type Language, englishStatus } from './messages.ts';
import type { Text, Options, LocalUser } from './options.ts';
import { terminal, ask } from './terminal.ts';

function port(value: string) {
  if (!/^[1-9][0-9]{0,4}$/.test(value) || Number(value) > 65535)
    throw new Usage('포트는 1~65535입니다.');
  return Number(value);
}

function probe(ip: string, text: Text) {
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

function rotate(token: ReturnType<typeof access>, text: Text) {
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

export async function serve(
  command: string,
  values: Options,
  user: LocalUser,
  flow: { state: ReturnType<typeof store>; owner: string } | undefined,
  language: Language | undefined,
  text: Text,
) {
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
  if (command === 'probe') return probe(ip, text);
  if (command === 'token') return rotate(access(store(), ip, user?.id, values.write), text);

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
  if (!token.current()) rotate(token, text);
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
