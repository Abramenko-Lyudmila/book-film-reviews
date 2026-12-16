import type { Pool } from 'pg';
import { AppError } from '../errors';

interface PgError {
  code?: string;
}

export async function createGenre(pool: Pool, name: string) {
  try {
    const res = await pool.query('INSERT INTO genres (name) VALUES ($1) RETURNING id, name', [name]);
    return res.rows[0];
  } catch (e) {
    if ((e as PgError).code === '23505') throw new AppError(409, 'genre-exists', 'Такий жанр уже є');
    throw e;
  }
}

export async function renameGenre(pool: Pool, id: number, name: string) {
  try {
    const res = await pool.query('UPDATE genres SET name = $2 WHERE id = $1 RETURNING id, name', [id, name]);
    if (res.rowCount === 0) throw new AppError(404, 'genre-not-found', 'Жанр не знайдено');
    return res.rows[0];
  } catch (e) {
    if ((e as PgError).code === '23505') throw new AppError(409, 'genre-exists', 'Такий жанр уже є');
    throw e;
  }
}

export async function deleteGenre(pool: Pool, id: number) {
  const res = await pool.query('DELETE FROM genres WHERE id = $1', [id]);
  if (res.rowCount === 0) throw new AppError(404, 'genre-not-found', 'Жанр не знайдено');
}

export async function listUsers(pool: Pool, q: string | undefined, page: number, pageSize: number) {
  const escaped = q ? q.replace(/[\\%_]/g, '\\$&') : null;
  const where = "($1::text IS NULL OR username ILIKE '%' || $1 || '%' OR email ILIKE '%' || $1 || '%')";
  const total = await pool.query(`SELECT COUNT(*)::int AS c FROM users WHERE ${where}`, [escaped]);
  const rows = await pool.query(
    `SELECT id, username, email, role, created_at AS "createdAt"
       FROM users WHERE ${where} ORDER BY id LIMIT $2 OFFSET $3`,
    [escaped, pageSize, (page - 1) * pageSize],
  );
  return { items: rows.rows, total: total.rows[0].c as number, page, pageSize };
}

// Зміна ролі. Адміністратор не може змінити роль собі, щоб випадково не втратити доступ.
export async function setUserRole(
  pool: Pool,
  actorId: number,
  userId: number,
  role: 'reader' | 'editor' | 'admin',
) {
  if (actorId === userId) {
    throw new AppError(400, 'cannot-change-own-role', 'Не можна змінити власну роль');
  }
  const res = await pool.query('UPDATE users SET role = $2 WHERE id = $1 RETURNING id, username, role', [
    userId,
    role,
  ]);
  if (res.rowCount === 0) throw new AppError(404, 'user-not-found', 'Користувача не знайдено');
  return res.rows[0];
}

// Звіт активності за останні N днів
export async function activityReport(pool: Pool, days: number) {
  const daily = await pool.query(
    `SELECT to_char(d, 'YYYY-MM-DD') AS day,
            (SELECT COUNT(*)::int FROM users   WHERE created_at::date = d::date) AS users,
            (SELECT COUNT(*)::int FROM ratings WHERE created_at::date = d::date) AS ratings,
            (SELECT COUNT(*)::int FROM reviews WHERE created_at::date = d::date) AS reviews
       FROM generate_series((current_date - ($1::int - 1))::timestamp, current_date::timestamp, interval '1 day') AS d
      ORDER BY d`,
    [days],
  );
  const totals = await pool.query(
    `SELECT (SELECT COUNT(*)::int FROM users) AS users,
            (SELECT COUNT(*)::int FROM works) AS works,
            (SELECT COUNT(*)::int FROM ratings) AS ratings,
            (SELECT COUNT(*)::int FROM reviews) AS reviews,
            (SELECT COUNT(*)::int FROM reviews WHERE is_hidden) AS "hiddenReviews"`,
  );
  const topWorks = await pool.query(
    `SELECT id, title, ratings_count AS "ratingsCount", avg_rating AS "avgRating"
       FROM works ORDER BY ratings_count DESC, id LIMIT 5`,
  );
  const topReviewers = await pool.query(
    `SELECT u.id, u.username, COUNT(*)::int AS reviews
       FROM reviews r JOIN users u ON u.id = r.user_id
      GROUP BY u.id ORDER BY reviews DESC, u.id LIMIT 5`,
  );
  return {
    days,
    totals: totals.rows[0],
    daily: daily.rows,
    topWorks: topWorks.rows.map((w) => ({ ...w, avgRating: Number(w.avgRating) })),
    topReviewers: topReviewers.rows,
  };
}
