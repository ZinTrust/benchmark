#!/usr/bin/env node
/**
 * Build the full benchmark report:
 *   - published vs measured requests/sec for all stacks
 *   - per-stack request statistics and resource snapshots
 *   - per-stack component / middleware inventory (from components.json)
 *
 * Usage: node scripts/benchmark/build-report.mjs
 * Output: benchmark-report.html
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const root = path.resolve(process.cwd());
const dataDir = path.join(root, 'tmp', 'benchmark');
const out = path.join(root, 'benchmark-report.html');

const stacks = [
  { key: 'express', label: 'Express.js', published: 14200, color: '#38bdf8' },
  { key: 'hapi', label: 'hapi', published: 42284, color: '#f472b6' },
  { key: 'restify', label: 'Restify', published: 50363, color: '#fb923c' },
  { key: 'koa', label: 'Koa', published: 54272, color: '#4ade80' },
  { key: 'fastify', label: 'Fastify', published: 77193, color: '#facc15' },
  { key: 'zintrust', label: 'ZinTrust — zin s (Node)', published: null, color: '#a78bfa' },
  { key: 'zintrust-wg', label: 'ZinTrust — zin s --wg (Workers)', published: null, color: '#c084fc' },
];

const load = (key) => {
  const p = path.join(dataDir, `${key}-result.json`);
  if (!fs.existsSync(p)) return null;
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; }
};

const componentsPath = path.join(root, 'scripts/benchmark/components.json');
const components = fs.existsSync(componentsPath)
  ? JSON.parse(fs.readFileSync(componentsPath, 'utf8'))
  : {};

const results = Object.fromEntries(stacks.map((s) => [s.key, load(s.key)]));
const maxRps = Math.max(
  ...stacks.map((s) => s.published ?? 0),
  ...stacks.map((s) => results[s.key]?.benchmark?.requestsPerSecond ?? 0),
  1
);
const fmt = (n, d = 0) => typeof n === 'number'
  ? n.toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d })
  : '—';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const delta = (measured, published) => {
  if (!measured || !published) return '—';
  const pct = ((measured - published) / published) * 100;
  return `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
};

const bar = (s) => {
  const r = results[s.key];
  const rows = [];
  if (s.published) rows.push({ label: `${s.label} (published)`, rps: s.published, color: '#64748b' });
  if (r?.benchmark) rows.push({ label: `${s.label} (measured)`, rps: r.benchmark.requestsPerSecond, color: s.color });
  return rows.map((x) => `
      <div class="bar-row">
        <div class="bar-label">${esc(x.label)}</div>
        <div class="bar-track"><div class="bar-fill" style="width:${(x.rps / maxRps) * 100}%;background:${x.color}"></div></div>
        <div class="bar-value">${fmt(x.rps, x.label.includes('measured') ? 2 : 0)} req/s</div>
      </div>`).join('');
};

const summaryRows = stacks.map((s) => {
  const r = results[s.key];
  const b = r?.benchmark;
  return `<tr>
    <td><span class="dot" style="background:${s.color}"></span>${esc(s.label)}</td>
    <td>${fmt(s.published)}</td>
    <td><strong>${fmt(b?.requestsPerSecond, 2)}</strong></td>
    <td class="${b && s.published && b.requestsPerSecond > s.published ? 'pos' : ''}">${delta(b?.requestsPerSecond, s.published)}</td>
    <td>${b ? `${b.avgLatencyMs} ms` : '—'}</td>
    <td>${b ? `${b.p99LatencyMs} ms` : '—'}</td>
    <td>${b ? `${b.non2xx} / ${b.errors}` : '—'}</td>
  </tr>`;
}).join('');

const statTable = (s, r) => {
  const b = r?.benchmark;
  if (!b) return `<p class="warn">No result — see <code>tmp/benchmark/${s.key}-server.log</code>.</p>`;
  return `<table class="small">
    <tbody>
      <tr><td>Requests / sec</td><td><strong>${fmt(b.requestsPerSecond, 2)}</strong></td><td>Avg latency</td><td>${b.avgLatencyMs} ms</td></tr>
      <tr><td>Total requests</td><td>${fmt(b.totalRequests)}</td><td>p50 / p99</td><td>${b.p50LatencyMs} / ${b.p99LatencyMs} ms</td></tr>
      <tr><td>Throughput</td><td>${b.throughputMbPerSec} MB/s</td><td>Max latency</td><td>${b.maxLatencyMs} ms</td></tr>
      <tr><td>Non-2xx / errors / timeouts</td><td>${b.non2xx} / ${b.errors} / ${b.timeouts}</td><td>Conn / workers / duration</td><td>${b.connections} / ${b.workers} / ${b.durationSec}s</td></tr>
      <tr><td>Command</td><td colspan="3"><code>${esc(r.command)}</code></td></tr>
    </tbody>
  </table>`;
};

const badgeClass = (state) => {
  const s = state.toLowerCase();
  if (/^(enabled|on|active)/.test(s)) return 'enabled';
  if (/absent|disabled|skipped|^off/.test(s)) return 'disabled';
  if (/available|built-in|partial|no router|available \(off\)/.test(s)) return 'built-in';
  return 'neutral';
};

const componentTable = (s) => {
  const rows = components[s.key];
  if (!Array.isArray(rows) || rows.length === 0) return '<p class="warn">Component inventory unavailable.</p>';
  return `<table class="small components">
    <thead><tr><th style="width:24%">Component</th><th style="width:16%">Default state</th><th>What is loaded / evidence</th></tr></thead>
    <tbody>${rows.map((row) => `<tr><td>${esc(row.component)}</td><td><span class="badge ${badgeClass(row.state)}">${esc(row.state)}</span></td><td>${esc(row.detail)}</td></tr>`).join('')}</tbody>
  </table>`;
};

const resourceRows = stacks.map((s) => {
  const r = results[s.key];
  const before = r?.snapshots?.before;
  const after = r?.snapshots?.afterStart;
  const load = r?.snapshots?.afterLoad;
  const used = (x) => x ? (100 - x.cpuIdlePct).toFixed(2) : '—';
  return `<tr>
    <td>${esc(s.label)}</td>
    <td>${before ? `${used(before)}% / ${fmt(before.memUsedMb)} MB` : '—'}</td>
    <td>${after ? `${used(after)}% / ${fmt(after.memUsedMb)} MB` : '—'}</td>
    <td>${after ? `${fmt(after.procRssMb)} MB` : '—'}</td>
    <td>${load ? `${fmt(load.procRssMb)} MB` : '—'}</td>
    <td>${before ? before.load1 : '—'}</td>
  </tr>`;
}).join('');

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>ZinTrust vs Node frameworks — benchmark</title>
  <style>
    :root{--bg:#0b1020;--panel:#141b30;--line:#263250;--text:#e7ecf7;--muted:#94a3bd}
    *{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
    main{max-width:1120px;margin:0 auto;padding:32px 20px 64px}
    h1{font-size:27px;margin:0 0 6px}h2{font-size:20px;margin:38px 0 14px;border-bottom:1px solid var(--line);padding-bottom:8px}
    h3{font-size:17px;margin:30px 0 10px}.sub{color:var(--muted);margin-bottom:22px}
    table{width:100%;border-collapse:collapse;background:var(--panel);border:1px solid var(--line);border-radius:10px;overflow:hidden;font-size:14px;margin-bottom:18px}
    th,td{padding:9px 11px;text-align:left;border-bottom:1px solid var(--line)}th{color:var(--muted);font-weight:600;background:#101729}
    tr:last-child td{border-bottom:0}table.small{font-size:13px}table.small td{padding:7px 10px}
    table.small td:nth-child(odd){color:var(--muted);width:20%}
    code{color:#fbbf24;font-size:12px}.muted{color:var(--muted);font-size:12px}.warn{color:#fbbf24}
    .dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:8px}
    .pos{color:#4ade80}.neg{color:#fb7185}
    .bar-row{display:grid;grid-template-columns:260px 1fr 140px;align-items:center;gap:12px;margin:8px 0}
    .bar-label{font-size:13px}.bar-track{background:#101729;border:1px solid var(--line);border-radius:999px;height:18px;overflow:hidden}
    .bar-fill{height:100%;border-radius:999px}.bar-value{text-align:right;font-variant-numeric:tabular-nums;font-size:12px}
    .badge{display:inline-block;padding:2px 7px;border-radius:999px;font-size:11px;background:#334155;color:#cbd5e1}
    .badge.neutral{background:#334155}
    .badge.enabled,.badge.on,.badge.active,.badge.yes{background:#064e3b;color:#6ee7b7}
    .badge.disabled,.badge.off,.badge.no,.badge.absent{background:#4c1d24;color:#fda4af}
    .badge.built-in,.badge.available,.badge.partial,.badge.optional{background:#1e3a5f;color:#93c5fd}
    .note{background:#1a2238;border:1px solid var(--line);border-left:4px solid #fbbf24;padding:12px 16px;border-radius:8px;color:#cbd5e1}
    footer{margin-top:38px;color:var(--muted);font-size:12px}
  </style>
</head>
<body>
<main>
  <h1>Node HTTP framework benchmark — local measurements</h1>
  <div class="sub">Generated ${new Date().toISOString()} · Apple M1 Pro (10 cores, ${fmt(os.totalmem() / 1073741824)} GB) · macOS ${os.release()} · Node ${process.version} · all apps on 127.0.0.1, GET / · autocannon 50 connections / 4 workers, 5s warm-up, 10s measured</div>

  <h2>Requests per second — published vs measured</h2>
  ${stacks.map(bar).join('')}

  <h2>Summary</h2>
  <table>
    <thead><tr><th>Stack</th><th>Published req/s</th><th>Measured req/s</th><th>Δ vs published</th><th>Avg latency</th><th>p99</th><th>Non-2xx / errors</th></tr></thead>
    <tbody>${summaryRows}</tbody>
  </table>

  <h2>PC resources: before / after start</h2>
  <table>
    <thead><tr><th>Stack</th><th>System CPU used / RAM used (before)</th><th>System CPU used / RAM used (after start)</th><th>Server process RSS (idle)</th><th>Server RSS (after load)</th><th>Load avg (before)</th></tr></thead>
    <tbody>${resourceRows}</tbody>
  </table>

  <h2>Per-stack detail and component inventory</h2>
  ${stacks.map((s) => `
    <section>
      <h3>${esc(s.label)}</h3>
      ${statTable(s, results[s.key])}
      ${componentTable(s)}
    </section>`).join('')}

  <h2>Notes / caveats</h2>
  <div class="note">
    The published figures (Express 14,200 · hapi 42,284 · Restify 50,363 · Koa 54,272 · Fastify 77,193 req/s)
    are from an external benchmark on unknown hardware with bare hello-world routes; they provide reference context
    only. The measured figures here are single-run samples on one (busy) M1 Pro with no request-logging in the minimal
    apps. ZinTrust runs a complete scaffolded application — its boot sequence, middleware chain, plugin loader and
    background services are included in the measurement — so its numbers are not directly equivalent to the bare
    framework apps. Rate limiting and request logging were raised/disabled for both ZinTrust runs; Workers mode
    additionally required a small scaffold import fix and temporarily exposed env keys (see components table).
    The framework source repo remains at <code>/opt/homebrew/var/www/Sites/zintrust</code>; the app under test is
    <code>/opt/homebrew/var/www/Sites/benchmark/ZinTrust</code>.
  </div>
  <footer>Source: scripts/benchmark/ · raw data: tmp/benchmark/*-result.json, *-snapshots.csv · apps: ZinTrust/, express/, hapi/, restify/, koa/, fastify/</footer>
</main>
</body>
</html>
`;

fs.writeFileSync(out, html);
console.log(`Wrote ${out}`);
