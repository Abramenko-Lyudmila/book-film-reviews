import type { Pool } from 'pg';
import { AppError } from '../errors';

export type ShelfStatus = 'read' | 'reading' | 'want_to_read';
interface PgError {
  code?: string;
}

// Один твір може бути лише в одному списку користувача: PRIMARY KEY (user_id, work_id)
export async function setShelf(pool: Pool, userId: number, workId: number, status: ShelfStatus) {
  try {
    const res = await pool.query(
      `INSERT INTO shelf_items (user_id, work_id, status)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, work_id)
       DO UPDATE SET status = EXCLUDED.status, updated_at = now()
       RETURNING work_id AS "workId", status`,
      [userId, workId, status],
    );
    return res.rows[0];
  } catch (e) {
    if ((e as PgError).code === '23503') throw new AppError(404, 'work-not-found', 'Твір не знайдено');
    throw e;
  }
}

export async function removeShelf(pool: Pool, userId: number, workId: number) {
  await pool.query('DELETE FROM shelf_items WHERE user_id = $1 AND work_id = $2', [userId, workId]);
}

export async function listShelf(
  pool: Pool,
  userId: number,
  status: ShelfStatus | undefined,
  page: number,
  pageSize: number,
) {
  const params: unknown[] = [userId];
  let where = 'si.user_id = $1';
  if (status) {
    params.push(status);
    where += ` AND si.status = $${params.length}`;
  }
  const total = await pool.query(`SELECT COUNT(*)::int AS c FROM shelf_items si WHERE ${where}`, params);
  const rows = await pool.query(
    `SELECT w.id, w.kind, w.title, w.year, w.avg_rating AS "avgRating",
            w.ratings_count AS "ratingsCount", si.status
       FROM shelf_items si JOIN works w ON w.id = si.work_id
      WHERE ${where}
      ORDER BY si.updated_at DESC, w.id
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, pageSize, (page - 1) * pageSize],
  );
  return {
    items: rows.rows.map((r) => ({ ...r, avgRating: Number(r.avgRating) })),
    total: total.rows[0].c as number,
    page,
    pageSize,
  };
}
