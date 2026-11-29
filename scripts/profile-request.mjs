#!/usr/bin/env node
/**
 * Profile one request cycle end-to-end using the instrumented built core
 * (ZIN_REQUEST_PROFILE=1). Sends sequential GETs so the per-request ZINPROF
 * lines are easy to read, then aggregates every phase by median/min/max.
 *
 * Usage: node scripts/profile-request.mjs [port] [requests] [concurrency]
 */
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.cwd());
const appDir = path.join(root, 'ZinTrust');
const port = Number.parseInt(process.argv[2] ?? '5547', 10);
const count = Number.parseInt(process.argv[3] ?? '12', 10);
const concurrency = Number.parseInt(process.argv[4] ?? '1', 10);
const url = `http://127.0.0.1:${port}/`;
const logPath = path.join(root, 'tmp', 'benchmark', 'profile-request-server.log');
fs.mkdirSync(path.dirname(logPath), { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const env = {
  ...process.env,
  ZIN_REQUEST_PROFILE: '1',
  RATE_LIMIT_MAX_REQUESTS: '100000000',
  RATE_LIMIT_WINDOW_MS: '60000',
  HOST: '127.0.0.1',
  LOG_LEVEL: 'error',
  LOG_HTTP_REQUEST: 'false',
  DB_LOG_LEVEL: 'error',
  QUEUE_DRIVER: 'sync',
};

const waitForHealth = async (timeoutMs = 120_000) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
      if (res.ok) return true;
    } catch { /* not ready */ }
    await sleep(500);
  }
  return false;
};

const logFd = fs.openSync(logPath, 'w');
const child = spawn(path.join(appDir, 'node_modules/.bin/zin'),
  ['s', '-p', String(port), '--no-watch', '--mode', 'production'],
  { cwd: appDir, env, detached: true, stdio: ['ignore', logFd, logFd] });
const pgid = child.pid;
fs.closeSync(logFd);

let ready = false;
try {
  ready = await waitForHealth();
  if (!ready) throw new Error(`server not ready; see ${logPath}`);

  let next = 0;
  const worker = async () => {
    while (next < count) {
      const i = next++;
      const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
      if (!res.ok) throw new Error(`request ${i + 1} returned ${res.status}`);
      await res.arrayBuffer();
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, count) }, worker));
} finally {
  try { process.kill(-pgid, 'SIGTERM'); } catch { try { child.kill('SIGTERM'); } catch { /* empty */ } }
  await sleep(2000);
  try { process.kill(-pgid, 'SIGKILL'); } catch { /* empty */ }
}

const log = fs.readFileSync(logPath, 'utf8');
const lines = log.split('\n').filter((line) => line.startsWith('ZINPROF '));
const samples = [];
for (const line of lines) {
  try { samples.push(JSON.parse(line.slice('ZINPROF '.length))); } catch { /* ignore */ }
}
if (samples.length === 0) {
  console.error(`No ZINPROF lines found in ${logPath}`);
  process.exit(1);
}

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
const percentile = (values, p) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];
};
const stat = (values) => ({
  median: Number(median(values).toFixed(3)),
  p95: Number(percentile(values, 0.95).toFixed(3)),
  max: Number(Math.max(...values).toFixed(3)),
});

// Aggregate the gap timeline: for each label, the time since the previous mark.
const gapMap = new Map();
for (const s of samples) {
  for (const [label, ms] of s.timeline ?? []) {
    if (!gapMap.has(label)) gapMap.set(label, []);
    gapMap.get(label).push(ms);
  }
}
const totalMap = new Map();
for (const s of samples) {
  for (const [label, ms] of Object.entries(s.totals ?? {})) {
    if (!totalMap.has(label)) totalMap.set(label, []);
    totalMap.get(label).push(ms);
  }
}

const fmt = (n) => n.toFixed(3).padStart(9);
console.log(`Samples: ${samples.length} GETs, concurrency ${concurrency} (log: ${logPath})`);
const totalsAll = samples.map((s) => s.totalMs);
console.log(`Total request cycle: median ${fmt(median(totalsAll))} ms, p95 ${fmt(percentile(totalsAll, 0.95))} ms, max ${fmt(Math.max(...totalsAll))} ms`);
console.log('\n=== Per-stage totals (enter -> leave, includes nested work) ===');
console.log('stage'.padEnd(30) + 'median(ms)'.padStart(12) + 'p95(ms)'.padStart(12) + 'max(ms)'.padStart(12));
for (const [label, values] of [...totalMap.entries()].sort((a, b) => median(b[1]) - median(a[1]))) {
  const s = stat(values);
  console.log(label.padEnd(30) + String(s.median).padStart(12) + String(s.p95).padStart(12) + String(s.max).padStart(12));
}
console.log('\n=== Timeline gaps (self time since previous mark) ===');
console.log('phase'.padEnd(30) + 'median(ms)'.padStart(12) + 'p95(ms)'.padStart(12) + 'max(ms)'.padStart(12));
for (const [label, values] of [...gapMap.entries()].sort((a, b) => median(b[1]) - median(a[1]))) {
  const s = stat(values);
  console.log(label.padEnd(30) + String(s.median).padStart(12) + String(s.p95).padStart(12) + String(s.max).padStart(12));
}
console.log('\n=== First full timeline ===');
for (const [label, ms] of samples[0].timeline ?? []) {
  console.log(`${label.padEnd(34)} ${fmt(ms)} ms`);
}
