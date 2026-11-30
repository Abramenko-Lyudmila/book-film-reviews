import type { Pool } from 'pg';

// Бізнес-логіка не знає про HTTP: її можна викликати з тесту без запуску сервера.

export type WorkSort = 'rating' | 'popularity' | 'year' | 'new';

export interface ListWorksParams {
  page: number;
  pageSize: number;
  sort: WorkSort;
  genreId?: number;
  year?: number;
}

export interface WorkListItem {
  id: number;
  kind: 'book' | 'film';
  title: string;
  year: number | null;
  avgRating: number;
  ratingsCount: number;
}

// Білий список сортувань: у ORDER BY ніколи не підставляємо рядок від користувача
const ORDER_BY: Record<WorkSort, string> = {
  rating: 'w.avg_rating DESC, w.id',
  popularity: 'w.ratings_count DESC, w.id',
  year: 'w.year DESC NULLS LAST, w.id',
  new: 'w.created_at DESC, w.id',
};

export async function listWorks(pool: Pool, p: ListWorksParams) {
  const where: string[] = [];
  const params: unknown[] = [];

  if (p.genreId !== undefined) {
    params.push(p.genreId);
    where.push(`EXISTS (SELECT 1 FROM work_genres wg WHERE wg.work_id = w.id AND wg.genre_id = $${params.length})`);
  }
  if (p.year !== undefined) {
    params.push(p.year);
    where.push(`w.year = $${params.length}`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  // Параметризовані запити ($1, $2...) захищають від SQL-ін'єкцій
  const totalRes = await pool.query<{ count: string }>(
    `SELECT COUNT(*) AS count FROM works w ${whereSql}`,
    params,
  );

  const limitIdx = params.length + 1;
  const offsetIdx = params.length + 2;
  const rowsRes = await pool.query(
    `SELECT w.id, w.kind, w.title, w.year,
            w.avg_rating AS "avgRating", w.ratings_count AS "ratingsCount"
       FROM works w
       ${whereSql}
      ORDER BY ${ORDER_BY[p.sort]}
      LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
    [...params, p.pageSize, (p.page - 1) * p.pageSize],
  );

  const items: WorkListItem[] = rowsRes.rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    title: r.title,
    year: r.year,
    avgRating: Number(r.avgRating), // NUMERIC приходить з pg рядком
    ratingsCount: r.ratingsCount,
  }));

  return { items, total: Number(totalRes.rows[0].count), page: p.page, pageSize: p.pageSize };
}
