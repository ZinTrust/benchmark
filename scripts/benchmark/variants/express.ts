// Benchmark variant: "Express-like" ZinTrust.
// All logging and all optional request features are replaced with pass-through
// middleware. What remains is routing + the no-op body/upload early exits,
// analogous to the bare Express app (no security, CSRF, rate limit, parsing,
// XSS sanitization or error middleware).
import type { MiddlewaresType } from '@zintrust/core';

const noop = async (_req: unknown, _res: unknown, next: () => Promise<void>): Promise<void> => {
  await next();
};

export default {
  skipPaths: [],
  fillRateLimit: { windowMs: 60_000, maxRequests: 5, message: 'limited' },
  authRateLimit: { windowMs: 60_000, maxRequests: 4, message: 'limited' },
  userMutationRateLimit: { windowMs: 60_000, maxRequests: 20, message: 'limited' },
  responders: {},
  global: [],
  route: {
    log: noop,
    error: noop,
    security: noop,
    rateLimit: noop,
    csrf: noop,
    sanitizeBody: noop,
  },
} as unknown as MiddlewaresType;
