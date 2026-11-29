import fs from 'node:fs';

const p = 'scripts/benchmark/components.json';
const c = JSON.parse(fs.readFileSync(p, 'utf8'));

delete c.zintrust;
delete c['zintrust-wg'];

const commonNode = (profile) => [
  { component: 'Runtime / entry', state: 'Built-in', detail: '`zin s` (Node) → tsx runner → @zintrust/core/start → Application.create() + app.boot() + Kernel.create(). Profile under test: ' + profile },
  { component: 'HTTP router', state: 'Built-in', detail: 'Custom regex-indexed router with method index; app routes from routes/api.ts plus always-registered core routes. Linear match per request.' },
  { component: 'Global middleware chain', state: 'Profile-dependent', detail: 'Profile: ' + profile },
  { component: 'Body / upload parsing', state: 'Early-exit', detail: 'bodyParsingMiddleware and fileUploadMiddleware remain in the chain but exit immediately for a GET with no body or multipart content type.' },
  { component: 'Boot registries', state: 'Enabled (idle)', detail: 'Database (sqlite), cache (memory), queue (sync), broadcast, storage and notification drivers are registered at boot; none are queried by GET /.' },
  { component: 'Built-in routes', state: 'Enabled', detail: '/health*, /zintrust-doc/*, /404, /500, /openapi.json and /docs are always registered; /metrics stays off.' },
  { component: 'Startup work', state: 'Moderate', detail: 'Config validation, startup config preload, feature flags, route registration and core route registration happen before the socket is opened.' },
];

const commonWg = (profile) => [
  { component: 'Runtime / entry', state: 'Built-in', detail: '`zin s --wg` → wrangler dev (local Miniflare/workerd) → src/index.ts fetch handler → CloudflareAdapter converts Fetch Request to mock Node req/res (30s timeout). Profile: ' + profile },
  { component: 'Boot timing', state: 'Lazy', detail: 'Application.create() + app.boot() + Kernel.create() run on the first request in each isolate, then the kernel is cached.' },
  { component: 'HTTP router', state: 'Built-in', detail: 'Same custom router and core routes as Node mode; app routes arrive via globalThis.__zintrustRoutes.' },
  { component: 'Global middleware chain', state: 'Profile-dependent', detail: 'Profile: ' + profile },
  { component: 'Body / upload parsing', state: 'Early-exit', detail: 'Same body/upload middlewares; they early-exit for the measured bodyless GET.' },
  { component: 'D1 / KV bindings', state: 'Available (not selected)', detail: 'ZIN_DB (D1) and ZIN_KV are local bindings, but the scaffold pins DB_CONNECTION=sqlite so they are unused.' },
  { component: 'Node-only layers', state: 'Skipped', detail: 'No Node http.Server, no Server.ts header layer, no watch runner, no schedules, no queue monitor, no filesystem artifact directories.' },
];

const withProfile = (rows, profile) => {
  const r = rows.map((x) => ({ ...x }));
  const g = r.find((x) => x.component === 'Global middleware chain');
  g.state = profile.globalState;
  g.detail = profile.globalDetail;
  r.splice(3, 0, ...profile.extra);
  return r;
};

const expressProfile = {
  globalState: 'Enabled (routing only)',
  globalDetail: 'log, error, security, rateLimit, csrf and sanitizeBody are replaced by pass-through no-ops in config/middleware.ts. Only routing, response handling and the two early-exit parsers remain — analogous to the bare Express app.',
  extra: [
    { component: 'Request logging', state: 'Disabled', detail: 'LOG_HTTP_REQUEST=false and LOG_LEVEL=error; no per-request log line.' },
    { component: 'Security / CORS', state: 'Disabled', detail: 'SecurityMiddleware replaced by no-op; no HSTS, frame options, CSP or CORS.' },
    { component: 'Rate limiting / CSRF', state: 'Disabled', detail: 'RateLimiter and CsrfMiddleware replaced by no-ops; no X-RateLimit headers, no session/CSRF cookies.' },
  ],
};

