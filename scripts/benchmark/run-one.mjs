#!/usr/bin/env node
/**
 * Benchmark one ZinTrust start mode (Node or Wrangler/Workers).
 *
 * Runs against the freshly installed app at /opt/homebrew/var/www/Sites/benchmark
 * using its project-local CLI (node_modules/.bin/zin, @zintrust/core 4.4.0).
 *
 * Usage: node scripts/benchmark/run-one.mjs node|wg [port] [durationSeconds]
 *
 * Outputs (in tmp/benchmark/):
 *   <mode>-result.json      structured results (snapshots + autocannon summary)
 *   <mode>-server.log       server stdout/stderr
 *   <mode>-snapshots.csv    resource snapshots
 */

import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.cwd());
const appDir = path.join(root, 'ZinTrust');
const mode = process.argv[2] === 'wg' ? 'wg' : 'node';
const port = Number.parseInt(process.argv[3] ?? (mode === 'wg' ? '5546' : '5545'), 10);
const duration = Number.parseInt(process.argv[4] ?? '15', 10);
const benchPath = process.env.ZIN_BENCH_PATH ?? '/';
const outDir = path.join(root, 'tmp', 'benchmark');
const csvPath = path.join(outDir, `${mode}-snapshots.csv`);
const resultPath = path.join(outDir, `${mode}-result.json`);
const logPath = path.join(outDir, `${mode}-server.log`);
const url = `http://127.0.0.1:${port}${benchPath}`;

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(csvPath, '', { flag: 'a' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const run = (cmd, args, opts = {}) =>
  new Promise((resolve) => {
    const child = spawn(cmd, args, {
      cwd: root,
      env: opts.env ?? process.env,
      detached: opts.detached ?? false,
      stdio: opts.stdio ?? ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout?.on('data', (d) => (stdout += d));
    child.stderr?.on('data', (d) => (stderr += d));
    child.on('close', (code, signal) => resolve({ code, signal, stdout, stderr, pid: child.pid }));
    return child;
  });

const snapshot = (label, pids = []) => {
  const result = spawn('/bin/zsh', [path.join(root, 'scripts/benchmark/snapshot.sh'), label, ...pids.map(String)], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  result.stdout.on('data', (d) => (out += d));
  return new Promise((resolve) => {
    result.on('close', () => {
      const row = out.trim();
      if (row) fs.appendFileSync(csvPath, `${row}\n`);
      const cols = row.split(',');
      resolve({
        label,
        at: cols[1] ?? null,
        cpuUserPct: Number(cols[2]),
        cpuSysPct: Number(cols[3]),
        cpuIdlePct: Number(cols[4]),
        memUsedMb: Number(cols[5]),
        memFreeMb: Number(cols[6]),
        load1: Number(cols[7]),
        procRssMb: Number(cols[8]),
        procCpuPct: Number(cols[9]),
      });
    });
  });
};

const groupPids = (pgid) => {
  try {
    const out = execFileSync('/bin/ps', ['-Ao', 'pid=,pgid='], { encoding: 'utf8' });
    return out
      .split('\n')
      .map((line) => line.trim().split(/\s+/))
      .filter(([_pid, g]) => Number(g) === pgid)
      .map(([pid]) => Number(pid));
  } catch {
    return [];
  }
};

const waitForHealth = async (timeoutMs = 180_000) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
      if (res.ok) return true;
    } catch {
      // not ready
    }
    await sleep(1000);
  }
  return false;
};

const main = async () => {
  const env = {
    ...process.env,
    // The demo app ships a 100 req/min global limiter; raise it so the load test
    // measures routing/handler throughput instead of 429 responses.
    RATE_LIMIT_MAX_REQUESTS: '100000000',
    RATE_LIMIT_WINDOW_MS: '60000',
    // The fresh app defaults to HOST=localhost, which binds IPv6-only on macOS.
    HOST: '127.0.0.1',
    // Per-request INFO logs are disabled so the test measures request handling,
    // not synchronous log I/O (the demo app defaults to LOG_LEVEL=debug).
    LOG_LEVEL: 'error',
    LOG_HTTP_REQUEST: process.env.ZIN_BENCH_LOG_HTTP_REQUEST ?? 'true',
    DB_LOG_LEVEL: 'error',
    // Workers/Miniflare has no Redis queue plugin; use the built-in in-memory
    // driver for both modes so the two runs are configured identically.
    QUEUE_DRIVER: 'sync',
  };

  const before = await snapshot(`${mode}-before-start`);

  const args = mode === 'wg'
    ? ['s', '-p', String(port), '--wg']
    : ['s', '-p', String(port), '--no-watch'];

  const logFd = fs.openSync(logPath, 'w');
  const child = spawn(path.join(appDir, 'node_modules/.bin/zin'), args, {
    cwd: appDir,
    env,
    detached: true,
    stdio: ['ignore', logFd, logFd],
  });
  const pgid = child.pid;
  fs.closeSync(logFd);

  const ready = await waitForHealth();
  const pids = groupPids(pgid);
  const afterStart = await snapshot(`${mode}-after-start`, pids);

  let warmup = null;
  let bench = null;
  let during = [];

  if (ready) {
    const warmupCmd = await run('npx', [
      '-y', 'autocannon@9.0.0', '-c', '20', '-w', '2', '-d', '5', '-j', url,
    ]);
    try { warmup = JSON.parse(warmupCmd.stdout.trim()); } catch { /* ignore */ }

    const sampler = setInterval(async () => {
      try { during.push(await snapshot(`${mode}-during-load`, groupPids(pgid))); } catch { /* ignore */ }
    }, 3000);

    const benchCmd = await run('npx', [
      '-y', 'autocannon@9.0.0', '-c', '50', '-w', '4', '-d', String(duration), '-j', url,
    ], { env });
    clearInterval(sampler);
    try { bench = JSON.parse(benchCmd.stdout.trim()); } catch { /* ignore */ }
    if (!bench) bench = { parseError: benchCmd.stderr, stdout: benchCmd.stdout };
  }

  const afterLoad = await snapshot(`${mode}-after-load`, groupPids(pgid));

  try { process.kill(-pgid, 'SIGTERM'); } catch { try { child.kill('SIGTERM'); } catch { /* empty */ } }
  await sleep(3000);
  try { process.kill(-pgid, 'SIGKILL'); } catch { /* empty */ }
  const afterStop = await snapshot(`${mode}-after-stop`);

  const result = {
    mode,
    port,
    url,
    command: `./node_modules/.bin/zin ${args.join(' ')} (cwd: ZinTrust)`,
    ready,
    startedAt: before.at,
    serverPids: pids,
    snapshots: { before, afterStart, during, afterLoad, afterStop },
    warmup: warmup && summarize(warmup),
    benchmark: bench && summarize(bench),
    rawBenchmark: bench && {
      requests: bench.requests,
      latency: bench.latency,
      throughput: bench.throughput,
      non2xx: bench.non2xx,
      statusCodeStats: bench.statusCodeStats,
      errors: bench.errors,
      timeouts: bench.timeouts,
      duration: bench.duration,
      connections: bench.connections,
      workers: bench.workers,
    },
  };
  fs.writeFileSync(resultPath, `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify({ mode, ready, reqPerSec: result.benchmark?.requestsPerSecond ?? null, resultPath }, null, 2));
};

function summarize(bench) {
  if (!bench?.requests) return null;
  return {
    requestsPerSecond: Number(bench.requests.average.toFixed(2)),
    totalRequests: bench.requests.total,
    avgLatencyMs: Number(bench.latency.average.toFixed(3)),
    p50LatencyMs: Number(bench.latency.p50.toFixed(3)),
    p99LatencyMs: Number(bench.latency.p99.toFixed(3)),
    maxLatencyMs: Number(bench.latency.max.toFixed(3)),
    throughputMbPerSec: Number((bench.throughput.average / 1048576).toFixed(2)),
    non2xx: bench.non2xx,
    errors: bench.errors,
    timeouts: bench.timeouts,
    connections: bench.connections,
    workers: bench.workers,
    durationSec: bench.duration,
  };
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
