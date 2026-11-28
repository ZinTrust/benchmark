// Benchmark variant: "Fastify-like" ZinTrust.
// Keeps the request-body parser and the error handler (Fastify's default-on
// JSON/text parsers and 404/error handling); removes logging, security headers,
// CORS, rate limiting, CSRF/session work and XSS sanitization. No hooks,
// validation schemas or serializers are added — matching the Fastify app.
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
    security: noop,
    rateLimit: noop,
    csrf: noop,
    sanitizeBody: noop,
  },
} as unknown as MiddlewaresType;
