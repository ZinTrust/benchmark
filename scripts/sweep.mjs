#!/usr/bin/env node
/**
 * Attribute Node-mode request cost to each global middleware by disabling
 * one at a time. Restores config/middleware.ts in a finally block.
 * Usage: node scripts/benchmark/sweep.mjs [durationSeconds]
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const root = path.resolve(process.cwd());
const app = path.join(root, 'ZinTrust');
const configPath = path.join(app, 'config/middleware.ts');
const duration = process.argv[2] ?? '5';
const original = fs.readFileSync(configPath, 'utf8');
const keys = ['control', 'log', 'error', 'security', 'rateLimit', 'csrf', 'sanitizeBody', 'bodyParsing'];
const suiteTag = process.env.ZIN_BENCH_SUITE_TAG ?? '';

const makeConfig = (key) => `import type { MiddlewaresType } from '@zintrust/core';
const noop = async (_req: unknown, _res: unknown, next: () => Promise<void>): Promise<void> => { await next(); };
export default {
  skipPaths: [],
  fillRateLimit: { windowMs: 60000, maxRequests: 5, message: 'limited' },
  authRateLimit: { windowMs: 60000, maxRequests: 4, message: 'limited' },
  userMutationRateLimit: { windowMs: 60000, maxRequests: 20, message: 'limited' },
  responders: {},
  global: [],
  route: { ${key}: noop },
} as unknown as MiddlewaresType;
`;

const run = (args, env) => new Promise((resolve) => {
  const child = spawn(process.execPath, args, { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  let err = '';
  child.stdout.on('data', (d) => (out += d));
  child.stderr.on('data', (d) => (err += d));
  child.on('close', (code) => resolve({ code, out, err }));
});

try {
  for (const key of keys) {
    fs.writeFileSync(configPath, makeConfig(key));
    const runTag = `${suiteTag}-sweep-${key}`;
    const env = {
      ...process.env,
      ZIN_BENCH_RUN_TAG: runTag,
      ZIN_BENCH_LOG_HTTP_REQUEST: 'true',
      // Keep the control and every attribution run on the same limiter config.
      ZIN_BENCH_RATE_LIMIT_MAX: process.env.ZIN_BENCH_RATE_LIMIT_MAX ?? '100000000',
    };
    const r = await run(['scripts/benchmark/run-one.mjs', 'node', '5545', duration], env);
    let summary = null;
    try {
      const data = JSON.parse(fs.readFileSync(path.join(root, `tmp/benchmark/node${runTag}-result.json`), 'utf8'));
      summary = data.benchmark;
      fs.copyFileSync(
        path.join(root, `tmp/benchmark/node${runTag}-result.json`),
        path.join(root, `tmp/benchmark/${suiteTag}sweep-${key}-result.json`)
      );
    } catch { /* ignore */ }
    console.log(JSON.stringify({ key, code: r.code, rps: summary?.requestsPerSecond ?? null, err: r.err.slice(0, 200) }));
  }
} finally {
  fs.writeFileSync(configPath, original);
  console.log('config/middleware.ts restored');
}
