import { Router } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod';
import { asyncHandler } from '../middleware/asyncHandler';
import { requireAuth, requireRole } from '../middleware/auth';
import { createAuthor, searchAuthors } from '../services/catalogService';

const searchQuery = z.object({ q: z.string().trim().min(1).max(100) });
const authorBody = z.object({
  name: z.string().trim().min(1).max(200),
  bio: z.string().trim().max(5000).nullable().default(null),
  birthYear: z.number().int().min(1000).max(2100).nullable().default(null),
});

export function authorsRouter(pool: Pool): Router {
  const router = Router();

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const { q } = searchQuery.parse(req.query);
      res.json(await searchAuthors(pool, q));
    }),
  );

  router.post(
    '/',
    requireAuth,
    requireRole('editor', 'admin'),
    asyncHandler(async (req, res) => {
      res.status(201).json(await createAuthor(pool, authorBody.parse(req.body)));
    }),
  );

  return router;
}