const fastifyProfile = {
  globalState: 'Enabled (parsing + errors)',
  globalDetail: 'log, security, rateLimit, csrf and sanitizeBody are no-ops; the error handler and request-body parser remain, analogous to Fastify with logger:false and no schemas or hooks.',
  extra: [
    { component: 'Request logging', state: 'Disabled', detail: 'LOG_HTTP_REQUEST=false and LOG_LEVEL=error — equivalent to Fastify\'s no-op logger.' },
    { component: 'Body parsing', state: 'Enabled (idle on GET)', detail: 'JSON/urlencoded/text parser stays in the chain (1 MB-ish limits); no body on GET, so it exits early — like Fastify\'s installed-but-unused parsers.' },
    { component: 'Error handling', state: 'Enabled', detail: 'Default error middleware remains for 404/500 responses; no security, CORS, CSRF, rate limit or XSS sanitization.' },
  ],
};

const defaultProfile = {
  globalState: 'Enabled (8)',
  globalDetail: 'Full stock chain: log → error → security → rateLimit → fileUpload → bodyParsing → csrf → sanitizeBody.',
  extra: [
    { component: 'Request logging', state: 'Enabled', detail: 'LOG_HTTP_REQUEST=true, but LOG_LEVEL=error suppresses INFO output during the benchmark. Request ID/trace ID are still created.' },
    { component: 'Security / CORS / rate limit', state: 'Enabled', detail: 'Security headers, CORS, 100 req/60s IP limiter and route limiters are active; rate limit raised to 100000000 for the test.' },
    { component: 'CSRF / XSS sanitize', state: 'Enabled', detail: 'Double-submit CSRF token and session cookie handling, plus recursive body sanitization for unsafe methods.' },
  ],
};

c['zintrust-default-node'] = withProfile(commonNode('stock configuration'), defaultProfile);
c['zintrust-default-wg'] = withProfile(commonWg('stock configuration'), defaultProfile);
c['zintrust-express-node'] = withProfile(commonNode('Express-like: only routing + response handling'), expressProfile);
c['zintrust-express-wg'] = withProfile(commonWg('Express-like: only routing + response handling'), expressProfile);
c['zintrust-fastify-node'] = withProfile(commonNode('Fastify-like: parsing + error handling, no logs/hooks/schemas'), fastifyProfile);
c['zintrust-fastify-wg'] = withProfile(commonWg('Fastify-like: parsing + error handling, no logs/hooks/schemas'), fastifyProfile);

c.nextjs = [
  { component: 'HTTP server / router', state: 'Built-in', detail: 'Next.js 16.4.6 production server (next start) with App Router. One route handler at app/route.ts responding at GET /.' },
  { component: 'Rendering', state: 'Not used', detail: 'Route Handler returns Response.json() directly; no React rendering, layouts or client bundles are exercised by this endpoint.' },
  { component: 'Middleware', state: 'Absent', detail: 'No middleware.ts; no headers/redirect/rewrite middleware runs.' },
  { component: 'Body parsing / validation', state: 'Absent (route)', detail: 'GET handler reads no body; Next has built-in body/query handling only where handlers request it.' },
  { component: 'Logging / metrics / health', state: 'Absent', detail: 'No custom access log, metrics endpoint or health check in this app.' },
  { component: 'Caching', state: 'Built-in', detail: 'Route Handler response is dynamic by default; Next router cache is client-side and not exercised by autocannon.' },
  { component: 'Startup work', state: 'Moderate', detail: 'Production build is done ahead of time (next build); next start loads the compiled .next server and route manifest.' },
];

fs.writeFileSync(p, `${JSON.stringify(c, null, 2)}\n`);
console.log(`Updated ${p} with ${Object.keys(c).length} stack inventories`);
