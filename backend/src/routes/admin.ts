import { Router } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod';
import { asyncHandler } from '../middleware/asyncHandler';
import { requireAuth, requireRole } from '../middleware/auth';
import { activityReport, listUsers, setUserRole } from '../services/adminService';

const usersQuery = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
const idParam = z.object({ id: z.coerce.number().int().positive() });
const roleBody = z.object({ role: z.enum(['reader', 'editor', 'admin']) });
const reportQuery = z.object({ days: z.coerce.number().int().min(1).max(90).default(30) });

// Усі маршрути доступні лише адміністратору
export function adminRouter(pool: Pool): Router {
  const router = Router();
  router.use(requireAuth, requireRole('admin'));

  router.get(
    '/users',
    asyncHandler(async (req, res) => {
      const { q, page, pageSize } = usersQuery.parse(req.query);
      res.json(await listUsers(pool, q, page, pageSize));
    }),
  );

  router.patch(
    '/users/:id/role',
    asyncHandler(async (req, res) => {
      const { id } = idParam.parse(req.params);
      const { role } = roleBody.parse(req.body);
      res.json(await setUserRole(pool, req.user!.id, id, role));
    }),
  );

  router.get(
    '/report',
    asyncHandler(async (req, res) => {
      const { days } = reportQuery.parse(req.query);
      res.json(await activityReport(pool, days));
    }),
  );

  return router;
}
