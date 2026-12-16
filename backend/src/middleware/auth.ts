import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { AppError } from '../errors';

export type Role = 'reader' | 'editor' | 'admin';
export interface AuthUser {
  id: number;
  role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

// Читає токен із заголовка Authorization: Bearer <токен>. Повертає користувача або null.
function readUser(header: string | undefined): AuthUser | null {
  if (!header || !header.startsWith('Bearer ')) return null;
  try {
    const payload = jwt.verify(header.slice(7), config.jwtSecret) as jwt.JwtPayload;
    return { id: Number(payload.sub), role: payload.role as Role };
  } catch {
    return null;
  }
}

// Обов'язкова автентифікація
export const requireAuth: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(new AppError(401, 'unauthorized', 'Потрібна автентифікація'));
  }
  const user = readUser(header);
  if (!user) return next(new AppError(401, 'invalid-token', 'Недійсний або прострочений токен'));
  req.user = user;
  next();
};

// Необов'язкова автентифікація: гість теж може викликати маршрут, а якщо токен є, додаємо req.user
export const optionalAuth: RequestHandler = (req, _res, next) => {
  const user = readUser(req.headers.authorization);
  if (user) req.user = user;
  next();
};

// Перевірка ролі (для редактора каталогу й адміністратора)
export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError(403, 'forbidden', 'Недостатньо прав'));
    }
    next();
  };
