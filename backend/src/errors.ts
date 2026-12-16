import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';

// Помилки повертаємо у форматі RFC 9457 (application/problem+json)
export class AppError extends Error {
  constructor(
    public status: number,
    public type: string, // стабільний ідентифікатор помилки
    public title: string,
    detail?: string,
  ) {
    super(detail ?? title);
  }
}

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError(404, 'not-found', 'Ресурс не знайдено', `Маршрут ${req.method} ${req.path} не існує`));
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  let status = 500;
  let type = 'internal-error';
  let title = 'Внутрішня помилка сервера';
  let detail: string | undefined;
  let errors: unknown;

  if (err instanceof AppError) {
    status = err.status;
    type = err.type;
    title = err.title;
    detail = err.message;
  } else if (err instanceof ZodError) {
    status = 400;
    type = 'validation-error';
    title = 'Некоректні вхідні дані';
    errors = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
  } else {
    // Деталі 500-ї помилки (і стектрейс) не віддаємо клієнту, тільки в лог
    req.log.error({ err }, 'unhandled error');
  }

  res
    .status(status)
    .type('application/problem+json')
    .json({ type, title, status, detail, instance: req.originalUrl, requestId: req.id, errors });
};
