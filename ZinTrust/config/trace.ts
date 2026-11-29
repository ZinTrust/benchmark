/**
 * Minimal SystemTrace startup config for this app.
 *
 * The framework has no `src/config/trace.ts`; SystemTrace defaults live in the
 * optional `@zintrust/trace` package. This module only exists so the
 * `@runtime-config/trace.ts` alias in wrangler.jsonc resolves and the Workers
 * startup config importer stops reporting a swallowed failed import.
 *
 * Keep it declarative: no side effects, no classes, safe in Node and Workers.
 */

const createTraceConfig = () => Object.freeze({});

const traceConfig = createTraceConfig();

export { createTraceConfig, traceConfig };
export default traceConfig;
