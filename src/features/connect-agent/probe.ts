import { spawn } from 'node:child_process';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { z } from 'zod';
import { serverInfo, readTools } from '../../shared/config/server-info.ts';
import { clientEntry } from './workspace.ts';

const version = '2025-11-25';
const response = z.strictObject({ jsonrpc: z.literal('2.0'), id: z.int(), result: z.unknown() });
const initialized = z.object({
  protocolVersion: z.literal(version),
  serverInfo: z.object({
    name: z.literal(serverInfo.name),
    version: z.literal(serverInfo.version),
  }),
  capabilities: z.object({ tools: z.object({}) }),
});
const listing = z.object({ tools: z.array(z.object({ name: z.string() })) });
const content = z.object({
  isError: z.literal(false).optional(),
  content: z.tuple([z.object({ type: z.literal('text'), text: z.string() })]),
});
const sample = z.object({
  mode: z.literal('demo'),
  folders: z.array(z.object({ name: z.string() })),
});

async function probe(launcher: string, home: string, timeout: number) {
  // Use the same local entry as the setup menu but never pass the user's environment or mailbox.
  const { command, args, enabledTools } = clientEntry(launcher, false, true);
  const child = spawn(command, args, {
    cwd: home,
    env:
      process.platform === 'win32'
        ? {
            USERPROFILE: home,
            HOME: home,
            TMP: home,
            TEMP: home,
            SystemRoot: process.env.SystemRoot,
          }
        : { HOME: home, TMPDIR: home },
    stdio: ['pipe', 'pipe', 'ignore'],
    timeout,
    killSignal: 'SIGKILL',
  });
  const stopped = new Promise<void>((resolve) => child.once('close', () => resolve()));
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
  const replies = lines[Symbol.asyncIterator]();
  const stop = () => {
    lines.close();
    child.stdin.destroy();
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
  };
  child.once('error', stop);
  child.stdin.once('error', stop);
  lines.once('error', stop);
  function send(method: string, params: object, id?: number) {
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  }
  async function request(id: number, method: string, params: object) {
    send(method, params, id);
    const line = await replies.next();
    if (line.done) throw Error();
    const reply = response.parse(JSON.parse(line.value));
    if (reply.id !== id) throw Error();
    return reply.result;
  }
  try {
    initialized.parse(
      await request(1, 'initialize', {
        protocolVersion: version,
        capabilities: {},
        clientInfo: { name: 'nmail-local-check', version: '1.0.0' },
      }),
    );
    send('notifications/initialized', {});
    const { tools } = listing.parse(await request(2, 'tools/list', {}));
    const names = tools.map((tool) => tool.name).sort();
    if (names.length !== enabledTools.length || !names.every((name, i) => name === enabledTools[i]))
      return false;
    const result = content.parse(
      await request(3, 'tools/call', { name: readTools.folders, arguments: {} }),
    );
    const inbox = sample.parse(JSON.parse(result.content[0].text));
    return inbox.folders.some((folder) => folder.name === 'INBOX');
  } finally {
    stop();
    await stopped;
  }
}

export async function checkLocal(
  launcher: string,
  timeout = process.platform === 'win32' ? 30000 : 10000,
): Promise<boolean> {
  try {
    const home = await mkdtemp(join(tmpdir(), 'nmail-probe-'));
    try {
      // macOS may resolve a temporary directory through a symlink when setting cwd.
      return await probe(launcher, await realpath(home), timeout);
    } finally {
      await rm(home, { recursive: true, force: true });
    }
  } catch {
    // Child output and parse errors may contain private data. Report only pass or fail.
    return false;
  }
}
