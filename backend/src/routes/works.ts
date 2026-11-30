import { Router } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth';
import { asyncHandler } from '../middleware/asyncHandler';
import { setRating } from '../services/ratingsService';
import { listWorks } from '../services/worksService';

// Усі вхідні дані перевіряємо схемою на межі сервера
const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.enum(['rating', 'popularity', 'year', 'new']).default('rating'),
  genreId: z.coerce.number().int().positive().optional(),
  year: z.coerce.number().int().min(1800).max(2100).optional(),
});
const idParam = z.object({ id: z.coerce.number().int().positive() });
const ratingBody = z.object({ score: z.number().int().min(1).max(10) });

export function worksRouter(pool: Pool): Router {
  const router = Router();

  router.get('/', asyncHandler(async (req, res) => {
    const query = listQuery.parse(req.query);
    res.json(await listWorks(pool, query));
  }));

  // PUT ідемпотентний: повторне надсилання тієї самої оцінки не створює дубля
  router.put('/:id/rating', requireAuth, asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const { score } = ratingBody.parse(req.body);
    res.json(await setRating(pool, req.user!.id, id, score));
  }));

  return router;
}
