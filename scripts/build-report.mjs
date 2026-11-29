#!/usr/bin/env node
/**
 * Build the full benchmark report:
 *   - published vs measured requests/sec for all stacks
 *   - per-stack request statistics and resource snapshots
 *   - per-stack component / middleware inventory (from components.json)
 *
 * Usage: node scripts/benchmark/build-report.mjs
 * Output: index.html
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const root = path.resolve(process.cwd());
const dataDir = path.join(root, 'tmp', 'benchmark');
const out = path.join(root, 'index.html');

const stacks = [
  { key: 'express', label: 'Express.js', published: 14200, color: '#38bdf8', mark: 'E', version: '5.3.0', site: 'https://expressjs.com' },
  { key: 'hapi', label: 'hapi', published: 42284, color: '#f472b6', mark: 'h', version: '18.1.0', site: 'https://hapi.dev' },
  { key: 'restify', label: 'Restify', published: 50363, color: '#fb923c', mark: 'R', version: '12.1.0', site: 'https://restify.com' },
  { key: 'koa', label: 'Koa', published: 54272, color: '#4ade80', mark: 'K', version: '3.3.0', site: 'https://koajs.com' },
  { key: 'fastify', label: 'Fastify', published: 77193, color: '#facc15', mark: 'F', version: '5.12.8', site: 'https://fastify.dev' },
  { key: 'nextjs', label: 'Next.js (App Router)', published: null, color: '#94a3b8', mark: 'N', version: '16.4.6', site: 'https://nextjs.org' },
  { key: 'zintrust-fastify-node', label: 'ZinTrust', cardLabel: 'ZinTrust', barLabel: 'ZinTrust · Node', published: null, color: '#c084fc', mark: 'Z', version: '4.4.1', site: 'https://zintrust.com', showCard: true },
  { key: 'zintrust-default-node', label: 'ZinTrust · Node· default', barLabel: 'ZinTrust · Node· default', published: null, color: '#a78bfa', mark: 'Z', version: '4.4.1', site: 'https://zintrust.com', showCard: false },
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

// Rank every list by the best measured result (highest req/s first) and
// express each stack as a multiple of ZinTrust · Node· default.
const rpsOf = (key) => results[key]?.benchmark?.requestsPerSecond ?? null;
stacks.sort((a, b) => (rpsOf(b.key) ?? 0) - (rpsOf(a.key) ?? 0));
const cardStacks = stacks.filter((s) => s.showCard !== false);

// Default-status matrix: feature names down the first column, stack names
// across the first row. The state of each cell is derived from components.json
// so the matrix stays consistent with the per-stack inventory below.
const FEATURES = [
  { name: 'HTTP server / routing', patterns: [/http server \/ router/i, /http router/i, /^router$/i] },
  { name: 'Request logging', patterns: [/request logging/i, /^logging$/i, /logging \/ metrics/i] },
  { name: 'Security headers', patterns: [/security headers/i, /security \/ cors/i] },
  { name: 'CORS', patterns: [/^cors/i, /cors \/ auth/i, /security \/ cors/i] },
  { name: 'CSRF', patterns: [/csrf/i] },
  { name: 'Rate limiting', patterns: [/rate limit/i, /throttl/i] },
  { name: 'Body parsing', patterns: [/body parsing/i, /body \/ query parsing/i, /body \/ upload parsing/i] },
  { name: 'File upload', patterns: [/upload/i] },
  { name: 'Validation', patterns: [/validation/i] },
  { name: 'Auth / sessions', patterns: [/auth/i, /session/i, /validation \/ auth/i, /cookies \/ session/i] },
  { name: 'Cookies', patterns: [/cookie/i] },
  { name: 'Serialization', patterns: [/serialization/i] },
  { name: 'Metrics / health', patterns: [/metrics/i, /health/i, /logging \/ metrics/i] },
  { name: 'Cache', patterns: [/^cache$/i, /^caching$/i] },
  { name: 'Plugin system', patterns: [/plugin/i] },
  { name: 'Hooks', patterns: [/hooks/i] },
  { name: 'Global middleware chain', patterns: [/middleware chain/i, /^middleware$/i, /middleware \/ plugin chains/i] },
  { name: 'Built-in routes', patterns: [/built-in routes/i] },
  { name: 'Boot registries', patterns: [/boot registries/i] },
  { name: 'Compression', patterns: [/compression/i] },
];

const PRIMARY_NAMES = [
  'Request logging', 'Security headers', 'CORS', 'CSRF',
  'Rate limiting', 'Validation', 'Auth / sessions', 'Cookies',
];
const primaryFeatures = FEATURES.filter((f) => PRIMARY_NAMES.includes(f.name));
const secondaryFeatures = FEATURES.filter((f) => !PRIMARY_NAMES.includes(f.name));

const matrixState = (state) => {
  const s = String(state ?? '').toLowerCase();
  if (/^(enabled\b|built-in\b|active\b|on\b)/.test(s)) return { cls: 'on', label: 'ENABLED' };
  if (/^(disabled|absent|empty|skipped|no router|none)/.test(s)) return { cls: 'off', label: 'DISABLED' };
  if (/^(available|partial|early-exit|lazy|minimal|moderate|light|one \()/.test(s)) return { cls: 'avail', label: 'AVAIL. (OFF)' };
  return { cls: 'neutral', label: '—' };
};

const findComponent = (key, feature) =>
  (components[key] ?? []).find((row) => feature.patterns.some((p) => p.test(row.component)));

// Metrics compared across stacks for the "wins" badges in the per-stack detail tables.
// "max" means a higher value wins, "min" means a lower value wins. Array values are
// compared lexicographically (used for p50/p99 and error triples).
const metrics = [
  { label: 'Requests / sec', pick: (b) => b.requestsPerSecond, best: 'max' },
  { label: 'Total requests', pick: (b) => b.totalRequests, best: 'max' },
  { label: 'Throughput', pick: (b) => b.throughputMbPerSec, best: 'max' },
  { label: 'Avg latency', pick: (b) => b.avgLatencyMs, best: 'min' },
  { label: 'p50 / p99', pick: (b) => [b.p50LatencyMs, b.p99LatencyMs], best: 'min' },
  { label: 'Max latency', pick: (b) => b.maxLatencyMs, best: 'min' },
  { label: 'Non-2xx / errors / timeouts', pick: (b) => [b.non2xx, b.errors, b.timeouts], best: 'min' },
];

const compare = (a, b) => {
  if (Array.isArray(a) && Array.isArray(b)) {
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      const c = compare(a[i], b[i]);
      if (c !== 0) return c;
    }
    return a.length - b.length;
  }
  return a - b;
};

const winsByStack = Object.fromEntries(stacks.map((s) => [s.key, new Set()]));
for (const metric of metrics) {
  const values = stacks
    .map((s) => ({ key: s.key, value: results[s.key]?.benchmark ? metric.pick(results[s.key].benchmark) : null }))
    .filter((x) => x.value !== null && x.value !== undefined);
  if (values.length === 0) continue;
  const direction = metric.best === 'max' ? -1 : 1;
  let best = values[0].value;
  for (const x of values) if (compare(x.value, best) * direction < 0) best = x.value;
  // A metric where every stack has the same value does not distinguish a winner.
  if (values.every((x) => compare(x.value, best) === 0)) continue;
  for (const x of values) {
    if (compare(x.value, best) === 0) winsByStack[x.key].add(metric.label);
  }
}
const winCount = (key) => winsByStack[key].size;
const winSummary = (key) => `🏆 ${winCount(key)} ${winCount(key) === 1 ? 'win' : 'wins'}`;
const winBadge = (key, label) => winsByStack[key].has(label) ? '<span class="badge win">🏆 WIN</span> ' : '';

const maxRps = Math.max(
  ...stacks.map((s) => s.published ?? 0),
  ...stacks.map((s) => results[s.key]?.benchmark?.requestsPerSecond ?? 0),
  1
);
const fmt = (n, d = 0) => typeof n === 'number'
  ? n.toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d })
  : '—';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const logoFg = (hex) => {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#1e293b' : '#ffffff';
};

const renderMatrix = (features) => stacks.map((s) => `<tr style="background:${s.color}1a">
    <td><span class="dot" style="background:${s.color}"></span>${esc(s.barLabel ?? s.label)}</td>
    <td class="matrix-rps"><strong>${fmt(results[s.key]?.benchmark?.requestsPerSecond)}</strong></td>
    ${features.map((f) => {
      const c = findComponent(s.key, f);
      if (!c) return `<td title="No entry in components.json for ${esc(s.label)} / ${esc(f.name)} — treat as unverified, not as proof of absence"><span class="mstate neutral">—</span></td>`;
      const st = matrixState(c.state);
      return `<td title="${esc(c.state)} — ${esc(c.detail)}"><span class="mstate ${st.cls}">${st.label}</span></td>`;
    }).join('')}
  </tr>`).join('');

const matrixTable = (features) => `<div class="matrix-wrap">
    <table class="matrix">
      <thead><tr><th>Framework (best first)</th><th>Measured req/s</th>${features.map((f) => `<th>${esc(f.name)}</th>`).join('')}</tr></thead>
      <tbody>${renderMatrix(features)}</tbody>
    </table>
  </div>`;

const pct = (value, max) => max > 0 ? (value / max) * 100 : 0;

const bar = (s) => {
  const b = results[s.key]?.benchmark;
  const measured = b?.requestsPerSecond ?? 0;
  const wins = winCount(s.key);
  const name = esc(s.barLabel ?? s.label);
  const winPrefix = wins > 0 ? `<span class="badge wins">🏆 ${wins} ${wins === 1 ? 'win' : 'wins'}</span> ` : '';
  return `
      <div class="bar-row">
        <div class="bar-label">${winPrefix}${name}</div>
        <div class="bar-track"><div class="bar-fill" style="width:${pct(measured, maxRps)}%;background:${s.color}"></div></div>
        <div class="bar-value">${fmt(measured, 2)} req/s</div>
      </div>`;
};

const summaryRows = stacks.map((s) => {
  const b = results[s.key]?.benchmark;
  return `<tr>
    <td><span class="dot" style="background:${s.color}"></span>${esc(s.barLabel ?? s.label)}</td>
    <td><strong>${fmt(b?.requestsPerSecond, 2)}</strong></td>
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
      <tr><td>${winBadge(s.key, 'Requests / sec')}Requests / sec</td><td><strong>${fmt(b.requestsPerSecond, 2)}</strong></td><td>${winBadge(s.key, 'Avg latency')}Avg latency</td><td>${b.avgLatencyMs} ms</td></tr>
      <tr><td>${winBadge(s.key, 'Total requests')}Total requests</td><td>${fmt(b.totalRequests)}</td><td>${winBadge(s.key, 'p50 / p99')}p50 / p99</td><td>${b.p50LatencyMs} / ${b.p99LatencyMs} ms</td></tr>
      <tr><td>${winBadge(s.key, 'Throughput')}Throughput</td><td>${b.throughputMbPerSec} MB/s</td><td>${winBadge(s.key, 'Max latency')}Max latency</td><td>${b.maxLatencyMs} ms</td></tr>
      <tr><td>${winBadge(s.key, 'Non-2xx / errors / timeouts')}Non-2xx / errors / timeouts</td><td>${b.non2xx} / ${b.errors} / ${b.timeouts}</td><td>Conn / workers / duration</td><td>${b.connections} / ${b.workers} / ${b.durationSec}s</td></tr>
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
    :root{--bg:#ffffff;--panel:#ffffff;--head:#f8fafc;--line:#e2e8f0;--text:#1e293b;--muted:#64748b}
    *{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
    main{max-width:1180px;margin:0 auto;padding:32px 20px 64px}
    h1{font-size:27px;margin:0 0 6px}h2{font-size:20px;margin:38px 0 14px;border-bottom:2px solid var(--line);padding-bottom:8px}
    h3{font-size:17px;margin:30px 0 10px}.sub{color:var(--muted);margin-bottom:22px}
    table{width:100%;border-collapse:collapse;background:var(--panel);border:1px solid var(--line);border-radius:10px;overflow:hidden;font-size:14px;margin-bottom:18px}
    th,td{padding:9px 11px;text-align:left;border-bottom:1px solid var(--line)}th{color:var(--muted);font-weight:600;background:var(--head)}
    tr:last-child td{border-bottom:0}table.small{font-size:13px}table.small td{padding:7px 10px}
    table.small td:nth-child(odd){color:var(--muted);width:20%}
    code{color:#b45309;font-size:12px}.muted{color:var(--muted);font-size:12px}.warn{color:#b45309}
    .dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:8px}
    .pos{color:#15803d}.neg{color:#b91c1c}
    .bar-row{display:grid;grid-template-columns:260px 1fr 140px;align-items:center;gap:12px;margin:8px 0}
    .bar-label{font-size:13px}.bar-track{background:#f1f5f9;border:1px solid var(--line);border-radius:999px;height:18px;overflow:hidden}
    .bar-fill{height:100%;border-radius:999px}.bar-value{text-align:right;font-variant-numeric:tabular-nums;font-size:12px}
    .badge{display:inline-block;padding:2px 7px;border-radius:999px;font-size:11px;background:#f1f5f9;color:#475569}
    .badge.neutral{background:#f1f5f9}
    .badge.enabled,.badge.on,.badge.active,.badge.yes{background:#dcfce7;color:#166534}
    .badge.disabled,.badge.off,.badge.no,.badge.absent{background:#fee2e2;color:#991b1b}
    .badge.built-in,.badge.available,.badge.partial,.badge.optional{background:#dbeafe;color:#1e40af}
    .badge.win{background:#dcfce7;color:#166534;margin-right:5px;font-weight:700}
    .badge.wins{background:#fef3c7;color:#92400e;margin-left:10px;font-size:12px}
    .note{background:#fffbeb;border:1px solid #fde68a;border-left:4px solid #f59e0b;padding:12px 16px;border-radius:8px;color:#78350f}
    .matrix-wrap{border:1px solid var(--line);border-radius:10px;margin-bottom:10px;overflow:hidden}
    table.matrix{margin:0;border:0;border-radius:0;font-size:12px;table-layout:fixed;width:100%}
    table.matrix th,table.matrix td{padding:7px 6px;text-align:center;border:1px solid var(--line);overflow-wrap:anywhere}
    table.matrix thead th{font-size:10px;vertical-align:bottom;background:var(--head);line-height:1.25}
    table.matrix td:first-child,table.matrix th:first-child{text-align:left;font-weight:600;width:20%}
    table.matrix th:nth-child(2){width:10%}
    .mstate{display:inline-block;padding:2px 5px;border-radius:4px;font-size:9px;font-weight:700;letter-spacing:.02em;white-space:nowrap}
    .mstate.on{background:#dcfce7;color:#166534}
    .mstate.off{background:#fee2e2;color:#991b1b}
    .mstate.avail{background:#fef3c7;color:#92400e}
    .mstate.neutral{background:#f1f5f9;color:#64748b}
    .legend{list-style:none;padding:0;margin:0 0 12px;display:flex;flex-wrap:wrap;gap:8px 18px;font-size:12px;color:var(--muted)}
    .legend li{display:flex;align-items:center;gap:6px}
    .stacks{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;margin-bottom:24px}
    .stack-card{display:flex;align-items:center;gap:11px;padding:12px 14px;border:1px solid var(--line);border-radius:10px;background:var(--panel)}
    .stack-logo{width:40px;height:40px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:19px;flex:none}
    .stack-meta{min-width:0}
    .stack-name{font-weight:650;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .stack-sub{color:var(--muted);font-size:11px}
    .stack-card a{color:#1d4ed8;text-decoration:none}
    .stack-card a:hover{text-decoration:underline}
    td.matrix-rps{font-variant-numeric:tabular-nums;text-align:right;font-weight:600}
    footer{margin-top:38px;color:var(--muted);font-size:12px}
  </style>
</head>
<body>
<main>
  <h1>Node HTTP framework benchmark — local measurements</h1>
  <div class="sub">Generated ${new Date().toISOString()} · Apple M1 Pro (10 cores, ${fmt(os.totalmem() / 1073741824)} GB) · macOS ${os.release()} · Node ${process.version} · ZinTrust uses published <code>@zintrust/core@4.4.1</code> from npm · all apps on 127.0.0.1, GET / · autocannon 50 connections / 4 workers, 5s warm-up, 10s measured</div>

  <h2>Run benchmarks</h2>
  <table>
    <thead><tr><th>Framework</th><th>Command</th></tr></thead>
    <tbody>
      <tr><td>Fastify</td><td><code>node scripts/run-framework.mjs fastify 10</code></td></tr>
      <tr><td>Koa</td><td><code>node scripts/run-framework.mjs koa 10</code></td></tr>
      <tr><td>Restify</td><td><code>node scripts/run-framework.mjs restify 10</code></td></tr>
      <tr><td>hapi</td><td><code>node scripts/run-framework.mjs hapi 10</code></td></tr>
      <tr><td>Express.js</td><td><code>node scripts/run-framework.mjs express 10</code></td></tr>
      <tr><td>ZinTrust · Node</td><td><code>scripts/run-variant.sh fastify node 5545 10</code></td></tr>
      <tr><td>ZinTrust · Node· default</td><td><code>scripts/run-variant.sh default node 5545 10</code></td></tr>
      <tr><td>Next.js (App Router)</td><td><code>node scripts/run-framework.mjs nextjs 10</code></td></tr>
    </tbody>
  </table>

  <h2>Frameworks tested</h2>
  <div class="stacks">
    ${cardStacks.map((s) => `
      <div class="stack-card">
        <div class="stack-logo" style="background:${s.color};color:${logoFg(s.color)}">${esc(s.mark)}</div>
        <div class="stack-meta">
          <div class="stack-name">${esc(s.cardLabel ?? s.label)}</div>
          <div class="stack-sub">v${esc(s.version)} · <a href="${esc(s.site)}" target="_blank" rel="noopener">${esc(s.site.replace(/^https?:\/\//, ''))}</a></div>
        </div>
      </div>`).join('')}
  </div>

  <h2>Requests per second — measured</h2>
  ${stacks.map(bar).join('')}

  <h2>Summary</h2>
  <table>
    <thead><tr><th>Stack (best first)</th><th>Measured req/s</th><th>Avg latency</th><th>p99</th><th>Non-2xx / errors</th></tr></thead>
    <tbody>${summaryRows}</tbody>
  </table>

  <h2>Default status — middleware &amp; plugins enabled by default</h2>
  <ul class="legend">
    <li><span class="mstate on">ENABLED</span> enabled or built-in by default</li>
    <li><span class="mstate off">DISABLED</span> disabled or absent by default</li>
    <li><span class="mstate avail">AVAIL. (OFF)</span> available in the framework but not used in this benchmark test</li>
    <li><span class="mstate neutral">—</span> no matching inventory entry (not proof the feature is absent)</li>
  </ul>
  <h3>Security &amp; authentication</h3>
  ${matrixTable(primaryFeatures)}
  <h3>Runtime, parsing &amp; infrastructure</h3>
  ${matrixTable(secondaryFeatures)}

  <h2>PC resources: before / after start</h2>
  <table>
    <thead><tr><th>Stack</th><th>System CPU used / RAM used (before)</th><th>System CPU used / RAM used (after start)</th><th>Server process RSS (idle)</th><th>Server RSS (after load)</th><th>Load avg (before)</th></tr></thead>
    <tbody>${resourceRows}</tbody>
  </table>

  <h2>Per-stack detail and component inventory</h2>
  ${stacks.map((s) => `
    <section>
      <h3>${esc(s.label)}<span class="badge wins" title="Number of benchmark metrics won across stacks">${winSummary(s.key)}</span></h3>
      ${statTable(s, results[s.key])}
      ${componentTable(s)}
    </section>`).join('')}

</main>
</body>
</html>
`;

fs.writeFileSync(out, html);
console.log(`Wrote ${out}`);

// Markdown version (readme.md) generated from the same data.
const mdEsc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
const mdState = (state) => ({ on: '✅', off: '❌', avail: '🟡', neutral: '—' })[state.cls];
const mdLabel = (s) => ({
  'zintrust-fastify-node': 'ZinTrust',
  nextjs: 'Next.js',
})[s.key] ?? s.label;
const md = [];
md.push('# Node HTTP framework benchmark — local measurements');
md.push('');
md.push(`Generated ${new Date().toISOString()} · Apple M1 Pro (10 cores, ${fmt(os.totalmem() / 1073741824)} GB) · macOS ${os.release()} · Node ${process.version} · ZinTrust uses published \`@zintrust/core@4.4.1\` from npm · all apps on 127.0.0.1, GET / · autocannon 50 connections / 4 workers, 5s warm-up, 10s measured`);
md.push('');
md.push('## Run benchmarks');
md.push('');
md.push('| Framework | Command |');
md.push('|:---|:---|');
md.push('| Fastify | `node scripts/run-framework.mjs fastify 10` |');
md.push('| Koa | `node scripts/run-framework.mjs koa 10` |');
md.push('| Restify | `node scripts/run-framework.mjs restify 10` |');
md.push('| hapi | `node scripts/run-framework.mjs hapi 10` |');
md.push('| Express.js | `node scripts/run-framework.mjs express 10` |');
md.push('| ZinTrust · Node | `scripts/run-variant.sh fastify node 5545 10` |');
md.push('| ZinTrust · Node· default | `scripts/run-variant.sh default node 5545 10` |');
md.push('| Next.js (App Router) | `node scripts/run-framework.mjs nextjs 10` |');
md.push('');
md.push('## Frameworks tested');
md.push('');
md.push('| Framework | Logo | Version | Website |');
md.push('|:---|:-:|:---|:---|');
for (const s of cardStacks) md.push(`| ${mdEsc(s.cardLabel ?? s.label)} | ${s.mark} | ${mdEsc(s.version)} | [${s.site.replace(/^https?:\/\//, '')}](${s.site}) |`);
md.push('');
md.push('## Requests per second — measured');
md.push('');
for (const s of stacks) {
  const b = results[s.key]?.benchmark;
  const wins = winCount(s.key);
  const name = s.barLabel ?? s.label;
  const prefix = wins > 0 ? `🏆 ${wins} ${wins === 1 ? 'win' : 'wins'} ` : '';
  md.push(`- **${prefix}${name}**: ${fmt(b?.requestsPerSecond, 2)} req/s`);
}
md.push('');
md.push('## Default status — middleware & plugins enabled by default');
md.push('');
md.push('- ✅ **ENABLED** — enabled or built-in by default');
md.push('- ❌ **DISABLED** — disabled or absent by default');
md.push('- 🟡 **AVAIL. (OFF)** — available in the framework but not used in this benchmark test');
md.push('- **—** — no matching inventory entry (not proof the feature is absent)');
const mdMatrix = (features) => {
  const lines = [];
  lines.push(`| Framework | req/s | ${features.map((f) => mdEsc(f.name)).join(' | ')} |`);
  lines.push(`|:---|---:|${features.map(() => ':-:').join('|')}|`);
  for (const s of stacks) {
    const cells = features.map((f) => {
      const c = findComponent(s.key, f);
      return mdState(c ? matrixState(c.state) : { cls: 'neutral' });
    });
    lines.push(`| ${(s.barLabel ?? s.label)} | ${fmt(results[s.key]?.benchmark?.requestsPerSecond)} | ${cells.join(' | ')} |`);
  }
  return lines.join('\n');
};
md.push('');
md.push('### Security & authentication');
md.push('');
md.push(mdMatrix(primaryFeatures));
md.push('');
md.push('### Runtime, parsing & infrastructure');
md.push('');
md.push(mdMatrix(secondaryFeatures));
md.push('');
md.push('## PC resources: before / after start');
md.push('');
md.push('| Stack | CPU used / RAM (before) | CPU used / RAM (after start) | Server RSS (idle) | Server RSS (after load) | Load avg (before) |');
md.push('|:---|---:|---:|---:|---:|---:|');
for (const s of stacks) {
  const r = results[s.key];
  const before = r?.snapshots?.before, after = r?.snapshots?.afterStart, load = r?.snapshots?.afterLoad;
  const used = (x) => x ? `${(100 - x.cpuIdlePct).toFixed(2)}% / ${fmt(x.memUsedMb)} MB` : '—';
  md.push(`| ${(s.barLabel ?? s.label)} | ${used(before)} | ${used(after)} | ${after ? `${fmt(after.procRssMb)} MB` : '—'} | ${load ? `${fmt(load.procRssMb)} MB` : '—'} | ${before ? before.load1 : '—'} |`);
}
md.push('');
md.push('## Per-stack detail and component inventory');
md.push('');
for (const s of stacks) {
  const b = results[s.key]?.benchmark;
  md.push(`### ${(s.barLabel ?? s.label)}`);
  md.push('');
  md.push('| Metric | Value | Metric | Value |');
  md.push('|---|---:|---|---:|');
  if (b) {
    md.push(`| Requests / sec | ${fmt(b.requestsPerSecond, 2)} | Avg latency | ${b.avgLatencyMs} ms |`);
    md.push(`| Total requests | ${fmt(b.totalRequests)} | p50 / p99 | ${b.p50LatencyMs} / ${b.p99LatencyMs} ms |`);
    md.push(`| Throughput | ${b.throughputMbPerSec} MB/s | Max latency | ${b.maxLatencyMs} ms |`);
    md.push(`| Non-2xx / errors / timeouts | ${b.non2xx} / ${b.errors} / ${b.timeouts} | Conn / workers / duration | ${b.connections} / ${b.workers} / ${b.durationSec}s |`);
  } else {
    md.push('| Result | unavailable | | |');
  }
  md.push('');
  const rows = components[s.key];
  if (Array.isArray(rows) && rows.length > 0) {
    md.push('| Component | Default state | What is loaded / evidence |');
    md.push('|---|---|---|');
    for (const row of rows) md.push(`| ${mdEsc(row.component)} | ${mdEsc(row.state)} | ${mdEsc(row.detail)} |`);
  } else {
    md.push('Component inventory unavailable.');
  }
  md.push('');
}
const mdPath = path.join(root, 'readme.md');
fs.writeFileSync(mdPath, `${md.join('\n')}\n`);
console.log(`Wrote ${mdPath}`);
