import { Router } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod';
import { asyncHandler } from '../middleware/asyncHandler';
import { login, register } from '../services/authService';

const registerBody = z.object({
  email: z.string().email().max(255),
  username: z
    .string()
    .min(3)
    .max(50)
    .regex(/^[\p{L}\p{N}_]+$/u, 'Лише літери, цифри та _'),
  password: z.string().min(8).max(72), // 72 байти: обмеження bcrypt
});
const loginBody = z.object({ email: z.string().email(), password: z.string().min(1) });

export function authRouter(pool: Pool): Router {
  const router = Router();

  router.post(
    '/register',
    asyncHandler(async (req, res) => {
      const body = registerBody.parse(req.body);
      res.status(201).json(await register(pool, body));
    }),
  );

  router.post(
    '/login',
    asyncHandler(async (req, res) => {
      const body = loginBody.parse(req.body);
      res.json(await login(pool, body.email, body.password));
    }),
  );

  return router;
}
