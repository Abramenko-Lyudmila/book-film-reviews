import { randomUUID } from 'node:crypto';
import pinoHttp from 'pino-http';

// Структуровані JSON-логи + наскрізний ідентифікатор запиту (X-Request-Id)
export const httpLogger = pinoHttp({
  genReqId: (req, res) => {
    const incoming = req.headers['x-request-id'];
    const id = typeof incoming === 'string' && incoming ? incoming : randomUUID();
    res.setHeader('X-Request-Id', id);
    return id;
  },
  // Секрети та заголовки авторизації не потрапляють у логи
  redact: ['req.headers.authorization', 'req.headers.cookie'],
});
