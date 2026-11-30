import { Router } from 'express';
import type { Pool } from 'pg';
import { asyncHandler } from '../middleware/asyncHandler';

export function genresRouter(pool: Pool): Router {
  const router = Router();
  router.get('/', asyncHandler(async (_req, res) => {
    const result = await pool.query('SELECT id, name FROM genres ORDER BY name');
    res.json(result.rows);
  }));
  return router;
}
