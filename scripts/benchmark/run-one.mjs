#!/usr/bin/env node
/**
 * Benchmark one ZinTrust start mode (Node or Wrangler/Workers).
 *
 * Runs against the freshly installed app at /opt/homebrew/var/www/Sites/benchmark
 * using its project-local CLI (node_modules/.bin/zin, @zintrust/core 4.4.0).
 *
 * Usage: node scripts/benchmark/run-one.mjs node|wg [port] [durationSeconds]
 *
 * Optional env:
 *   ZIN_BENCH_RUN_TAG       suffix for output filenames (for repeated runs)
 *   ZIN_BENCH_PRODUCTION=1  pass `--mode production` to the CLI
 *   ZIN_BENCH_RATE_LIMIT_MAX  rate limit used by both control and patched runs
 *   ZIN_BENCH_PATH_B=1      temporarily apply the §5.2/§5.4 security-off profile
 *                           (CSRF/rate-limit/headers/CORS off + log reductions).
 *                           Benchmark-only; restored after every run.
 *
 * Outputs (in tmp/benchmark/):
 *   <mode><tag>-result.json  structured results (snapshots + autocannon summary)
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
const runTag = process.env.ZIN_BENCH_RUN_TAG ?? '';
const outDir = path.join(root, 'tmp', 'benchmark');
const csvPath = path.join(outDir, `${mode}${runTag}-snapshots.csv`);
const resultPath = path.join(outDir, `${mode}${runTag}-result.json`);
const logPath = path.join(outDir, `${mode}${runTag}-server.log`);
const url = `http://127.0.0.1:${port}${benchPath}`;

// Benchmark-only PATH B profile (§5.2 / §5.4 of ZINTRUST_OPTIMIZATION.md).
// These are all existing framework flags; this harness applies them as a
// temporary patch for isolated load testing. Never used for real deployments.
const PATH_B_FLAGS = {
  CSRF_ENABLED: 'false',
  RATE_LIMIT_ENABLED: 'false',
  HELMET_ENABLED: 'false',
  HSTS_ENABLED: 'false',
  XSS_ENABLED: 'false',
  CSP_ENABLED: 'false',
  CORS_ENABLED: 'false',
  LOG_HTTP_REQUEST: 'false',
  DISABLE_LOGGING: 'true',
  LOG_TO_FILE: 'false',
  STARTUP_HEALTH_CHECKS: 'false',
  STARTUP_CHECK_DB: 'false',
  STARTUP_CHECK_CACHE: 'false',
  STARTUP_VALIDATE_SECRETS: 'false',
  STARTUP_REQUIRE_ENV: 'false',
  DEV_ERROR_PAGES: 'false',
  METRICS_ENABLED: 'false',
  OTEL_ENABLED: 'false',
  TRACE_ENABLED: 'false',
  WORKER_ENABLED: 'false',
  SCHEDULES_ENABLED: 'false',
  CACHE_DRIVER: 'memory',
  MAX_BODY_SIZE: '262144',
  MAX_JSON_SIZE: '131072',
};
const applyPathB = process.env.ZIN_BENCH_PATH_B === '1';
const profile = applyPathB ? PATH_B_FLAGS : {};

// Apply a set of KEY=VALUE overrides to dotenv text: replace an existing key
// in place, or append it when absent.
const withEnvOverrides = (text, overrides) => {
  let out = text;
  for (const [key, value] of Object.entries(overrides)) {
    const pattern = new RegExp(`^${key}=.*$`, 'm');
    out = pattern.test(out)
      ? out.replace(pattern, `${key}=${value}`)
      : `${out.trimEnd()}\n${key}=${value}\n`;
  }
  return out;
};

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
  // Wrangler dev loads the app's own .env/.zintrust.json rather than the
  // parent env, so patch those files for Workers runs and restore them below.
  const appEnvPath = path.join(appDir, '.env');
  const appCfgPath = path.join(appDir, '.zintrust.json');
  const originalAppEnv = fs.readFileSync(appEnvPath, 'utf8');
  const originalAppCfg = fs.readFileSync(appCfgPath, 'utf8');
  if (mode === 'wg') {
    const overrides = {
      ...profile,
      RATE_LIMIT_MAX_REQUESTS: '100000000',
      LOG_LEVEL: 'error',
    };
    const cacheFlag = process.env.ZINTRUST_ENV_CACHE;
    if (cacheFlag !== undefined) overrides.ZINTRUST_ENV_CACHE = cacheFlag;
    fs.writeFileSync(appEnvPath, withEnvOverrides(originalAppEnv, overrides));
    const cfg = JSON.parse(originalAppCfg);
    const sharedEnv = cfg.cloudflare?.shared_env;
    if (Array.isArray(sharedEnv)) {
      for (const key of [
        ...Object.keys(overrides),
        'RATE_LIMIT_MAX_REQUESTS',
        'LOG_LEVEL',
        'LOG_HTTP_REQUEST',
        'RATE_LIMIT_ENABLED',
        'ZINTRUST_ENV_CACHE',
      ]) {
        if (!sharedEnv.includes(key)) sharedEnv.push(key);
      }
      fs.writeFileSync(appCfgPath, `${JSON.stringify(cfg, null, 2)}\n`);
    }
  }

  try {
  const env = {
    ...process.env,
    // The demo app ships a 100 req/min global limiter; raise it so the load test
    // measures routing/handler throughput instead of 429 responses.
    RATE_LIMIT_MAX_REQUESTS: process.env.ZIN_BENCH_RATE_LIMIT_MAX ?? '100000000',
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
    // PATH B profile wins over the defaults above when opted in.
    ...profile,
  };

  const before = await snapshot(`${mode}-before-start`);

  const productionArgs = process.env.ZIN_BENCH_PRODUCTION === '1' ? ['--mode', 'production'] : [];
  const args = mode === 'wg'
    ? ['s', '-p', String(port), '--wg']
    : ['s', '-p', String(port), '--no-watch', ...productionArgs];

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
  } finally {
    fs.writeFileSync(appEnvPath, originalAppEnv);
    fs.writeFileSync(appCfgPath, originalAppCfg);
  }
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
