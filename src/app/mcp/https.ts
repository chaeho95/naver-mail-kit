import { NodeStreamableHTTPServerTransport } from '@modelcontextprotocol/node';
import { SUPPORTED_PROTOCOL_VERSIONS } from '@modelcontextprotocol/server';
import { createServer } from 'node:https';
import type { Credentials } from '../../entities/mailbox/index.ts';
import { mailServer } from './server.ts';
import type { Workflow } from './tools.ts';

const MAX = 16384;
export function secureServer({
  pair,
  ip,
  token,
  credentials,
  flow,
  validUntil,
}: {
  pair: { key?: string; cert?: string };
  ip: string;
  token: { accepts(header: unknown): boolean };
  credentials: Credentials;
  flow?: Workflow | undefined;
  validUntil: () => number;
}) {
  let active = 0,
    window = -1,
    count = 0;
  const server = createServer(
    {
      key: pair.key,
      cert: pair.cert,
      minVersion: 'TLSv1.2',
      handshakeTimeout: 8000,
      headersTimeout: 6000,
      requestTimeout: 12000,
      keepAliveTimeout: 3000,
      maxHeaderSize: 8192,
    },
    (req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      function deny(status: number) {
        if (res.headersSent) {
          if (!res.writableEnded) res.destroy();
          return;
        }
        res.setHeader('Connection', 'close');
        res.writeHead(status).end();
      }
      async function handle() {
        if (Date.now() >= validUntil()) return deny(503);
        const h = req.headers,
          distinct = req.headersDistinct;
        for (const name of [
          'host',
          'authorization',
          'origin',
          'content-type',
          'mcp-protocol-version',
        ])
          if ((distinct[name]?.length ?? 0) > 1) return deny(400);
        if (![ip, ip + ':443'].includes(h.host ?? '')) return deny(400);
        if (h.origin !== undefined && h.origin !== 'https://' + ip) return deny(403);
        if (req.url !== '/agent-mcp') return deny(404);
        const minute = Math.floor(Date.now() / 60000);
        if (window !== minute) {
          window = minute;
          count = 0;
        }
        if (++count > 240) return deny(429);
        if (!token.accepts(h.authorization)) {
          res.setHeader('WWW-Authenticate', 'Bearer realm="nmail-ip"');
          return deny(401);
        }
        if (req.method !== 'POST') {
          res.setHeader('Allow', 'POST');
          return deny(405);
        }
        if (
          h['mcp-session-id'] !== undefined ||
          (h['mcp-protocol-version'] !== undefined &&
            (typeof h['mcp-protocol-version'] !== 'string' ||
              !SUPPORTED_PROTOCOL_VERSIONS.includes(h['mcp-protocol-version'])))
        )
          return deny(400);
        if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(h['content-type'] ?? ''))
          return deny(415);
        const accept = h.accept?.split(',').map((s) => s.trim().toLowerCase());
        if (!accept?.includes('application/json') || !accept.includes('text/event-stream'))
          return deny(406);
        if (Number(h['content-length']) > MAX) return deny(413);
        if (active >= 4) return deny(429);
        active++;
        try {
          let size = 0;
          const chunks: Buffer[] = [];
          for await (const part of req.iterator({ destroyOnReturn: false })) {
            if (!Buffer.isBuffer(part)) return deny(400);
            size += part.length;
            if (size > MAX) return deny(413);
            chunks.push(part);
          }
          let value: unknown;
          try {
            value = JSON.parse(
              new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)),
            );
          } catch {
            return deny(400);
          }
          if (
            !value ||
            typeof value !== 'object' ||
            !('jsonrpc' in value) ||
            value.jsonrpc !== '2.0' ||
            !('method' in value) ||
            typeof value.method !== 'string'
          )
            return deny(400);
          if (!token.accepts(h.authorization) || Date.now() >= validUntil()) return deny(401);
          const mcp = mailServer(credentials, flow);
          const transport = new NodeStreamableHTTPServerTransport({
            sessionIdGenerator: undefined,
            enableJsonResponse: true,
          });
          try {
            await mcp.connect(transport);
            await transport.handleRequest(req, res, value);
          } finally {
            await mcp.close();
          }
        } finally {
          active--;
        }
      }
      const timeout = setTimeout(() => res.destroy(), 35000);
      res.once('close', () => clearTimeout(timeout));
      void handle().catch(() => deny(500));
    },
  );
  server.maxConnections = 64;
  server.maxRequestsPerSocket = 100;
  return server;
}
