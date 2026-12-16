import type { Pool, PoolClient } from 'pg';
import { AppError } from '../errors';

const notFound = () => new AppError(404, 'collection-not-found', 'Добірку не знайдено');

// Виконує функцію в транзакції: або всі зміни, або жодної
async function withTx<T>(pool: Pool, fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

// Блокує добірку й перевіряє власника. Чужа та неіснуюча добірки дають однакову помилку 404,
// тому відповідь не підтверджує існування чужого ресурсу.
async function lockOwned(c: PoolClient, collectionId: number, userId: number) {
  const res = await c.query('SELECT owner_id FROM collections WHERE id = $1 FOR UPDATE', [collectionId]);
  if (res.rowCount === 0 || res.rows[0].owner_id !== userId) throw notFound();
}

export interface CollectionInput {
  title: string;
  description: string | null;
  isPublic: boolean;
}

export async function createCollection(pool: Pool, ownerId: number, input: CollectionInput) {
  const res = await pool.query(
    `INSERT INTO collections (owner_id, title, description, is_public)
     VALUES ($1, $2, $3, $4)
     RETURNING id, title, description, is_public AS "isPublic", created_at AS "createdAt"`,
    [ownerId, input.title, input.description, input.isPublic],
  );
  return res.rows[0];
}

const SUMMARY_SQL = `
  SELECT c.id, c.title, c.description, c.is_public AS "isPublic", c.created_at AS "createdAt",
         u.id AS "ownerId", u.username AS "ownerName",
         (SELECT COUNT(*)::int FROM collection_works cw WHERE cw.collection_id = c.id) AS "worksCount"
    FROM collections c JOIN users u ON u.id = c.owner_id`;

// Публічні добірки всіх користувачів
export async function listPublic(pool: Pool, page: number, pageSize: number) {
  const total = await pool.query('SELECT COUNT(*)::int AS c FROM collections WHERE is_public');
  const rows = await pool.query(
    `${SUMMARY_SQL} WHERE c.is_public ORDER BY c.created_at DESC, c.id DESC LIMIT $1 OFFSET $2`,
    [pageSize, (page - 1) * pageSize],
  );
  return { items: rows.rows, total: total.rows[0].c as number, page, pageSize };
}

// Усі добірки поточного користувача (разом із приватними)
export async function listOwn(pool: Pool, userId: number) {
  const rows = await pool.query(
    `${SUMMARY_SQL} WHERE c.owner_id = $1 ORDER BY c.created_at DESC, c.id DESC LIMIT 200`,
    [userId],
  );
  return rows.rows;
}

export async function getCollection(pool: Pool, id: number, viewerId: number | null) {
  const head = await pool.query(`${SUMMARY_SQL} WHERE c.id = $1 AND (c.is_public OR c.owner_id = $2::int)`, [
    id,
    viewerId,
  ]);
  if (head.rowCount === 0) throw notFound(); // приватна чужа добірка виглядає як неіснуюча
  const works = await pool.query(
    `SELECT w.id, w.kind, w.title, w.year, w.avg_rating AS "avgRating",
            w.ratings_count AS "ratingsCount", cw.position
       FROM collection_works cw JOIN works w ON w.id = cw.work_id
      WHERE cw.collection_id = $1
      ORDER BY cw.position`,
    [id],
  );
  return {
    ...head.rows[0],
    works: works.rows.map((w) => ({ ...w, avgRating: Number(w.avgRating) })),
  } as {
    id: number;
    title: string;
    description: string | null;
    isPublic: boolean;
    ownerId: number;
    ownerName: string;
    works: { id: number; position: number }[];
  };
}

export async function updateCollection(
  pool: Pool,
  userId: number,
  id: number,
  patch: { title?: string; description?: string; isPublic?: boolean },
) {
  const res = await pool.query(
    `UPDATE collections
        SET title = COALESCE($3, title),
            description = COALESCE($4, description),
            is_public = COALESCE($5, is_public)
      WHERE id = $1 AND owner_id = $2
      RETURNING id, title, description, is_public AS "isPublic"`,
    [id, userId, patch.title ?? null, patch.description ?? null, patch.isPublic ?? null],
  );
  if (res.rowCount === 0) throw notFound();
  return res.rows[0];
}

export async function deleteCollection(pool: Pool, userId: number, id: number) {
  const res = await pool.query('DELETE FROM collections WHERE id = $1 AND owner_id = $2', [id, userId]);
  if (res.rowCount === 0) throw notFound();
}

// Додає твір в кінець добірки. Блокування добірки гарантує, що два одночасні запити
// не отримають однаковий порядковий номер. Повторне додавання нічого не змінює.
export async function addWork(pool: Pool, userId: number, collectionId: number, workId: number) {
  await withTx(pool, async (c) => {
    await lockOwned(c, collectionId, userId);
    const work = await c.query('SELECT 1 FROM works WHERE id = $1', [workId]);
    if (work.rowCount === 0) throw new AppError(404, 'work-not-found', 'Твір не знайдено');
    await c.query(
      `INSERT INTO collection_works (collection_id, work_id, position)
       SELECT $1, $2, COALESCE(MAX(position), 0) + 1 FROM collection_works WHERE collection_id = $1
       ON CONFLICT (collection_id, work_id) DO NOTHING`,
      [collectionId, workId],
    );
  });
}

// Прибирає твір і зсуває номери наступних, щоб нумерація лишалась 1, 2, 3...
export async function removeWork(pool: Pool, userId: number, collectionId: number, workId: number) {
  await withTx(pool, async (c) => {
    await lockOwned(c, collectionId, userId);
    const del = await c.query(
      'DELETE FROM collection_works WHERE collection_id = $1 AND work_id = $2 RETURNING position',
      [collectionId, workId],
    );
    if (del.rowCount && del.rowCount > 0) {
      await c.query(
        'UPDATE collection_works SET position = position - 1 WHERE collection_id = $1 AND position > $2',
        [collectionId, del.rows[0].position],
      );
    }
  });
}

// Переміщує твір на нову позицію, а решту зсуває. Це працює завдяки відкладеному обмеженню унікальності.
export async function moveWork(
  pool: Pool,
  userId: number,
  collectionId: number,
  workId: number,
  newPosition: number,
) {
  await withTx(pool, async (c) => {
    await lockOwned(c, collectionId, userId);
    const cur = await c.query(
      'SELECT position FROM collection_works WHERE collection_id = $1 AND work_id = $2',
      [collectionId, workId],
    );
    if (cur.rowCount === 0) throw new AppError(404, 'work-not-in-collection', 'Твору немає в добірці');
    const count = await c.query('SELECT COUNT(*)::int AS n FROM collection_works WHERE collection_id = $1', [
      collectionId,
    ]);
    const from: number = cur.rows[0].position;
    const to = Math.min(Math.max(newPosition, 1), count.rows[0].n as number);

    if (to > from) {
      await c.query(
        'UPDATE collection_works SET position = position - 1 WHERE collection_id = $1 AND position > $2 AND position <= $3',
        [collectionId, from, to],
      );
    } else if (to < from) {
      await c.query(
        'UPDATE collection_works SET position = position + 1 WHERE collection_id = $1 AND position >= $2 AND position < $3',
        [collectionId, to, from],
      );
    }
    await c.query('UPDATE collection_works SET position = $3 WHERE collection_id = $1 AND work_id = $2', [
      collectionId,
      workId,
      to,
    ]);
  });
}
