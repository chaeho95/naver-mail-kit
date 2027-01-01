import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
const probe = "process.on('exit', () => console.error(JSON.stringify(process.resourceUsage())))";
const cases = [
  { args: ['help', '--lang', 'en'], samples: [] },
  { args: ['config', '--write'], samples: [] },
];

function measure(args) {
  const start = performance.now();
  const child = spawnSync(
    process.execPath,
    ['--import=data:text/javascript,' + encodeURIComponent(probe), cli, ...args],
    {
      encoding: 'utf8',
      timeout: 10000,
      env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot },
    },
  );
  const elapsed = performance.now() - start;
  assert.equal(child.status, 0, 'CLI command failed');
  if (args[0] === 'help') assert.match(child.stdout, /nmail-mcp start/u);
  else {
    const server = JSON.parse(child.stdout).mcpServers['naver-mail'];
    assert.deepEqual(server.args, [cli, 'stdio', '--write']);
    assert.equal(server.enabledTools.length, 7);
  }
  const { userCPUTime, systemCPUTime, maxRSS } = JSON.parse(child.stderr.trim().split('\n').at(-1));
  return { elapsed, cpu: (userCPUTime + systemCPUTime) / 1000, rss: maxRSS / 1024 };
}

function percentile(samples, key, fraction) {
  const values = samples.map((row) => row[key]).sort((a, b) => a - b);
  return Number(values[Math.ceil(values.length * fraction) - 1].toFixed(2));
}

// New process per measurement, warmed filesystem. Timings are for comparison only.
for (let i = 0; i < 22; i++) {
  for (const item of i % 2 ? cases.toReversed() : cases) {
    const sample = measure(item.args);
    if (i >= 2) item.samples.push(sample);
  }
}
console.log(
  JSON.stringify(
    {
      node: process.version,
      platform: process.platform,
      arch: process.arch,
      results: cases.map(({ args, samples }) => ({
        command: args.join(' '),
        runs: samples.length,
        medianMs: percentile(samples, 'elapsed', 0.5),
        p95Ms: percentile(samples, 'elapsed', 0.95),
        medianCpuMs: percentile(samples, 'cpu', 0.5),
        medianPeakMiB: percentile(samples, 'rss', 0.5),
      })),
    },
    null,
    2,
  ),
);
