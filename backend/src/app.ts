import express from 'express';
import type { Pool } from 'pg';
import { errorHandler, notFoundHandler } from './errors';
import { httpLogger } from './middleware/logging';
import { authRouter } from './routes/auth';
import { genresRouter } from './routes/genres';
import { reviewsRouter } from './routes/reviews';
import { worksRouter } from './routes/works';

// createApp приймає пул БД, тому в тестах можна підставити тестову базу
export function createApp(pool: Pool) {
  const app = express();
  app.disable('x-powered-by');
  app.use(httpLogger);
  app.use(express.json());

  // Перевірка працездатності (health check)
  app.get('/health', async (_req, res, next) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ok' });
    } catch (err) {
      next(err);
    }
  });

  app.use('/auth', authRouter(pool));
  app.use('/genres', genresRouter(pool));
  app.use('/works', worksRouter(pool));
  app.use('/reviews', reviewsRouter(pool));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
