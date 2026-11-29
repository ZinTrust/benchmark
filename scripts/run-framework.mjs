#!/usr/bin/env node
/**
 * Benchmark one minimal framework app (Express, hapi, Restify, Koa, Fastify).
 *
 * Usage: node scripts/benchmark/run-framework.mjs <name> [durationSeconds]
 * Config: scripts/benchmark/frameworks.json
 * Output: tmp/benchmark/<name>-result.json, <name>-server.log, <name>-snapshots.csv
 */

import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.cwd());
const name = process.argv[2];
const duration = Number.parseInt(process.argv[3] ?? '15', 10);
const config = JSON.parse(fs.readFileSync(path.join(root, 'scripts/benchmark/frameworks.json'), 'utf8'))[name];
if (!config) {
  console.error(`Unknown framework "${name}". Known: ${Object.keys(config ?? {}).join(', ')}`);
  const all = JSON.parse(fs.readFileSync(path.join(root, 'scripts/benchmark/frameworks.json'), 'utf8'));
  console.error(`Known: ${Object.keys(all).join(', ')}`);
  process.exit(1);
}

const outDir = path.join(root, 'tmp', 'benchmark');
const csvPath = path.join(outDir, `${name}-snapshots.csv`);
const resultPath = path.join(outDir, `${name}-result.json`);
const logPath = path.join(outDir, `${name}-server.log`);
const url = `http://127.0.0.1:${config.port}${config.path ?? '/'}`;
fs.mkdirSync(outDir, { recursive: true });
fs.appendFileSync(csvPath, '');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const run = (cmd, args, opts = {}) => new Promise((resolve) => {
  const child = spawn(cmd, args, {
    cwd: opts.cwd ?? root,
    env: opts.env ?? process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stdout = '';
  let stderr = '';
  child.stdout?.on('data', (d) => (stdout += d));
  child.stderr?.on('data', (d) => (stderr += d));
  child.on('close', (code, signal) => resolve({ code, signal, stdout, stderr }));
});

const snapshot = (label, pids = []) => new Promise((resolve) => {
  const child = spawn('/bin/zsh', [
    path.join(root, 'scripts/benchmark/snapshot.sh'), label, ...pids.map(String),
  ], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  child.stdout.on('data', (d) => (out += d));
  child.on('close', () => {
    const row = out.trim();
    if (row) fs.appendFileSync(csvPath, `${row}\n`);
    const c = row.split(',');
    resolve({
      label, at: c[1] ?? null,
      cpuUserPct: Number(c[2]), cpuSysPct: Number(c[3]), cpuIdlePct: Number(c[4]),
      memUsedMb: Number(c[5]), memFreeMb: Number(c[6]), load1: Number(c[7]),
      procRssMb: Number(c[8]), procCpuPct: Number(c[9]),
    });
  });
});

const groupPids = (pgid) => {
  try {
    return execFileSync('/bin/ps', ['-Ao', 'pid=,pgid='], { encoding: 'utf8' })
      .split('\n')
      .map((l) => l.trim().split(/\s+/))
      .filter(([, g]) => Number(g) === pgid)
      .map(([pid]) => Number(pid));
  } catch { return []; }
};

const waitForHealth = async (timeoutMs = 60_000) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
      if (res.ok) return true;
    } catch { /* not ready */ }
    await sleep(300);
  }
  return false;
};

const summarize = (b) => b?.requests ? {
  requestsPerSecond: Number(b.requests.average.toFixed(2)),
  totalRequests: b.requests.total,
  avgLatencyMs: Number(b.latency.average.toFixed(3)),
  p50LatencyMs: Number(b.latency.p50.toFixed(3)),
  p99LatencyMs: Number(b.latency.p99.toFixed(3)),
  maxLatencyMs: Number(b.latency.max.toFixed(3)),
  throughputMbPerSec: Number((b.throughput.average / 1048576).toFixed(2)),
  non2xx: b.non2xx, errors: b.errors, timeouts: b.timeouts,
  connections: b.connections, workers: b.workers, durationSec: b.duration,
} : null;

const main = async () => {
  const cwd = path.join(root, config.cwd);
  const args = (config.args ?? []).map((a) => a.replace('{port}', String(config.port)));
  const env = { ...process.env, PORT: String(config.port), HOST: '127.0.0.1' };
  const before = await snapshot(`${name}-before-start`);

  const logFd = fs.openSync(logPath, 'w');
  const child = spawn(config.command, args, {
    cwd,
    env,
    detached: true,
    stdio: ['ignore', logFd, logFd],
  });
  const pgid = child.pid;
  fs.closeSync(logFd);

  const ready = await waitForHealth();
  const pids = groupPids(pgid);
  const afterStart = await snapshot(`${name}-after-start`, pids);

  let warmup = null;
  let bench = null;
  const during = [];
  if (ready) {
    const w = await run('npx', ['-y', 'autocannon@9.0.0', '-c', '20', '-w', '2', '-d', '5', '-j', url]);
    try { warmup = summarize(JSON.parse(w.stdout.trim())); } catch { /* ignore */ }

    const sampler = setInterval(async () => {
      try { during.push(await snapshot(`${name}-during-load`, groupPids(pgid))); } catch { /* ignore */ }
    }, 3000);

    const b = await run('npx', ['-y', 'autocannon@9.0.0', '-c', '50', '-w', '4', '-d', String(duration), '-j', url], { env });
    clearInterval(sampler);
    try { bench = JSON.parse(b.stdout.trim()); } catch { bench = { parseError: b.stderr, stdout: b.stdout }; }
  }

  const afterLoad = await snapshot(`${name}-after-load`, groupPids(pgid));
  try { process.kill(-pgid, 'SIGTERM'); } catch { try { child.kill('SIGTERM'); } catch {} }
  await sleep(1500);
  try { process.kill(-pgid, 'SIGKILL'); } catch {}
  const afterStop = await snapshot(`${name}-after-stop`);

  const result = {
    mode: name,
    port: config.port,
    url,
    command: `${config.command} ${args.join(' ')} (cwd: ${config.cwd})`,
    ready,
    snapshots: { before, afterStart, during, afterLoad, afterStop },
    warmup,
    benchmark: summarize(bench),
    rawBenchmark: bench && {
      statusCodeStats: bench.statusCodeStats, non2xx: bench.non2xx,
      errors: bench.errors, timeouts: bench.timeouts,
    },
  };
  fs.writeFileSync(resultPath, `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify({ name, ready, reqPerSec: result.benchmark?.requestsPerSecond ?? null, resultPath }));
};

main().catch((e) => { console.error(e); process.exitCode = 1; });
