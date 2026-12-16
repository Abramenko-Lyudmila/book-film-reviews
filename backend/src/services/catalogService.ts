import type { Pool, PoolClient } from 'pg';
import { AppError } from '../errors';

interface PgError {
  code?: string;
}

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

// Помилка зовнішнього ключа (23503) означає, що вказано неіснуючий жанр або автора
function mapReferenceError(e: unknown): never {
  if ((e as PgError).code === '23503') {
    throw new AppError(400, 'invalid-reference', 'Вказано неіснуючий жанр або автора');
  }
  throw e;
}

export interface WorkInput {
  kind: 'book' | 'film';
  title: string;
  description: string | null;
  year: number | null;
  genreIds: number[];
  authorIds: number[];
}

async function setLinks(c: PoolClient, workId: number, genreIds: number[], authorIds: number[]) {
  await c.query('DELETE FROM work_genres WHERE work_id = $1', [workId]);
  await c.query('DELETE FROM work_authors WHERE work_id = $1', [workId]);
  if (genreIds.length > 0) {
    await c.query(
      'INSERT INTO work_genres (work_id, genre_id) SELECT $1, UNNEST($2::int[]) ON CONFLICT DO NOTHING',
      [workId, genreIds],
    );
  }
  if (authorIds.length > 0) {
    await c.query(
      'INSERT INTO work_authors (work_id, author_id) SELECT $1, UNNEST($2::int[]) ON CONFLICT DO NOTHING',
      [workId, authorIds],
    );
  }
}

export async function createWork(pool: Pool, input: WorkInput) {
  try {
    return await withTx(pool, async (c) => {
      const res = await c.query(
        'INSERT INTO works (kind, title, description, year) VALUES ($1, $2, $3, $4) RETURNING id',
        [input.kind, input.title, input.description, input.year],
      );
      const id = res.rows[0].id as number;
      await setLinks(c, id, input.genreIds, input.authorIds);
      return { id };
    });
  } catch (e) {
    return mapReferenceError(e);
  }
}

export interface WorkPatch {
  kind?: 'book' | 'film';
  title?: string;
  description?: string;
  year?: number;
  genreIds?: number[];
  authorIds?: number[];
}

// Редагування: передані поля змінюються, решта лишається. Жанри й автори, якщо передані, замінюються повністю.
export async function updateWork(pool: Pool, id: number, patch: WorkPatch) {
  try {
    await withTx(pool, async (c) => {
      const res = await c.query(
        `UPDATE works
            SET kind = COALESCE($2::work_kind, kind),
                title = COALESCE($3, title),
                description = COALESCE($4, description),
                year = COALESCE($5, year)
          WHERE id = $1`,
        [id, patch.kind ?? null, patch.title ?? null, patch.description ?? null, patch.year ?? null],
      );
      if (res.rowCount === 0) throw new AppError(404, 'work-not-found', 'Твір не знайдено');

      if (patch.genreIds !== undefined) {
        await c.query('DELETE FROM work_genres WHERE work_id = $1', [id]);
        if (patch.genreIds.length > 0) {
          await c.query(
            'INSERT INTO work_genres (work_id, genre_id) SELECT $1, UNNEST($2::int[]) ON CONFLICT DO NOTHING',
            [id, patch.genreIds],
          );
        }
      }
      if (patch.authorIds !== undefined) {
        await c.query('DELETE FROM work_authors WHERE work_id = $1', [id]);
        if (patch.authorIds.length > 0) {
          await c.query(
            'INSERT INTO work_authors (work_id, author_id) SELECT $1, UNNEST($2::int[]) ON CONFLICT DO NOTHING',
            [id, patch.authorIds],
          );
        }
      }
    });
  } catch (e) {
    return mapReferenceError(e);
  }
  return { id };
}

export async function createAuthor(
  pool: Pool,
  input: { name: string; bio: string | null; birthYear: number | null },
) {
  const res = await pool.query(
    'INSERT INTO authors (name, bio, birth_year) VALUES ($1, $2, $3) RETURNING id, name',
    [input.name, input.bio, input.birthYear],
  );
  return res.rows[0];
}

