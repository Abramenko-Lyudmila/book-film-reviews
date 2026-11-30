import { Router } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth';
import { asyncHandler } from '../middleware/asyncHandler';
import { setRating } from '../services/ratingsService';
import { createReview, listReviews } from '../services/reviewsService';
import { getWork, listWorks } from '../services/worksService';

// Усі вхідні дані перевіряємо схемою на межі сервера
const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.enum(['rating', 'popularity', 'year', 'new']).default('rating'),
  genreId: z.coerce.number().int().positive().optional(),
  year: z.coerce.number().int().min(1800).max(2100).optional(),
  minRating: z.coerce.number().min(1).max(10).optional(),
});
const idParam = z.object({ id: z.coerce.number().int().positive() });
const ratingBody = z.object({ score: z.number().int().min(1).max(10) });
const reviewsQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
const reviewBody = z.object({
  body: z.string().trim().min(10).max(5000),
  hasSpoilers: z.boolean().default(false),
});

export function worksRouter(pool: Pool): Router {
  const router = Router();

  router.get('/', asyncHandler(async (req, res) => {
    const query = listQuery.parse(req.query);
    res.json(await listWorks(pool, query));
  }));

  router.get('/:id', asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    res.json(await getWork(pool, id));
  }));

  router.get('/:id/reviews', asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const { page, pageSize } = reviewsQuery.parse(req.query);
    res.json(await listReviews(pool, id, page, pageSize));
  }));

  router.post('/:id/reviews', requireAuth, asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const { body, hasSpoilers } = reviewBody.parse(req.body);
    res.status(201).json(await createReview(pool, req.user!.id, id, body, hasSpoilers));
  }));

  // PUT ідемпотентний: повторне надсилання тієї самої оцінки не створює дубля
  router.put('/:id/rating', requireAuth, asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const { score } = ratingBody.parse(req.body);
    res.json(await setRating(pool, req.user!.id, id, score));
  }));

  return router;
}
