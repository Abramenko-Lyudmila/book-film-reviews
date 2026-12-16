import fs from 'node:fs';
import path from 'node:path';
import express, { Router, type RequestHandler } from 'express';
import type { Pool } from 'pg';
import { errorHandler, notFoundHandler } from './errors';
import { httpLogger } from './middleware/logging';
import { authRouter } from './routes/auth';
import { adminRouter } from './routes/admin';
import { authorsRouter } from './routes/authors';
import { collectionsRouter } from './routes/collections';
import { genresRouter } from './routes/genres';
import { meRouter } from './routes/me';
import { reviewsRouter } from './routes/reviews';
import { usersRouter } from './routes/users';
import { worksRouter } from './routes/works';

// createApp приймає пул БД, тому в тестах можна підставити тестову базу
export function createApp(pool: Pool) {
  const app = express();
  app.disable('x-powered-by');
  app.use(httpLogger);
  app.use(express.json());

  // Перевірка працездатності (health check)
  const health: RequestHandler = async (_req, res, next) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ok' });
    } catch (err) {
      next(err);
    }
  };
  app.get('/health', health);

  // Увесь API живе під префіксом /api
  const api = Router();
  api.get('/health', health);
  api.use('/auth', authRouter(pool));
  api.use('/genres', genresRouter(pool));
  api.use('/works', worksRouter(pool));
  api.use('/reviews', reviewsRouter(pool));
  api.use('/admin', adminRouter(pool));
  api.use('/authors', authorsRouter(pool));
  api.use('/collections', collectionsRouter(pool));
  api.use('/users', usersRouter(pool));
  api.use('/me', meRouter(pool));
  api.use(notFoundHandler); // невідомий /api/... повертає JSON-помилку 404
  app.use('/api', api);

  // Якщо зібрано фронтенд (Docker / продакшен), цей же сервер віддає його сторінки
  const clientDir = path.resolve(__dirname, '../../frontend/dist');
  if (fs.existsSync(path.join(clientDir, 'index.html'))) {
    app.use(express.static(clientDir));
    app.get('*', (_req, res) => res.sendFile(path.join(clientDir, 'index.html')));
  }

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
