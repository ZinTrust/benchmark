#!/usr/bin/env node
/**
 * Apply (or restore) the safe identity-keyed env cache in the benchmark app's
 * installed @zintrust/core 4.4.0 runtime.
 *
 * Usage:
 *   node scripts/benchmark/patch-env-cache.mjs apply
 *   node scripts/benchmark/patch-env-cache.mjs restore
 *
 * The backup is written to tmp/benchmark/env.js.orig-safe.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.cwd());
const target = path.join(root, 'ZinTrust/node_modules/@zintrust/core/src/config/env.js');
const backup = path.join(root, 'tmp/benchmark/env.js.orig-safe');
const action = process.argv[2];

fs.mkdirSync(path.dirname(backup), { recursive: true });

if (action === 'restore') {
  if (!fs.existsSync(backup)) throw new Error('no backup to restore');
  fs.copyFileSync(backup, target);
  console.log(`restored ${target}`);
  process.exit(0);
}

if (action !== 'apply') {
  console.error('usage: patch-env-cache.mjs apply|restore');
  process.exit(1);
}

const original = fs.readFileSync(target, 'utf8');
fs.writeFileSync(backup, original);

const cacheSource = `const NO_ENV_SOURCE = Symbol('no-env-source');
const getEnvSourceIdentity = () => {
    if (typeof externalEnvSource === 'function' || externalEnvSource !== null)
        return externalEnvSource;
    return globalThis.env ?? processLike?.env ?? NO_ENV_SOURCE;
};
let envCache;
export const invalidateEnvCache = () => { envCache = undefined; };
const envCacheEnabled = () => {
    const flag = typeof processLike?.env?.ZINTRUST_ENV_CACHE === 'string'
        ? processLike.env.ZINTRUST_ENV_CACHE.trim().toLowerCase() : '';
    if (flag === 'false' || flag === '0' || flag === 'off') return false;
    if (flag === 'true' || flag === '1' || flag === 'on') return true;
    return processLike?.env?.NODE_ENV !== 'test' && processLike?.env?.VITEST === undefined;
};
const getResolvedEnvState = () => {
    if (!envCacheEnabled()) return resolvePackedEnvState(getRawEnvSource());
    const key = getEnvSourceIdentity();
    if (envCache !== undefined && envCache.key === key) return envCache.state;
    const state = resolvePackedEnvState(getRawEnvSource());
    envCache = { key, state };
    return state;
};`;

const replace = (haystack, needle, replacement) => {
  if (!haystack.includes(needle)) throw new Error(`patch anchor missing: ${needle}`);
  return haystack.replace(needle, replacement);
};

let patched = replace(
  original,
  'const getResolvedEnvState = () => resolvePackedEnvState(getRawEnvSource());',
  cacheSource
);
patched = replace(
  patched,
  `export const set = (key, value) => {\n    if (processLike?.env === undefined)\n        return;\n    processLike.env[key] = value;\n};`,
  `export const set = (key, value) => {\n    if (processLike?.env === undefined)\n        return;\n    processLike.env[key] = value;\n    invalidateEnvCache();\n};`
);
patched = replace(
  patched,
  `    Reflect.deleteProperty(processLike.env, key);\n};`,
  `    Reflect.deleteProperty(processLike.env, key);\n    invalidateEnvCache();\n};`
);
patched = replace(
  patched,
  `export const setSource = (source) => {\n    externalEnvSource = source;\n};`,
  `export const setSource = (source) => {\n    externalEnvSource = source;\n    invalidateEnvCache();\n};`
);
patched = replace(patched, `    setSource,\n    snapshot,`, `    setSource,\n    invalidateEnvCache,\n    snapshot,`);

fs.writeFileSync(target, patched);
console.log(`patched ${target}`);
