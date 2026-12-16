import { Router } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod';
import { asyncHandler } from '../middleware/asyncHandler';
import { requireAuth, requireRole } from '../middleware/auth';
import { createGenre, deleteGenre, renameGenre } from '../services/adminService';

const idParam = z.object({ id: z.coerce.number().int().positive() });
const genreBody = z.object({ name: z.string().trim().min(1).max(100) });

export function genresRouter(pool: Pool): Router {
  const router = Router();

  // Список жанрів публічний (потрібен для фільтра в каталозі)
  router.get(
    '/',
    asyncHandler(async (_req, res) => {
      const result = await pool.query('SELECT id, name FROM genres ORDER BY name');
      res.json(result.rows);
    }),
  );

  // Керування жанрами: лише адміністратор
  router.post(
    '/',
    requireAuth,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      res.status(201).json(await createGenre(pool, genreBody.parse(req.body).name));
    }),
  );

  router.patch(
    '/:id',
    requireAuth,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const { id } = idParam.parse(req.params);
      res.json(await renameGenre(pool, id, genreBody.parse(req.body).name));
    }),
  );

  router.delete(
    '/:id',
    requireAuth,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const { id } = idParam.parse(req.params);
      await deleteGenre(pool, id);
      res.status(204).end();
    }),
  );

  return router;
}
