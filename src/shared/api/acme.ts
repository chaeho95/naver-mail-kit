import acme from 'acme-client';
import { X509Certificate, createPrivateKey } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { Server } from 'node:net';
import { createServer as tlsServer, connect } from 'node:tls';

export type Pair = { cert: string; key: string };
type IssueOptions = {
  ip: string;
  accountKey: string | Buffer;
  directoryUrl: string;
  bind: string;
  httpPort: number;
};

acme.axios.defaults.timeout = 15000;
acme.axios.defaults.maxRedirects = 0;

export async function listen<T extends Server>(server: T, bind: string, port: number): Promise<T> {
  server.listen({ host: bind, port, exclusive: true });
  await once(server, 'listening');
  return server;
}

async function prove(
  client: acme.Client,
  auth: acme.Authorization,
  ip: string,
  bind: string,
  port: number,
): Promise<void> {
  if (auth.identifier.type !== 'ip' || auth.identifier.value !== ip) throw Error('IDENTIFIER');
  if (auth.status === 'valid') return;
  const challenge = auth.challenges.find((c) => c.type === 'http-01');
  if (!challenge || !/^[A-Za-z0-9_-]{22,256}$/.test(challenge.token)) throw Error('CHALLENGE');
  const answer = await client.getChallengeKeyAuthorization(challenge);
  const path = '/.well-known/acme-challenge/' + challenge.token;
  const server = createServer({ requestTimeout: 8000, headersTimeout: 5000 }, (req, res) => {
    res.setHeader('Connection', 'close');
    res.setHeader('Cache-Control', 'no-store');
    if (
      req.method !== 'GET' ||
      req.url !== path ||
      req.headersDistinct.host?.length !== 1 ||
      (req.headers.host !== ip && req.headers.host !== ip + ':80')
    )
      return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': 'application/octet-stream' }).end(answer);
  });
  server.maxConnections = 64;
  await listen(server, bind, port);
  try {
    await client.completeChallenge(challenge);
    await client.waitForValidStatus(auth);
  } finally {
    server.close();
    server.closeAllConnections();
  }
}

// 자동 모드는 식별자를 DNS로 고정하므로 주문과 CSR 양쪽에 IP 형식을 지정한다.
export async function issue({
  ip,
  accountKey,
  directoryUrl,
  bind,
  httpPort,
}: IssueOptions): Promise<Pair> {
  const client = new acme.Client({ directoryUrl, accountKey });
  await client.createAccount({ termsOfServiceAgreed: true });
  // acme-client 5의 RFC 8555 타입에는 인증서 프로필 확장이 없다.
  const request = {
    identifiers: [{ type: 'ip', value: ip }],
    profile: 'shortlived',
  };
  const order = await client.createOrder(request);
  if ('profile' in order && order.profile !== request.profile) throw Error('PROFILE');
  const auths = await client.getAuthorizations(order);
  const [auth] = auths;
  if (auths.length !== 1 || !auth) throw Error('AUTH_COUNT');
  await prove(client, auth, ip, bind, httpPort);
  await client.waitForValidStatus(order);
  const [key, csr] = await acme.crypto.createCsr(
    { altNames: [ip] },
    await acme.crypto.createPrivateEcdsaKey(),
  );
  const cert = await client.getCertificate(await client.finalizeOrder(order, csr));
  return { key: key.toString(), cert };
}

export function inspect(pair: Pair, ip: string, now = Date.now()) {
  const leaf = new X509Certificate(pair.cert);
  const end = leaf.validToDate.getTime(),
    start = leaf.validFromDate.getTime();
  if (
    leaf.ca ||
    !leaf.checkIP(ip) ||
    !leaf.checkPrivateKey(createPrivateKey(pair.key)) ||
    !(start <= now && now < end) ||
    end - start > 7 * 86400000
  )
    throw Error('CERT_INVALID');
  return { end, renewAt: Math.floor((start + end) / 2) };
}

// 실제 서비스 포트를 열기 전에 새 체인으로 루프백에서 신뢰 검사를 수행한다.
export async function verifyChain(pair: Pair, ip: string, ca?: string): Promise<void> {
  const check = tlsServer({ cert: pair.cert, key: pair.key, minVersion: 'TLSv1.2' }, (s) =>
    s.end(),
  );
  await listen(check, '127.0.0.1', 0);
  try {
    const address = check.address();
    if (!address || typeof address === 'string') throw Error('TLS_ADDRESS');
    const socket = connect({
      host: '127.0.0.1',
      port: address.port,
      ca,
      rejectUnauthorized: true,
      checkServerIdentity: (_host, cert) =>
        new X509Certificate(cert.raw).checkIP(ip) ? undefined : Error('CERT_IP'),
    });
    try {
      socket.setTimeout(5000, () => socket.destroy(Error('TLS_TIMEOUT')));
      await once(socket, 'secureConnect');
    } finally {
      socket.destroy();
    }
  } finally {
    check.close();
  }
}