// Пошук авторів за частиною імені (для підказок у формі)
export async function searchAuthors(pool: Pool, q: string) {
  const escaped = q.replace(/[\\%_]/g, '\\$&'); // символи шаблону LIKE в запиті шукаємо буквально
  const res = await pool.query(
    "SELECT id, name FROM authors WHERE name ILIKE '%' || $1 || '%' ORDER BY name, id LIMIT 20",
    [escaped],
  );
  return res.rows;
}

// Злиття дубліката в основний твір. Усе в одній транзакції: або все переноситься, або нічого.
export async function mergeWorks(pool: Pool, targetId: number, duplicateId: number) {
  if (targetId === duplicateId) {
    throw new AppError(400, 'same-work', 'Не можна злити твір сам із собою');
  }
  return withTx(pool, async (c) => {
    // Блокуємо обидва твори в порядку зростання id: так два паралельні злиття не заблокують одне одного
    const locked = await c.query('SELECT id FROM works WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE', [
      [targetId, duplicateId],
    ]);
    if (locked.rowCount !== 2) throw new AppError(404, 'work-not-found', 'Один із творів не знайдено');

    // Оцінки: якщо користувач оцінив обидва твори, лишається оцінка основного
    await c.query(
      'DELETE FROM ratings r USING ratings t WHERE r.work_id = $2 AND t.work_id = $1 AND t.user_id = r.user_id',
      [targetId, duplicateId],
    );
    await c.query('UPDATE ratings SET work_id = $1 WHERE work_id = $2', [targetId, duplicateId]);

    // Рецензії переносяться всі
    await c.query('UPDATE reviews SET work_id = $1 WHERE work_id = $2', [targetId, duplicateId]);

    // Особисті списки: за конфлікту лишається статус основного твору
    await c.query(
      'DELETE FROM shelf_items s USING shelf_items t WHERE s.work_id = $2 AND t.work_id = $1 AND t.user_id = s.user_id',
      [targetId, duplicateId],
    );
    await c.query('UPDATE shelf_items SET work_id = $1 WHERE work_id = $2', [targetId, duplicateId]);

    // Жанри й автори об'єднуються
    await c.query(
      'INSERT INTO work_genres (work_id, genre_id) SELECT $1, genre_id FROM work_genres WHERE work_id = $2 ON CONFLICT DO NOTHING',
      [targetId, duplicateId],
    );
    await c.query(
      'INSERT INTO work_authors (work_id, author_id) SELECT $1, author_id FROM work_authors WHERE work_id = $2 ON CONFLICT DO NOTHING',
      [targetId, duplicateId],
    );

    // Добірки: якщо в добірці є обидва твори, дубліката прибираємо й зсуваємо нумерацію; інакше замінюємо id
    const dup = await c.query(
      `DELETE FROM collection_works cw USING collection_works t
        WHERE cw.work_id = $2 AND t.work_id = $1 AND t.collection_id = cw.collection_id
        RETURNING cw.collection_id AS "collectionId", cw.position`,
      [targetId, duplicateId],
    );
    for (const row of dup.rows) {
      await c.query(
        'UPDATE collection_works SET position = position - 1 WHERE collection_id = $1 AND position > $2',
        [row.collectionId, row.position],
      );
    }
    await c.query('UPDATE collection_works SET work_id = $1 WHERE work_id = $2', [targetId, duplicateId]);

    await c.query('DELETE FROM works WHERE id = $1', [duplicateId]); // решта зв'язків видаляється каскадом

    // Середній рейтинг і кількість перераховуються з фактичних оцінок
    const stats = await c.query(
      `UPDATE works w
          SET avg_rating = COALESCE(s.avg, 0), ratings_count = COALESCE(s.cnt, 0)
         FROM (SELECT ROUND(AVG(score), 2) AS avg, COUNT(*)::int AS cnt FROM ratings WHERE work_id = $1) s
        WHERE w.id = $1
        RETURNING w.id, w.avg_rating AS "avgRating", w.ratings_count AS "ratingsCount"`,
      [targetId],
    );
    const r = stats.rows[0];
    return { id: r.id as number, avgRating: Number(r.avgRating), ratingsCount: r.ratingsCount as number };
  });
}
