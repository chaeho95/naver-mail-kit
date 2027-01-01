import acme from 'acme-client';
import { X509Certificate } from 'node:crypto';
import { z } from 'zod';
import type { Credentials } from '../../entities/mailbox/index.ts';
import type { State, access } from '../../features/local-mail/index.ts';
import { type Pair, issue, verifyChain, inspect, listen } from '../../shared/api/acme.ts';
import { Usage } from '../../shared/lib/usage.ts';
import { secureServer } from '../mcp/https.ts';
import type { Workflow } from '../mcp/tools.ts';

const HOUR = 3600000;
const info = (pair: Pair) => new X509Certificate(pair.cert).fingerprint256;

type Options = {
  ip: string;
  bind: string;
  httpPort: number;
  httpsPort: number;
  state: State;
  token: ReturnType<typeof access>;
  credentials: Credentials;
  flow?: Workflow | undefined;
  log: (message: string) => void;
};
export function lifecycle(
  { ip, bind, httpPort, httpsPort, state, token, credentials, flow, log }: Options,
  { request = issue, verify = verifyChain, now = Date.now } = {},
) {
  const file = 'tls-' + ip + '.json';
  let pair: Pair | undefined,
    times: ReturnType<typeof inspect> | undefined,
    timer: NodeJS.Timeout | undefined,
    server: ReturnType<typeof secureServer> | undefined,
    busy = false,
    closed = false,
    retry = 0,
    failures = 0;
  async function obtain(stage: 'staging' | 'production') {
    const name = 'acme-' + stage + '.json';
    let accountKey = state.read(name);
    if (accountKey === undefined) {
      accountKey = (await acme.crypto.createPrivateEcdsaKey()).toString();
      state.save(name, accountKey);
    }
    if (typeof accountKey !== 'string') throw Error('ACME_ACCOUNT');
    log('인증서 요청 ' + stage + ' / HTTP-01 외부 80 → ' + httpPort);
    const next = await request({
      ip,
      accountKey,
      directoryUrl: acme.directory.letsencrypt[stage],
      bind,
      httpPort,
    });
    inspect(next, ip, now());
    return next;
  }

  async function refresh() {
    if (closed || busy) return;
    if (times && now() >= times.end) {
      log('인증서 만료로 서비스를 종료합니다. 네트워크를 복구한 뒤 다시 실행하세요.');
      close();
      return;
    }
    if (now() < retry || (times && now() < times.renewAt)) return;
    busy = true;
    try {
      if (!pair) await obtain('staging');
      if (closed) return;
      const candidate = await obtain('production');
      await verify(candidate, ip);
      if (closed) return;
      const nextTimes = inspect(candidate, ip, now());
      if (nextTimes.renewAt <= now()) throw Error('STALE_CERT');
      state.save(file, { key: candidate.key, cert: candidate.cert });
      server?.setSecureContext({ key: candidate.key, cert: candidate.cert, minVersion: 'TLSv1.2' });
      pair = candidate;
      times = nextTimes;
      failures = retry = 0;
      log(
        '검증한 TLS 인증서 SHA-256 ' + info(pair) + ' / 만료 ' + new Date(times.end).toISOString(),
      );
    } catch (error) {
      if (!pair || !times || now() >= times.end) {
        close();
        if (error instanceof Error && 'code' in error && error.code === 'EADDRINUSE')
          throw new Usage('인증 포트가 이미 사용 중입니다.');
        throw new Usage(
          '인증서 발급 또는 검증 실패. 외부 TCP 80 연결, IP 소유, 방화벽, 시스템 시각과 발급 한도를 확인하세요.',
        );
      }
      const delay = Math.min(6, 2 ** failures++);
      retry = now() + delay * HOUR;
      log(
        '갱신 실패. 이전 인증서를 유지하고 ' +
          delay +
          '시간 후 재시도합니다. 만료 ' +
          new Date(times.end).toISOString(),
      );
    } finally {
      busy = false;
    }
  }
  function close() {
    closed = true;
    clearInterval(timer);
    server?.close();
    server?.closeAllConnections();
  }
  async function start() {
    if (server || closed || busy) throw Error('ALREADY_STARTED');
    // 같은 서비스 포트를 선점한다. 인증서가 준비될 때까지 TLS 연결은 성립하지 않는다.
    server = secureServer({
      pair: {},
      ip,
      token,
      credentials,
      flow,
      validUntil: () => times?.end ?? 0,
    });
    try {
      await listen(server, bind, httpsPort);
      const saved = z
        .strictObject({ key: z.string(), cert: z.string() })
        .optional()
        .parse(state.read(file));
      if (saved && new X509Certificate(saved.cert).validToDate.getTime() > now()) {
        const checked = inspect(saved, ip, now());
        await verify(saved, ip);
        server.setSecureContext({ key: saved.key, cert: saved.cert, minVersion: 'TLSv1.2' });
        pair = saved;
        times = checked;
      }
      await refresh();
      if (!pair || !times || closed) throw Error('NO_CERT');
      timer = setInterval(() => {
        void refresh().catch(() => {
          close();
          log('TLS 적용 중단. 다시 실행하세요.');
        });
      }, 5 * 60000);
      log('HTTPS 대기 중 https://' + ip + '/agent-mcp / 만료 ' + new Date(times.end).toISOString());
      log('다른 회선에서 probe로 443과 다음 지문을 대조하세요. SHA-256 ' + info(pair));
      return server;
    } catch (e) {
      close();
      throw e;
    }
  }
  return { start, close, refresh };
}
