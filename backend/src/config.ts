import path from 'node:path';
import dotenv from 'dotenv';
import type { PoolConfig } from 'pg';

// .env лежить у корені проєкту, на рівень вище за папку backend (у Docker і CI змінні задаються оточенням)
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Не задано змінну оточення ${name}`);
  return value;
}

// Хмарні бази (Neon, Render) дають одне посилання DATABASE_URL; локально використовуємо окремі змінні
function dbConfig(): PoolConfig {
  if (process.env.DATABASE_URL) {
    return {
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
    };
  }
  return {
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 5432),
    user: required('DB_USER'),
    password: required('DB_PASSWORD'),
    database: required('DB_NAME'),
  };
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  jwtSecret: required('JWT_SECRET'),
  db: dbConfig(),
};
