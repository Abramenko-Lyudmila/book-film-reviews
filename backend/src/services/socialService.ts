import type { Pool } from 'pg';
import { AppError } from '../errors';

interface PgError {
  code?: string;
}

export async function getProfile(pool: Pool, userId: number, viewerId: number | null) {
  const res = await pool.query(
    `SELECT u.id, u.username, u.created_at AS "createdAt",
            (SELECT COUNT(*)::int FROM reviews r WHERE r.user_id = u.id AND NOT r.is_hidden) AS "reviewsCount",
            (SELECT COUNT(*)::int FROM ratings r WHERE r.user_id = u.id) AS "ratingsCount",
            (SELECT COUNT(*)::int FROM follows f WHERE f.followee_id = u.id) AS "followersCount",
            (SELECT COUNT(*)::int FROM follows f WHERE f.follower_id = u.id) AS "followingCount",
            EXISTS (SELECT 1 FROM follows f
                     WHERE f.follower_id = $2::int AND f.followee_id = u.id) AS "isFollowing"
       FROM users u WHERE u.id = $1`,
    [userId, viewerId],
  );
  if (res.rowCount === 0) throw new AppError(404, 'user-not-found', 'Користувача не знайдено');
  return res.rows[0];
}

// Підписка ідемпотентна: повторна підписка нічого не ламає
export async function follow(pool: Pool, followerId: number, followeeId: number) {
  if (followerId === followeeId) {
    throw new AppError(400, 'cannot-follow-self', 'Не можна підписатися на себе');
  }
  try {
    await pool.query(
      'INSERT INTO follows (follower_id, followee_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [followerId, followeeId],
    );
  } catch (e) {
    if ((e as PgError).code === '23503') throw new AppError(404, 'user-not-found', 'Користувача не знайдено');
    throw e;
  }
}

export async function unfollow(pool: Pool, followerId: number, followeeId: number) {
  await pool.query('DELETE FROM follows WHERE follower_id = $1 AND followee_id = $2', [
    followerId,
    followeeId,
  ]);
}

// Рецензії користувача (текст рецензій зі спойлерами не віддаємо, як і в списку під твором)
export async function listUserReviews(pool: Pool, userId: number, page: number, pageSize: number) {
  const total = await pool.query(
    'SELECT COUNT(*)::int AS c FROM reviews WHERE user_id = $1 AND NOT is_hidden',
    [userId],
  );
  const rows = await pool.query(
    `SELECT r.id, r.work_id AS "workId", w.title AS "workTitle",
            r.has_spoilers AS "hasSpoilers",
            CASE WHEN r.has_spoilers THEN NULL ELSE r.body END AS body,
            r.created_at AS "createdAt"
       FROM reviews r JOIN works w ON w.id = r.work_id
      WHERE r.user_id = $1 AND NOT r.is_hidden
      ORDER BY r.created_at DESC, r.id DESC
      LIMIT $2 OFFSET $3`,
    [userId, pageSize, (page - 1) * pageSize],
  );
  return { items: rows.rows, total: total.rows[0].c as number, page, pageSize };
}

// Стрічка: рецензії та оцінки тих, на кого підписаний користувач, від найновіших
export async function getFeed(pool: Pool, userId: number, page: number, pageSize: number) {
  const total = await pool.query(
    `SELECT (SELECT COUNT(*) FROM reviews r
               JOIN follows f ON f.followee_id = r.user_id AND f.follower_id = $1
              WHERE NOT r.is_hidden)
          + (SELECT COUNT(*) FROM ratings rt
               JOIN follows f ON f.followee_id = rt.user_id AND f.follower_id = $1) AS c`,
    [userId],
  );
  const rows = await pool.query(
    `SELECT * FROM (
        SELECT 'review' AS type, r.id, u.id AS "userId", u.username,
               w.id AS "workId", w.title AS "workTitle", NULL::int AS score,
               r.has_spoilers AS "hasSpoilers",
               CASE WHEN r.has_spoilers THEN NULL ELSE r.body END AS body,
               r.created_at AS "createdAt"
          FROM reviews r
          JOIN follows f ON f.followee_id = r.user_id AND f.follower_id = $1
          JOIN users u ON u.id = r.user_id
          JOIN works w ON w.id = r.work_id
         WHERE NOT r.is_hidden
        UNION ALL
        SELECT 'rating', rt.id, u.id, u.username, w.id, w.title, rt.score::int,
               false, NULL, rt.updated_at
          FROM ratings rt
          JOIN follows f ON f.followee_id = rt.user_id AND f.follower_id = $1
          JOIN users u ON u.id = rt.user_id
          JOIN works w ON w.id = rt.work_id
     ) feed
     ORDER BY "createdAt" DESC, type, id DESC
     LIMIT $2 OFFSET $3`,
    [userId, pageSize, (page - 1) * pageSize],
  );
  return { items: rows.rows, total: Number(total.rows[0].c), page, pageSize };
}
