# Node HTTP framework benchmark — local measurements

Generated 2026-11-29T06:45:52.889Z · Apple M1 Pro (10 cores, 16 GB) · macOS 27.2.0 · Node v26.13.1 · ZinTrust uses published `@zintrust/core@4.4.1` from npm · all apps on 127.0.0.1, GET / · autocannon 50 connections / 4 workers, 5s warm-up, 10s measured

## Run benchmarks

| Framework | Command |
|:---|:---|
| Fastify | `node scripts/run-framework.mjs fastify 10` |
| Koa | `node scripts/run-framework.mjs koa 10` |
| Restify | `node scripts/run-framework.mjs restify 10` |
| hapi | `node scripts/run-framework.mjs hapi 10` |
| Express.js | `node scripts/run-framework.mjs express 10` |
| ZinTrust · Node | `scripts/run-variant.sh fastify node 5545 10` |
| ZinTrust · Node· default | `scripts/run-variant.sh default node 5545 10` |
| Next.js (App Router) | `node scripts/run-framework.mjs nextjs 10` |

## Frameworks tested

| Framework | Logo | Version | Website |
|:---|:-:|:---|:---|
| Fastify | F | 5.12.8 | [fastify.dev](https://fastify.dev) |
| Koa | K | 3.3.0 | [koajs.com](https://koajs.com) |
| Restify | R | 12.1.0 | [restify.com](https://restify.com) |
| hapi | h | 18.1.0 | [hapi.dev](https://hapi.dev) |
| Express.js | E | 5.3.0 | [expressjs.com](https://expressjs.com) |
| ZinTrust | Z | 4.4.1 | [zintrust.com](https://zintrust.com) |
| Next.js (App Router) | N | 16.4.6 | [nextjs.org](https://nextjs.org) |

## Requests per second — measured

- **🏆 3 wins Fastify**: 63,390.40 req/s
- **🏆 3 wins Koa**: 56,301.10 req/s
- **Restify**: 47,449.60 req/s
- **hapi**: 41,682.91 req/s
- **Express.js**: 40,153.60 req/s
- **ZinTrust · Node**: 31,718.55 req/s
- **🏆 1 win ZinTrust · Node· default**: 21,989.10 req/s
- **Next.js (App Router)**: 8,611.21 req/s

## Default status — middleware & plugins enabled by default

- ✅ **ENABLED** — enabled or built-in by default
- ❌ **DISABLED** — disabled or absent by default
- 🟡 **AVAIL. (OFF)** — available in the framework but not used in this benchmark test
- **—** — no matching inventory entry (not proof the feature is absent)

### Security & authentication

| Framework | req/s | Request logging | Security headers | CORS | CSRF | Rate limiting | Validation | Auth / sessions | Cookies |
|:---|---:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| Fastify | 63,390 | ❌ | — | ❌ | — | ❌ | 🟡 | ❌ | ❌ |
| Koa | 56,301 | ❌ | — | — | — | ❌ | ❌ | ❌ | 🟡 |
| Restify | 47,450 | 🟡 | — | — | — | 🟡 | 🟡 | 🟡 | ❌ |
| hapi | 41,683 | 🟡 | ❌ | ❌ | — | — | 🟡 | 🟡 | ✅ |
| Express.js | 40,154 | ❌ | — | — | — | ❌ | ❌ | ❌ | 🟡 |
| ZinTrust · Node | 31,719 | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ |
| ZinTrust · Node· default | 21,989 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Next.js (App Router) | 8,611 | ❌ | — | — | — | — | ❌ | — | 🟡 |

### Runtime, parsing & infrastructure

| Framework | req/s | HTTP server / routing | Body parsing | File upload | Serialization | Metrics / health | Cache | Plugin system | Hooks | Global middleware chain | Built-in routes | Boot registries | Compression |
|:---|---:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| Fastify | 63,390 | ✅ | ✅ | — | 🟡 | ❌ | — | ✅ | ❌ | — | ✅ | — | — |
| Koa | 56,301 | ❌ | — | — | ✅ | ❌ | — | — | — | 🟡 | — | — | — |
| Restify | 47,450 | ✅ | 🟡 | — | ✅ | 🟡 | — | ❌ | — | ❌ | — | — | — |
| hapi | 41,683 | ✅ | 🟡 | — | ✅ | 🟡 | ✅ | 🟡 | 🟡 | — | ✅ | — | ✅ |
| Express.js | 40,154 | ✅ | 🟡 | — | ✅ | ❌ | — | — | — | — | — | — | — |
| ZinTrust · Node | 31,719 | ✅ | ✅ | 🟡 | ✅ | 🟡 | ✅ | 🟡 | 🟡 | ✅ | ✅ | ✅ | — |
| ZinTrust · Node· default | 21,989 | ✅ | 🟡 | 🟡 | ✅ | 🟡 | ✅ | 🟡 | 🟡 | ✅ | ✅ | ✅ | — |
| Next.js (App Router) | 8,611 | ✅ | ❌ | — | ✅ | ❌ | ✅ | — | — | ❌ | ✅ | — | ✅ |

## PC resources: before / after start

| Stack | CPU used / RAM (before) | CPU used / RAM (after start) | Server RSS (idle) | Server RSS (after load) | Load avg (before) |
|:---|---:|---:|---:|---:|---:|
| Fastify | 23.74% / 15,651 MB | 17.84% / 15,630 MB | 61 MB | 68 MB | 5.82 |
| Koa | 17.17% / 15,634 MB | 20.24% / 15,508 MB | 61 MB | 75 MB | 6.9 |
| Restify | 25.80% / 15,506 MB | 36.60% / 15,602 MB | 50 MB | 63 MB | 9.69 |
| hapi | 29.49% / 15,429 MB | 25.88% / 15,642 MB | 61 MB | 72 MB | 11.51 |
| Express.js | 32.47% / 15,469 MB | 27.71% / 15,538 MB | 58 MB | 68 MB | 9.49 |
| ZinTrust · Node | 16.13% / 15,404 MB | 17.82% / 15,479 MB | 345 MB | 343 MB | 6.51 |
| ZinTrust · Node· default | 21.17% / 15,603 MB | 20.54% / 15,540 MB | 327 MB | 909 MB | 5.24 |
| Next.js (App Router) | 17.65% / 15,600 MB | 20.40% / 15,603 MB | 157 MB | 331 MB | 5.09 |

## Per-stack detail and component inventory

### Fastify

| Metric | Value | Metric | Value |
|---|---:|---|---:|
| Requests / sec | 63,390.40 | Avg latency | 0.07 ms |
| Total requests | 698,467 | p50 / p99 | 0 / 1 ms |
| Throughput | 13.96 MB/s | Max latency | 8 ms |
| Non-2xx / errors / timeouts | 0 / 0 / 0 | Conn / workers / duration | 50 / 4 / 10.01s |

| Component | Default state | What is loaded / evidence |
|---|---|---|
| HTTP server / router | Built-in | Native http.createServer; find-my-way@9.10.2 instantiated twice (main router + separate 404 router). exposeHeadRoutes=true auto-creates HEAD for GET. |
| Default-on behaviour | Enabled | JSON and text/plain content-type parsers (1 MiB bodyLimit, secure-json-parse with poisoning=error), no-op logger (logger:false), default 404 JSON handler, root error handler, auto HEAD. |
| Hooks | Empty | All 15 hook arrays (onRequest, preParsing, preValidation, preHandler, onSend, onResponse, onError, onRoute, onReady, etc.) are empty at runtime. |
| Validation | Available (idle) | Ajv@8.20.0 + ajv-formats compiler is built at creation, but no schemas are supplied, so no validator is compiled or run. |
| Serialization | Available (idle) | fast-json-stringify@7.3.10 compiler is built but unused without schemas; object replies use plain JSON.stringify. |
| Plugin system | Built-in (no plugins) | avvio@9.3.1 handles register()/encapsulation with a 10 s plugin timeout; avvio boot runs at ready() with zero plugins registered. |
| Logging | Disabled | logger:false swaps pino for abstract-logging@2.0.1 no-op functions; pino is installed but not loaded in this app. |
| Cookies / CORS / auth / rate limit | Absent | No @fastify/cookie, cors, helmet, jwt or rate-limit plugin is installed; none of these features exist by default. |
| Metrics / health | Absent | No built-in metrics endpoint or health route. |
| Startup work | Moderate | Builds schema controller and compilers, content-type parser registry, two routers, avvio instance, HTTP server, default error/404 handlers; ready() has no hooks or plugins to boot. |
| Body parsing | Enabled | Built-in JSON and text/plain content-type parsers with 1 MiB bodyLimit and secure-json-parse. |
| Built-in routes | Enabled | Default 404 JSON handler and root error handler are always installed. |

### Koa

| Metric | Value | Metric | Value |
|---|---:|---|---:|
| Requests / sec | 56,301.10 | Avg latency | 0.06 ms |
| Total requests | 619,303 | p50 / p99 | 0 / 1 ms |
| Throughput | 12.08 MB/s | Max latency | 5 ms |
| Non-2xx / errors / timeouts | 0 / 0 / 0 | Conn / workers / duration | 50 / 4 / 11.01s |

| Component | Default state | What is loaded / evidence |
|---|---|---|
| HTTP server / router | No router | Native http.createServer(this.callback()); no @koa/router installed. Our single app.use() middleware matches everything. koa-compose@4.1.0 composes the middleware array once at listen(). |
| Default-on behaviour | Enabled | res.statusCode starts at 404, on-finished error listener, ctx.onerror on rejection, respond() sends Buffer/string/stream directly or JSON.stringify for objects; setting ctx.body flips 404 → 200. |
| Middleware | One (ours) | Exactly one user middleware sets ctx.body. No logging, parsing, session, security or compression middleware is present — Koa ships none of these. |
| Validation / auth / rate limiting | Absent | No built-in validation, auth or throttling; ctx.throw/http-assert are only error helpers. |
| Cookies / session | Available (lazy) | ctx.cookies lazily constructs cookies@0.9.2, but app.keys is undefined and no cookie is read or written by this app. |
| Logging / metrics / health | Absent | app.onerror logs non-404 errors with console.error; no access log, metrics endpoint or health route. |
| Startup work | Minimal | Creates prototypes and an empty middleware array; composition happens in callback() at listen(). |
| Serialization | Enabled | ctx.body responses are sent directly; objects are serialized with JSON.stringify in respond(). |

### Restify

| Metric | Value | Metric | Value |
|---|---:|---|---:|
| Requests / sec | 47,449.60 | Avg latency | 0.27 ms |
| Total requests | 527,486 | p50 / p99 | 0 / 2 ms |
| Throughput | 10.5 MB/s | Max latency | 10 ms |
| Non-2xx / errors / timeouts | 0 / 0 / 0 | Conn / workers / duration | 50 / 4 / 10.01s |

| Component | Default state | What is loaded / evidence |
|---|---|---|
| HTTP server / router | Built-in | Native http.createServer; Router wraps RouterRegistryRadix which instantiates find-my-way@9.10.2. 405 with Allow header, otherwise 404 via restify-errors@8.1.0. |
| Middleware / plugin chains | Empty | firstChain, preChain and useChain all start empty; createServer adds no plugins. Pipeline: firstChain → request event → _setupRequest → preChain → route lookup → useChain → handler → after/response. |
| Default-on behaviour | Enabled | pino@8.21.0 logger object (info level → no happy-path request log), Server: restify header, req.log/res.log, req.params/timers, strictFormatters=true. |
| Serialization | Built-in | Four default formatters: application/json (q=0.4), text/plain (q=0.3), application/octet-stream (q=0.2), application/javascript JSONP (q=0.1). res.send(object) selects JSON. |
| Body / query parsing | Available (off) | queryParser, bodyParser, jsonBodyParser, multipartBodyParser, urlEncodedBodyParser are all plugins and must be added with server.use(); none is added here. |
| Validation / auth / rate limiting | Available (off) | authorizationParser, oauth2TokenParser, throttle/cpuUsageThrottle/inflightRequestThrottle and auditLogger are plugin-only; no schema validation system exists. |
| Metrics / health | Partial | req.timers and the 'after' event exist; metrics plugin is available but not installed. No health endpoint. |
| Cookies / session | Absent | No cookie or session middleware registered by default. |
| Startup work | Light | Creates pino logger, find-my-way registry, merges formatters, wires HTTP/checkContinue/upgrade listeners; no cache or plugin boot. |
| Request logging | Available (off) | pino@8 logger object is created at info level; no happy-path request log is emitted. |

### hapi

| Metric | Value | Metric | Value |
|---|---:|---|---:|
| Requests / sec | 41,682.91 | Avg latency | 0.97 ms |
| Total requests | 458,502 | p50 / p99 | 1 / 2 ms |
| Throughput | 10.89 MB/s | Max latency | 7 ms |
| Non-2xx / errors / timeouts | 0 / 0 / 0 | Conn / workers / duration | 50 / 4 / 11.01s |

| Component | Default state | What is loaded / evidence |
|---|---|---|
| HTTP server / router | Built-in | Standalone hapi@18.1.0 (not @hapi/hapi) uses native http.createServer and the call@5.0.3 segment router. Always installs special notFound and badRequest routes. |
| Request lifecycle | Enabled (2 steps) | Runtime-confirmed GET cycle: internals.state (cookie parse via statehood@6.0.9) → Handler.execute. Seven request extensions and four server extensions are registered but empty. |
| Default-on behaviour | Enabled | gzip/deflate compression for responses >=1 KiB (ammo), cookie-state parsing, case-sensitive routing, debug logging limited to implementation-tagged errors, two special error routes. |
| Cache | Enabled (idle) | _initializeCache() provisions a default in-memory Catbox cache '_default' (catbox-memory@4.0.1, partition 'hapi-cache') at startup; no cache is touched by GET /. |
| Body parsing | Available (off for GET) | subtext@6.0.12 parses payloads for non-GET routes; GET / has no payload parsing. |
| Validation / auth | Available (off) | Joi@14.3.1 schemas and auth schemes/strategies exist; no schemas or strategies are configured, auth default strategy is null. |
| CORS / security headers | Disabled | Route defaults cors=false and security=false; no HSTS, X-Frame-Options or X-XSS-Protection by default. |
| Logging / metrics | Partial | Podium@3.2.0 event bus and implementation-only debug logger; no access log. Heavy load sampling object exists but sampleInterval=0 (disabled); no health endpoint. |
| Serialization / errors | Built-in | Plain JSON.stringify with replacer/space/escape/suffix options; Boom@7.3.0 errors plus 404/400 special routes. |
| Startup work | Moderate | Creates Auth, caches Map, Compression, Podium, Heavy, Call.Router, Statehood definitions, Methods and request queue; server.start() starts cache clients and listeners. |
| Cookies | Enabled | Statehood cookie-state parsing is built into the request lifecycle (statehood@6.0.9); no cookie is written by GET /. |
| Compression | Enabled | Default-on gzip/deflate via ammo for responses >= 1 KiB. |
| Plugin system | Available (off) | server.register() plugin system exists; no plugins are registered in this benchmark app. |
| Hooks | Available (off) | Seven request extensions and four server extensions exist but are empty in this app. |
| Built-in routes | Enabled | Special notFound and badRequest routes are always installed. |

### Express.js

| Metric | Value | Metric | Value |
|---|---:|---|---:|
| Requests / sec | 40,153.60 | Avg latency | 0.91 ms |
| Total requests | 444,094 | p50 / p99 | 1 / 2 ms |
| Throughput | 11.37 MB/s | Max latency | 32 ms |
| Non-2xx / errors / timeouts | 0 / 0 / 0 | Conn / workers / duration | 50 / 4 / 10.01s |

| Component | Default state | What is loaded / evidence |
|---|---|---|
| HTTP server / router | Built-in | Native http.createServer; router@2.3.0 with path-to-regexp@8.4.2. Lazily created router, method/route layers, auto HEAD for GET. No router middleware is registered in this app (app.router.stack.length === 0). |
| Default-on behaviour | Enabled | X-Powered-By header, weak ETag, simple query parser (node:querystring), finalhandler for 404/errors. No middleware runs before the measured route. |
| Body parsing | Available (off) | express.json/raw/text/urlencoded are exported and body-parser@2.4.0 is loaded at require time, but none is installed on the app, so GET / has no parser. |
| Validation / auth / rate limiting | Absent | No built-in schema validation, authentication, sessions or throttling; all require external middleware that is not installed here. |
| Logging | Absent | No access log. finalhandler only calls console.error for unhandled errors outside test mode. |
| Serialization | Built-in | res.json() → JSON.stringify with weak ETag generation via fresh/etag helper. |
| Cookies / static / error pages | Available (off) | cookie, serve-static, send, accepts and friends are loaded transitively but only used if enabled explicitly (express.static, res.cookie, etc.). |
| Metrics / health | Absent | No built-in metrics endpoint or health route. |
| Startup work | Minimal | Settings object + lazy router getter; HTTP server created at listen(). |

### ZinTrust · Node

| Metric | Value | Metric | Value |
|---|---:|---|---:|
| Requests / sec | 31,718.55 | Avg latency | 1.11 ms |
| Total requests | 348,893 | p50 / p99 | 1 / 3 ms |
| Throughput | 11.71 MB/s | Max latency | 26 ms |
| Non-2xx / errors / timeouts | 0 / 0 / 0 | Conn / workers / duration | 50 / 4 / 11.01s |

| Component | Default state | What is loaded / evidence |
|---|---|---|
| Runtime / entry | Built-in | `zin s` (Node) → tsx runner → @zintrust/core/start → Application.create() + app.boot() + Kernel.create(). Profile under test: Fastify-like: parsing + error handling, no logs/hooks/schemas |
| HTTP router | Built-in | Custom regex-indexed router with method index; app routes from routes/api.ts plus always-registered core routes. Linear match per request. |
| Global middleware chain | Enabled (parsing + errors) | log, security, rateLimit, csrf and sanitizeBody are no-ops; the error handler and request-body parser remain, analogous to Fastify with logger:false and no schemas or hooks. |
| Request logging | Disabled | LOG_HTTP_REQUEST=false and LOG_LEVEL=error — equivalent to Fastify's no-op logger. |
| Body parsing | Enabled (idle on GET) | JSON/urlencoded/text parser stays in the chain (1 MB-ish limits); no body on GET, so it exits early — like Fastify's installed-but-unused parsers. |
| Error handling | Enabled | Default error middleware remains for 404/500 responses; no security, CORS, CSRF, rate limit or XSS sanitization. |
| Body / upload parsing | Early-exit | bodyParsingMiddleware and fileUploadMiddleware remain in the chain but exit immediately for a GET with no body or multipart content type. |
| Boot registries | Enabled (idle) | Database (sqlite), cache (memory), queue (sync), broadcast, storage and notification drivers are registered at boot; none are queried by GET /. |
| Built-in routes | Enabled | /health*, /zintrust-doc/*, /404, /500, /openapi.json and /docs are always registered; /metrics stays off. |
| Startup work | Moderate | Config validation, startup config preload, feature flags, route registration and core route registration happen before the socket is opened. |
| Serialization | Enabled | Built in: routes/api.ts calls res.json({...}) and @zintrust/core Response.js ends the response with JSON.stringify(data). No schema compiler is used for this route. |
| Validation | Enabled | Built-in ValidationMiddleware plus route keys validateLogin / validateRegister / validateUserStore / validateUserUpdate / validateUserFill; GET / has no validation rule. |
| Auth / sessions | Enabled | Built-in auth and jwt middleware protect user routes; SessionManager handles sessions. GET / is public. |
| Cookies | Enabled | Session cookie and CSRF double-submit cookie handling are built in; the measured GET / does not write a new cookie. |
| Metrics / health | Available (off) | /health* and /openapi.json are always registered; /metrics stays off unless METRICS_ENABLED=true. |
| Cache | Enabled (idle) | In-memory cache driver is registered at boot and available to routes; no cache key is read or written by GET /. |
| Plugin system | Available (off) | Optional project plugin auto-import exists behind ZINTRUST_DEFER_PLUGIN_AUTO_IMPORTS; none are loaded for the measured GET /. |
| Hooks | Available (off) | Global and route middleware chains are the extension points; no named hook registry is configured in this benchmark app. |
| Security / CORS | Disabled | SecurityMiddleware replaced by a pass-through no-op in the Fastify-like profile; no headers or CORS. |
| Rate limiting / CSRF | Disabled | RateLimiter and CsrfMiddleware replaced by pass-through no-ops in this profile. |

### ZinTrust · Node· default

| Metric | Value | Metric | Value |
|---|---:|---|---:|
| Requests / sec | 21,989.10 | Avg latency | 1.63 ms |
| Total requests | 241,891 | p50 / p99 | 1 / 4 ms |
| Throughput | 19.74 MB/s | Max latency | 25 ms |
| Non-2xx / errors / timeouts | 0 / 0 / 0 | Conn / workers / duration | 50 / 4 / 11.01s |

| Component | Default state | What is loaded / evidence |
|---|---|---|
| Runtime / entry | Built-in | `zin s` (Node) → tsx runner → @zintrust/core/start → Application.create() + app.boot() + Kernel.create(). Profile under test: stock configuration |
| HTTP router | Built-in | Custom regex-indexed router with method index; app routes from routes/api.ts plus always-registered core routes. Linear match per request. |
| Global middleware chain | Enabled (8) | Full stock chain: log → error → security → rateLimit → fileUpload → bodyParsing → csrf → sanitizeBody. |
| Request logging | Enabled | LOG_HTTP_REQUEST=true, but LOG_LEVEL=error suppresses INFO output during the benchmark. Request ID/trace ID are still created. |
| Security / CORS / rate limit | Enabled | Security headers, CORS, 100 req/60s IP limiter and route limiters are active; rate limit raised to 100000000 for the test. |
| CSRF / XSS sanitize | Enabled | Double-submit CSRF token and session cookie handling, plus recursive body sanitization for unsafe methods. |
| Body / upload parsing | Early-exit | bodyParsingMiddleware and fileUploadMiddleware remain in the chain but exit immediately for a GET with no body or multipart content type. |
| Boot registries | Enabled (idle) | Database (sqlite), cache (memory), queue (sync), broadcast, storage and notification drivers are registered at boot; none are queried by GET /. |
| Built-in routes | Enabled | /health*, /zintrust-doc/*, /404, /500, /openapi.json and /docs are always registered; /metrics stays off. |
| Startup work | Moderate | Config validation, startup config preload, feature flags, route registration and core route registration happen before the socket is opened. |
| Serialization | Enabled | Built in: routes/api.ts calls res.json({...}) and @zintrust/core Response.js ends the response with JSON.stringify(data). No schema compiler is used for this route. |
| Validation | Enabled | Built-in ValidationMiddleware plus route keys validateLogin / validateRegister / validateUserStore / validateUserUpdate / validateUserFill; GET / has no validation rule. |
| Auth / sessions | Enabled | Built-in auth and jwt middleware protect user routes; SessionManager handles sessions. GET / is public. |
| Cookies | Enabled | Session cookie and CSRF double-submit cookie handling are built in; the measured GET / does not write a new cookie. |
| Metrics / health | Available (off) | /health* and /openapi.json are always registered; /metrics stays off unless METRICS_ENABLED=true. |
| Cache | Enabled (idle) | In-memory cache driver is registered at boot and available to routes; no cache key is read or written by GET /. |
| Plugin system | Available (off) | Optional project plugin auto-import exists behind ZINTRUST_DEFER_PLUGIN_AUTO_IMPORTS; none are loaded for the measured GET /. |
| Hooks | Available (off) | Global and route middleware chains are the extension points; no named hook registry is configured in this benchmark app. |

### Next.js (App Router)

| Metric | Value | Metric | Value |
|---|---:|---|---:|
| Requests / sec | 8,611.21 | Avg latency | 4.85 ms |
| Total requests | 94,308 | p50 / p99 | 5 / 11 ms |
| Throughput | 2.78 MB/s | Max latency | 139 ms |
| Non-2xx / errors / timeouts | 0 / 0 / 0 | Conn / workers / duration | 50 / 4 / 10.01s |

| Component | Default state | What is loaded / evidence |
|---|---|---|
| HTTP server / router | Built-in | Next.js 16.4.6 production server (next start) with App Router. One route handler at app/route.ts responding at GET /. |
| Rendering | Not used | Route Handler returns Response.json() directly; no React rendering, layouts or client bundles are exercised by this endpoint. |
| Middleware | Absent | No middleware.ts; no headers/redirect/rewrite middleware runs. |
| Body parsing / validation | Absent (route) | GET handler reads no body; Next has built-in body/query handling only where handlers request it. |
| Logging / metrics / health | Absent | No custom access log, metrics endpoint or health check in this app. |
| Caching | Built-in | Route Handler response is dynamic by default; Next router cache is client-side and not exercised by autocannon. |
| Startup work | Moderate | Production build is done ahead of time (next build); next start loads the compiled .next server and route manifest. |
| Cookies | Available (off) | Built-in cookies() API in next/headers; the measured route does not read or write a cookie. |
| Serialization | Enabled | app/route.ts returns Response.json({...}); Next.js serializes the object with its built-in Response JSON handling. |
| Built-in routes | Enabled | Framework registers /_next/* assets, /_not-found and internal RSC/action routes. |
| Compression | Enabled | Next.js server config defaults to compress: true (config-shared.js:114; send-response.js). |

