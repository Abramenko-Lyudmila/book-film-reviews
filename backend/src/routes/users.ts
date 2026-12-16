import { Router } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod';
import { asyncHandler } from '../middleware/asyncHandler';
import { optionalAuth, requireAuth } from '../middleware/auth';
import { follow, getProfile, listUserReviews, unfollow } from '../services/socialService';

const idParam = z.object({ id: z.coerce.number().int().positive() });
const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export function usersRouter(pool: Pool): Router {
  const router = Router();

  // Профіль публічний; для авторизованого додатково повертаємо isFollowing
  router.get(
    '/:id',
    optionalAuth,
    asyncHandler(async (req, res) => {
      const { id } = idParam.parse(req.params);
      res.json(await getProfile(pool, id, req.user?.id ?? null));
    }),
  );

  router.get(
    '/:id/reviews',
    asyncHandler(async (req, res) => {
      const { id } = idParam.parse(req.params);
      const { page, pageSize } = pageQuery.parse(req.query);
      res.json(await listUserReviews(pool, id, page, pageSize));
    }),
  );

  router.put(
    '/:id/follow',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { id } = idParam.parse(req.params);
      await follow(pool, req.user!.id, id);
      res.status(204).end();
    }),
  );

  router.delete(
    '/:id/follow',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { id } = idParam.parse(req.params);
      await unfollow(pool, req.user!.id, id);
      res.status(204).end();
    }),
  );

  return router;
}
