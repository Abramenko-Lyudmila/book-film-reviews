import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db';
import { setRating } from '../src/services/ratingsService';

// Інтеграційний тест: працює з реальною PostgreSQL (docker compose up -d).
// Створює власний твір і користувачів, наприкінці все видаляє.

const N = 20;
const tag = `test_${Date.now()}`;
let workId: number;
const userIds: number[] = [];

async function actualStats(id: number) {
  const r = await pool.query(
    'SELECT ROUND(AVG(score), 2) AS avg, COUNT(*)::int AS cnt FROM ratings WHERE work_id = $1',
    [id],
  );
  return { avg: Number(r.rows[0].avg), cnt: r.rows[0].cnt as number };
}

async function storedStats(id: number) {
  const r = await pool.query('SELECT avg_rating, ratings_count FROM works WHERE id = $1', [id]);
  return { avg: Number(r.rows[0].avg_rating), cnt: r.rows[0].ratings_count as number };
}

beforeAll(async () => {
  const w = await pool.query(`INSERT INTO works (kind, title, year) VALUES ('book', $1, 2000) RETURNING id`, [
    tag,
  ]);
  workId = w.rows[0].id;
  for (let i = 0; i < N; i++) {
    const u = await pool.query(
      `INSERT INTO users (email, username, password_hash) VALUES ($1, $2, 'x') RETURNING id`,
      [`${tag}_${i}@test.local`, `${tag}_${i}`],
    );
    userIds.push(u.rows[0].id);
  }
});

afterAll(async () => {
  await pool.query('DELETE FROM works WHERE id = $1', [workId]); // оцінки видаляються каскадом
  await pool.query('DELETE FROM users WHERE id = ANY($1)', [userIds]);
  await pool.end();
});

describe('виставлення оцінки', () => {
  it('20 користувачів оцінюють твір одночасно: лічильник і середнє сходяться', async () => {
    // оцінки 1..10, що повторюються: середнє має бути рівно 5.5
    await Promise.all(userIds.map((id, i) => setRating(pool, id, workId, (i % 10) + 1)));

    const stored = await storedStats(workId);
    expect(stored.cnt).toBe(N);
    expect(stored.avg).toBe(5.5);
    expect(stored).toEqual(await actualStats(workId));
  });

  it('один користувач надсилає 10 оцінок одночасно: лишається одна, дубля немає', async () => {
    const user = userIds[0];
    await Promise.all(Array.from({ length: 10 }, (_, i) => setRating(pool, user, workId, (i % 10) + 1)));

    const own = await pool.query(
      'SELECT COUNT(*)::int AS c FROM ratings WHERE user_id = $1 AND work_id = $2',
      [user, workId],
    );
    expect(own.rows[0].c).toBe(1);

    const stored = await storedStats(workId);
    expect(stored.cnt).toBe(N); // кількість оцінок не зросла
    expect(stored).toEqual(await actualStats(workId)); // кеш у works збігається з реальними оцінками
  });

  it('неіснуючий твір: помилка 404 і жодних змін', async () => {
    await expect(setRating(pool, userIds[0], 999_999_999, 5)).rejects.toMatchObject({
      status: 404,
      type: 'work-not-found',
    });
  });
});
