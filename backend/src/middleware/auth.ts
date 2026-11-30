import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { AppError } from '../errors';

export type Role = 'reader' | 'editor' | 'admin';
export interface AuthUser { id: number; role: Role }

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request { user?: AuthUser }
  }
}

// Вимагає заголовок Authorization: Bearer <токен>
export const requireAuth: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(new AppError(401, 'unauthorized', 'Потрібна автентифікація'));
  }
  try {
    const payload = jwt.verify(header.slice(7), config.jwtSecret) as jwt.JwtPayload;
    req.user = { id: Number(payload.sub), role: payload.role as Role };
    next();
  } catch {
    next(new AppError(401, 'invalid-token', 'Недійсний або прострочений токен'));
  }
};

// Перевірка ролі (для редактора каталогу й адміністратора)
export const requireRole = (...roles: Role[]): RequestHandler => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new AppError(403, 'forbidden', 'Недостатньо прав'));
  }
  next();
};
