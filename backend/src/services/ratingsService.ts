import type { Pool } from 'pg';
import { AppError } from '../errors';

// Виставлення оцінки з перерахунком середнього рейтингу.
// Усе відбувається в ОДНІЙ транзакції, інакше середнє й кількість оцінок розійдуться з реальними оцінками.
export async function setRating(pool: Pool, userId: number, workId: number, score: number) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Блокуємо рядок твору: паралельні оцінки цього твору виконуються по черзі
    const lock = await client.query('SELECT id FROM works WHERE id = $1 FOR UPDATE', [workId]);
    if (lock.rowCount === 0) {
      throw new AppError(404, 'work-not-found', 'Твір не знайдено');
    }

    // Нова оцінка або заміна попередньої. Унікальний індекс (user_id, work_id) не дає створити дубль.
    await client.query(
      `INSERT INTO ratings (user_id, work_id, score)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, work_id)
       DO UPDATE SET score = EXCLUDED.score, updated_at = now()`,
      [userId, workId, score],
    );

    // Перерахунок із фактичних оцінок, тож результат завжди узгоджений
    const upd = await client.query(
      `UPDATE works w
          SET avg_rating = s.avg, ratings_count = s.cnt
         FROM (SELECT ROUND(AVG(score), 2) AS avg, COUNT(*)::int AS cnt
                 FROM ratings WHERE work_id = $1) s
        WHERE w.id = $1
        RETURNING w.avg_rating AS "avgRating", w.ratings_count AS "ratingsCount"`,
      [workId],
    );

    await client.query('COMMIT');
    return {
      score,
      avgRating: Number(upd.rows[0].avgRating),
      ratingsCount: upd.rows[0].ratingsCount as number,
    };
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}
