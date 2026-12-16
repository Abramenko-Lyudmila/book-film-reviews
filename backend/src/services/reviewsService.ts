import type { Pool } from 'pg';
import { AppError } from '../errors';

interface PgError {
  code?: string;
}

export interface ReviewRow {
  id: number;
  author: string;
  authorId: number;
  hasSpoilers: boolean;
  body: string | null;
  createdAt: string;
}

// У списку текст рецензії зі спойлерами НЕ передається взагалі (body = null),
// тому він не потрапляє в мережу, поки користувач сам його не розкриє.
export async function listReviews(pool: Pool, workId: number, page: number, pageSize: number) {
  const total = await pool.query(
    'SELECT COUNT(*)::int AS c FROM reviews WHERE work_id = $1 AND NOT is_hidden',
    [workId],
  );
  const rows = await pool.query(
    `SELECT r.id, u.username AS author, u.id AS "authorId", r.has_spoilers AS "hasSpoilers",
            CASE WHEN r.has_spoilers THEN NULL ELSE r.body END AS body,
            r.created_at AS "createdAt"
       FROM reviews r
       JOIN users u ON u.id = r.user_id
      WHERE r.work_id = $1 AND NOT r.is_hidden
      ORDER BY r.created_at DESC, r.id DESC
      LIMIT $2 OFFSET $3`,
    [workId, pageSize, (page - 1) * pageSize],
  );
  return { items: rows.rows as ReviewRow[], total: total.rows[0].c as number, page, pageSize };
}

// Розкриття рецензії: повний текст, навіть якщо в ній є спойлери
export async function getReview(pool: Pool, id: number) {
  const res = await pool.query(
    `SELECT r.id, u.username AS author, u.id AS "authorId", r.has_spoilers AS "hasSpoilers",
            r.body, r.created_at AS "createdAt"
       FROM reviews r JOIN users u ON u.id = r.user_id
      WHERE r.id = $1 AND NOT r.is_hidden`,
    [id],
  );
  if (res.rowCount === 0) throw new AppError(404, 'review-not-found', 'Рецензію не знайдено');
  return res.rows[0] as ReviewRow;
}

export async function createReview(
  pool: Pool,
  userId: number,
  workId: number,
  body: string,
  hasSpoilers: boolean,
) {
  try {
    const res = await pool.query(
      `INSERT INTO reviews (user_id, work_id, body, has_spoilers)
       VALUES ($1, $2, $3, $4)
       RETURNING id, has_spoilers AS "hasSpoilers", created_at AS "createdAt"`,
      [userId, workId, body, hasSpoilers],
    );
    return res.rows[0];
  } catch (e) {
    // 23503 = порушення зовнішнього ключа: такого твору немає
    if ((e as PgError).code === '23503') {
      throw new AppError(404, 'work-not-found', 'Твір не знайдено');
    }
    throw e;
  }
}

// Редактор каталогу приховує/повертає рецензію
export async function setReviewHidden(pool: Pool, id: number, hidden: boolean) {
  const res = await pool.query(
    'UPDATE reviews SET is_hidden = $2 WHERE id = $1 RETURNING id, is_hidden AS "isHidden"',
    [id, hidden],
  );
  if (res.rowCount === 0) throw new AppError(404, 'review-not-found', 'Рецензію не знайдено');
  return res.rows[0];
}
