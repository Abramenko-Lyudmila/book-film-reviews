import { Router } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod';
import { asyncHandler } from '../middleware/asyncHandler';
import { requireAuth, requireRole } from '../middleware/auth';
import { getReview, setReviewHidden } from '../services/reviewsService';

const idParam = z.object({ id: z.coerce.number().int().positive() });
const hiddenBody = z.object({ hidden: z.boolean() });

export function reviewsRouter(pool: Pool): Router {
  const router = Router();

  // Розкриття рецензії зі спойлерами (дія користувача)
  router.get(
    '/:id',
    asyncHandler(async (req, res) => {
      const { id } = idParam.parse(req.params);
      res.json(await getReview(pool, id));
    }),
  );

  // Лише редактор каталогу та адміністратор
  router.patch(
    '/:id/hidden',
    requireAuth,
    requireRole('editor', 'admin'),
    asyncHandler(async (req, res) => {
      const { id } = idParam.parse(req.params);
      const { hidden } = hiddenBody.parse(req.body);
      res.json(await setReviewHidden(pool, id, hidden));
    }),
  );

  return router;
}
