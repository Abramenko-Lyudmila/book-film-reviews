import fs from 'node:fs';
import path from 'node:path';
import { pool } from '../db';

// Запуск: npm run migrate
// Застосовує SQL-файли з db/migrations по порядку імен. Уже застосовані файли пропускає.
async function main() {
  const dir = process.env.MIGRATIONS_DIR ?? path.resolve(__dirname, '../../../db/migrations');

  await pool.query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       name text PRIMARY KEY,
       applied_at timestamptz NOT NULL DEFAULT now()
     )`,
  );
  const done = new Set(
    (await pool.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name as string),
  );
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    if (done.has(file)) continue;
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    const client = await pool.connect();
    try {
      // Файл міграції і запис про нього виконуються в одній транзакції
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
      await client.query('COMMIT');
      console.log(`Застосовано: ${file}`);
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }
  console.log('Міграції актуальні.');
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
