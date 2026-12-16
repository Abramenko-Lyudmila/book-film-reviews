import { Router } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod';
import { asyncHandler } from '../middleware/asyncHandler';
import { requireAuth } from '../middleware/auth';
import { listOwn } from '../services/collectionsService';
import { listShelf } from '../services/shelfService';
import { getFeed } from '../services/socialService';

const shelfQuery = z.object({
  status: z.enum(['read', 'reading', 'want_to_read']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

// Усе, що стосується поточного користувача (потрібен вхід)
export function meRouter(pool: Pool): Router {
  const router = Router();
  router.use(requireAuth);

  router.get(
    '/shelf',
    asyncHandler(async (req, res) => {
      const { status, page, pageSize } = shelfQuery.parse(req.query);
      res.json(await listShelf(pool, req.user!.id, status, page, pageSize));
    }),
  );

  router.get(
    '/collections',
    asyncHandler(async (req, res) => {
      res.json(await listOwn(pool, req.user!.id));
    }),
  );

  router.get(
    '/feed',
    asyncHandler(async (req, res) => {
      const { page, pageSize } = pageQuery.parse(req.query);
      res.json(await getFeed(pool, req.user!.id, page, pageSize));
    }),
  );

  return router;
}
