import { Router } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth';
import { asyncHandler } from '../middleware/asyncHandler';
import { createWork, mergeWorks, updateWork } from '../services/catalogService';
import { setRating } from '../services/ratingsService';
import { removeShelf, setShelf } from '../services/shelfService';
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
const workBody = z.object({
  kind: z.enum(['book', 'film']),
  title: z.string().trim().min(1).max(300),
  description: z.string().trim().max(5000).nullable().default(null),
  year: z.number().int().min(1000).max(2100).nullable().default(null),
  genreIds: z.array(z.number().int().positive()).max(20).default([]),
  authorIds: z.array(z.number().int().positive()).max(20).default([]),
});
const workPatch = z
  .object({
    kind: z.enum(['book', 'film']).optional(),
    title: z.string().trim().min(1).max(300).optional(),
    description: z.string().trim().max(5000).optional(),
    year: z.number().int().min(1000).max(2100).optional(),
    genreIds: z.array(z.number().int().positive()).max(20).optional(),
    authorIds: z.array(z.number().int().positive()).max(20).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Потрібно вказати хоча б одне поле' });
const mergeBody = z.object({ duplicateId: z.number().int().positive() });
const shelfBody = z.object({ status: z.enum(['read', 'reading', 'want_to_read']) });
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

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const query = listQuery.parse(req.query);
      res.json(await listWorks(pool, query));
    }),
  );

  // Керування каталогом: редактор каталогу та адміністратор
  router.post(
    '/',
    requireAuth,
    requireRole('editor', 'admin'),
    asyncHandler(async (req, res) => {
      res.status(201).json(await createWork(pool, workBody.parse(req.body)));
    }),
  );

  router.patch(
    '/:id',
    requireAuth,
    requireRole('editor', 'admin'),
    asyncHandler(async (req, res) => {
      const { id } = idParam.parse(req.params);
      res.json(await updateWork(pool, id, workPatch.parse(req.body)));
    }),
  );

  // Злиття дубліката (duplicateId) в твір :id
  router.post(
    '/:id/merge',
    requireAuth,
    requireRole('editor', 'admin'),
    asyncHandler(async (req, res) => {
      const { id } = idParam.parse(req.params);
      const { duplicateId } = mergeBody.parse(req.body);
      res.json(await mergeWorks(pool, id, duplicateId));
    }),
  );

  // optionalAuth: гість бачить твір, а авторизований додатково отримує свою оцінку й свій список
  router.get(
    '/:id',
    optionalAuth,
    asyncHandler(async (req, res) => {
      const { id } = idParam.parse(req.params);
      res.json(await getWork(pool, id, req.user?.id ?? null));
    }),
  );

  router.get(
    '/:id/reviews',
    asyncHandler(async (req, res) => {
      const { id } = idParam.parse(req.params);
      const { page, pageSize } = reviewsQuery.parse(req.query);
      res.json(await listReviews(pool, id, page, pageSize));
    }),
  );

  router.post(
    '/:id/reviews',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { id } = idParam.parse(req.params);
      const { body, hasSpoilers } = reviewBody.parse(req.body);
      res.status(201).json(await createReview(pool, req.user!.id, id, body, hasSpoilers));
    }),
  );

  router.put(
    '/:id/shelf',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { id } = idParam.parse(req.params);
      const { status } = shelfBody.parse(req.body);
      res.json(await setShelf(pool, req.user!.id, id, status));
    }),
  );

  router.delete(
    '/:id/shelf',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { id } = idParam.parse(req.params);
      await removeShelf(pool, req.user!.id, id);
      res.status(204).end();
    }),
  );

  // PUT ідемпотентний: повторне надсилання тієї самої оцінки не створює дубля
  router.put(
    '/:id/rating',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { id } = idParam.parse(req.params);
      const { score } = ratingBody.parse(req.body);
      res.json(await setRating(pool, req.user!.id, id, score));
    }),
  );

  return router;
}
