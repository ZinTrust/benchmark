#!/usr/bin/env node
/**
 * Run a benchmark command several times with equal configuration and report
 * mean/min/max/standard deviation.
 *
 * Usage:
 *   node scripts/benchmark/run-repeat.mjs <label> <repeats> <script> [args...]
 *
 * Example:
 *   node scripts/benchmark/run-repeat.mjs safe-cache 3 scripts/benchmark/run-one.mjs node 5545 5
 *
 * Each invocation receives ZIN_BENCH_RUN_TAG="-<label>-<index>" so raw results
 * are never overwritten. Summary: tmp/benchmark/repeat-<label>.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const root = path.resolve(process.cwd());
const label = process.argv[2];
const repeats = Number.parseInt(process.argv[3] ?? '3', 10);
const command = process.argv.slice(4);

if (!label || command.length === 0) {
  console.error('usage: run-repeat.mjs <label> <repeats> <script> [args...]');
  process.exit(1);
}

const mode = command.find((arg) => arg === 'node' || arg === 'wg') ?? 'node';
const outDir = path.join(root, 'tmp', 'benchmark');
const runs = [];

for (let index = 1; index <= repeats; index++) {
  const runTag = `-${label}-${index}`;
  const env = { ...process.env, ZIN_BENCH_RUN_TAG: runTag };
  const code = await new Promise((resolve) => {
    const child = spawn(process.execPath, command, { cwd: root, env, stdio: 'inherit' });
    child.on('close', resolve);
  });
  const resultPath = path.join(outDir, `${mode}${runTag}-result.json`);
  let summary = null;
  try {
    const raw = JSON.parse(fs.readFileSync(resultPath, 'utf8'));
    summary = {
      requestsPerSecond: raw.benchmark?.requestsPerSecond ?? null,
      avgLatencyMs: raw.benchmark?.avgLatencyMs ?? null,
      p99LatencyMs: raw.benchmark?.p99LatencyMs ?? null,
      non2xx: raw.benchmark?.non2xx ?? null,
      durationSec: raw.rawBenchmark?.duration ?? null,
    };
  } catch {
    summary = null;
  }
  runs.push({ index, code, resultPath, ...summary });
  console.log(JSON.stringify({ label, index, code, ...summary }));
}

const values = runs
  .map((run) => run.requestsPerSecond)
  .filter((value) => typeof value === 'number' && Number.isFinite(value));
const mean = values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : null;
const variance =
  mean !== null && values.length > 1
    ? values.reduce((total, value) => total + (value - mean) ** 2, 0) / (values.length - 1)
    : null;

const report = {
  label,
  repeats,
  command,
  meanRequestsPerSecond: mean === null ? null : Number(mean.toFixed(2)),
  stdDevRequestsPerSecond: variance === null ? null : Number(Math.sqrt(variance).toFixed(2)),
  minRequestsPerSecond: values.length > 0 ? Math.min(...values) : null,
  maxRequestsPerSecond: values.length > 0 ? Math.max(...values) : null,
  runs,
};
const reportPath = path.join(outDir, `repeat-${label}.json`);
fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({ reportPath, mean: report.meanRequestsPerSecond, stdDev: report.stdDevRequestsPerSecond }));
