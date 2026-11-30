import { Pool } from 'pg';
import { config } from './config';

// Пул з'єднань: повторно використовує підключення до PostgreSQL
export const pool = new Pool(config.db);
