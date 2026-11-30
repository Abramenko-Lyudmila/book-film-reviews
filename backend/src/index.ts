import { createApp } from './app';
import { config } from './config';
import { pool } from './db';

const app = createApp(pool);
app.listen(config.port, () => {
  console.log(`Сервер запущено: http://localhost:${config.port}`);
});
