import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db';
import { mergeWorks } from '../src/services/catalogService';

// Інтеграційний тест злиття дублікатів. Потрібна запущена база з міграціями.
const tag = `mtest_${Date.now()}`;
const users: number[] = [];
let target: number;
let dup: number;
let extra: number;
let genreA: number;
let genreB: number;
let colBoth: number;
let colOnlyDup: number;

async function q<T = any>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await pool.query(sql, params)).rows;
}

beforeAll(async () => {
  for (const n of ['u1', 'u2', 'u3']) {
    users.push(
      (
        await q(`INSERT INTO users (email, username, password_hash) VALUES ($1,$2,'x') RETURNING id`, [
          `${tag}_${n}@t.local`,
          `${tag}_${n}`,
        ])
      )[0].id,
    );
  }
  const mk = async (t: string) =>
    (
      await q(`INSERT INTO works (kind, title, year) VALUES ('book',$1,2000) RETURNING id`, [`${tag}_${t}`])
    )[0].id;
  target = await mk('T');
  dup = await mk('D');
  extra = await mk('E');
  genreA = (await q(`INSERT INTO genres (name) VALUES ($1) RETURNING id`, [`${tag}_A`]))[0].id;
  genreB = (await q(`INSERT INTO genres (name) VALUES ($1) RETURNING id`, [`${tag}_B`]))[0].id;
  await q('INSERT INTO work_genres (work_id, genre_id) VALUES ($1,$2),($3,$4)', [
    target,
    genreA,
    dup,
    genreB,
  ]);

  // u1 оцінив обидва (8 і 4), u2 лише дублікат (6), u3 лише основний (10)
  await q('INSERT INTO ratings (user_id, work_id, score) VALUES ($1,$2,8),($1,$3,4),($4,$3,6),($5,$2,10)', [
    users[0],
    target,
    dup,
    users[1],
    users[2],
  ]);
  await q(`INSERT INTO reviews (user_id, work_id, body) VALUES ($1,$2,'рецензія на дублікат')`, [
    users[0],
    dup,
  ]);
  await q(`INSERT INTO shelf_items (user_id, work_id, status) VALUES ($1,$2,'read'),($1,$3,'want_to_read')`, [
    users[0],
    target,
    dup,
  ]);

  // добірка 1: E(1), D(2), T(3); добірка 2: тільки D(1)
  colBoth = (
    await q(`INSERT INTO collections (owner_id, title, is_public) VALUES ($1,$2,true) RETURNING id`, [
      users[0],
      `${tag}_c1`,
    ])
  )[0].id;
  colOnlyDup = (
    await q(`INSERT INTO collections (owner_id, title, is_public) VALUES ($1,$2,true) RETURNING id`, [
      users[0],
      `${tag}_c2`,
    ])
  )[0].id;
  await q(
    'INSERT INTO collection_works (collection_id, work_id, position) VALUES ($1,$2,1),($1,$3,2),($1,$4,3),($5,$3,1)',
    [colBoth, extra, dup, target, colOnlyDup],
  );

  await mergeWorks(pool, target, dup);
});

afterAll(async () => {
  await q('DELETE FROM users WHERE id = ANY($1)', [users]);
  await q('DELETE FROM works WHERE id = ANY($1)', [[target, dup, extra]]);
  await q('DELETE FROM genres WHERE id = ANY($1)', [[genreA, genreB]]);
  await pool.end();
});

describe('злиття дублікатів творів', () => {
  it('дублікат видалено', async () => {
    expect(await q('SELECT 1 FROM works WHERE id = $1', [dup])).toHaveLength(0);
  });

  it('оцінки об’єднано, подвійна оцінка одного користувача лишає оцінку основного; середнє перераховано', async () => {
    const [w] = await q('SELECT avg_rating::float AS avg, ratings_count AS cnt FROM works WHERE id = $1', [
      target,
    ]);
    expect(w.cnt).toBe(3);
    expect(w.avg).toBeCloseTo(8, 2); // (8 + 6 + 10) / 3
  });

  it('рецензії перенесено на основний твір', async () => {
    expect(await q('SELECT 1 FROM reviews WHERE work_id = $1', [target])).toHaveLength(1);
  });

  it('при конфлікті в особистих списках лишається статус основного твору', async () => {
    const rows = await q('SELECT status FROM shelf_items WHERE user_id = $1 AND work_id = $2', [
      users[0],
      target,
    ]);
    expect(rows).toEqual([{ status: 'read' }]);
  });

  it('жанри об’єднано', async () => {
    const g = (
      await q('SELECT genre_id FROM work_genres WHERE work_id = $1 ORDER BY genre_id', [target])
    ).map((r) => r.genre_id);
    expect(g).toEqual([genreA, genreB].sort((a, b) => a - b));
  });

  it('у добірці з обома творами лишився один, нумерація без «дірок»', async () => {
    const rows = await q(
      'SELECT work_id, position FROM collection_works WHERE collection_id = $1 ORDER BY position',
      [colBoth],
    );
    expect(rows).toEqual([
      { work_id: extra, position: 1 },
      { work_id: target, position: 2 },
    ]);
  });

  it('у добірці тільки з дублікатом тепер основний твір', async () => {
    const rows = await q('SELECT work_id, position FROM collection_works WHERE collection_id = $1', [
      colOnlyDup,
    ]);
    expect(rows).toEqual([{ work_id: target, position: 1 }]);
  });

  it('злиття твору із самим собою відхиляється', async () => {
    await expect(mergeWorks(pool, target, target)).rejects.toMatchObject({ status: 400 });
  });
});
