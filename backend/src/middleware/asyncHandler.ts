import type { RequestHandler } from 'express';

// Express 4 сам не ловить помилки з async-обробників; ця обгортка передає їх в errorHandler
export const asyncHandler =
  (fn: RequestHandler): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
