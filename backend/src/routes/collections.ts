import { Router } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod';
import { asyncHandler } from '../middleware/asyncHandler';
import { optionalAuth, requireAuth } from '../middleware/auth';
import {
  addWork,
  createCollection,
  deleteCollection,
  getCollection,
  listPublic,
  moveWork,
  removeWork,
  updateCollection,
} from '../services/collectionsService';

const idParam = z.object({ id: z.coerce.number().int().positive() });
const workParams = z.object({
  id: z.coerce.number().int().positive(),
  workId: z.coerce.number().int().positive(),
});
const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
});
const createBody = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).nullable().default(null),
  isPublic: z.boolean().default(true),
});
const patchBody = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(2000).optional(),
    isPublic: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Потрібно вказати хоча б одне поле' });
const positionBody = z.object({ position: z.number().int().min(1) });

export function collectionsRouter(pool: Pool): Router {
  const router = Router();

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const { page, pageSize } = pageQuery.parse(req.query);
      res.json(await listPublic(pool, page, pageSize));
    }),
  );

  router.post(
    '/',
    requireAuth,
    asyncHandler(async (req, res) => {
      res.status(201).json(await createCollection(pool, req.user!.id, createBody.parse(req.body)));
    }),
  );

  router.get(
    '/:id',
    optionalAuth,
    asyncHandler(async (req, res) => {
      const { id } = idParam.parse(req.params);
      res.json(await getCollection(pool, id, req.user?.id ?? null));
    }),
  );

  router.patch(
    '/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { id } = idParam.parse(req.params);
      res.json(await updateCollection(pool, req.user!.id, id, patchBody.parse(req.body)));
    }),
  );

  router.delete(
    '/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { id } = idParam.parse(req.params);
      await deleteCollection(pool, req.user!.id, id);
      res.status(204).end();
    }),
  );

  router.put(
    '/:id/works/:workId',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { id, workId } = workParams.parse(req.params);
      await addWork(pool, req.user!.id, id, workId);
      res.status(204).end();
    }),
  );

  router.delete(
    '/:id/works/:workId',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { id, workId } = workParams.parse(req.params);
      await removeWork(pool, req.user!.id, id, workId);
      res.status(204).end();
    }),
  );

  router.put(
    '/:id/works/:workId/position',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { id, workId } = workParams.parse(req.params);
      const { position } = positionBody.parse(req.body);
      await moveWork(pool, req.user!.id, id, workId, position);
      res.status(204).end();
    }),
  );

  return router;
}
