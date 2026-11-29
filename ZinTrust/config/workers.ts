import type { WorkersConfigOverrides } from '@zintrust/core';

/**
 * Minimal Workers startup config for this app.
 *
 * Mirrors the app-facing shape of the framework's `src/config/workers.ts`:
 * a frozen config object plus a factory. All effective defaults still come
 * from the framework; this file intentionally overrides nothing.
 *
 * Keep it declarative: no side effects, no classes, safe in Node and Workers.
 */

const createWorkersConfig = (): WorkersConfigOverrides => Object.freeze({});

const workersConfig = createWorkersConfig();

export type WorkersConfig = WorkersConfigOverrides;
export { createWorkersConfig, workersConfig };
export default workersConfig;
