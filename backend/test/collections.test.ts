import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db';
import {
  addWork,
  createCollection,
  getCollection,
  moveWork,
  removeWork,
  updateCollection,
} from '../src/services/collectionsService';

// Інтеграційний тест порядку творів у добірці. Потрібна запущена база з міграціями.
const tag = `ctest_${Date.now()}`;
let ownerId: number;
let strangerId: number;
const workIds: number[] = [];
let collectionId: number;

async function order(id = collectionId) {
  const c = await getCollection(pool, id, ownerId);
  return { ids: c.works.map((w) => w.id), positions: c.works.map((w) => w.position) };
}

beforeAll(async () => {
  for (const name of ['owner', 'stranger']) {
    const u = await pool.query(
      `INSERT INTO users (email, username, password_hash) VALUES ($1, $2, 'x') RETURNING id`,
      [`${tag}_${name}@test.local`, `${tag}_${name}`],
    );
    if (name === 'owner') ownerId = u.rows[0].id;
    else strangerId = u.rows[0].id;
  }
  for (let i = 0; i < 3; i++) {
    const w = await pool.query(
      `INSERT INTO works (kind, title, year) VALUES ('book', $1, 2000) RETURNING id`,
      [`${tag}_${i}`],
    );
    workIds.push(w.rows[0].id);
  }
  collectionId = (await createCollection(pool, ownerId, { title: tag, description: null, isPublic: true }))
    .id;
});

afterAll(async () => {
  await pool.query('DELETE FROM users WHERE id = ANY($1)', [[ownerId, strangerId]]); // добірки видаляються каскадом
  await pool.query('DELETE FROM works WHERE id = ANY($1)', [workIds]);
  await pool.end();
});

describe('добірка з порядковими номерами', () => {
  it('твори додаються в порядку додавання, нумерація 1, 2, 3', async () => {
    for (const w of workIds) await addWork(pool, ownerId, collectionId, w);
    expect(await order()).toEqual({ ids: workIds, positions: [1, 2, 3] });
  });

  it('повторне додавання того самого твору не створює дубля', async () => {
    await addWork(pool, ownerId, collectionId, workIds[1]);
    expect((await order()).ids).toHaveLength(3);
  });

  it('переміщення змінює порядок без «дірок» у нумерації', async () => {
    await moveWork(pool, ownerId, collectionId, workIds[2], 1);
    expect(await order()).toEqual({ ids: [workIds[2], workIds[0], workIds[1]], positions: [1, 2, 3] });
  });

  it('видалення зсуває нумерацію наступних творів', async () => {
    await removeWork(pool, ownerId, collectionId, workIds[2]);
    expect(await order()).toEqual({ ids: [workIds[0], workIds[1]], positions: [1, 2] });
  });

  it('одночасне додавання трьох творів дає номери рівно 1, 2, 3', async () => {
    const other = (
      await createCollection(pool, ownerId, { title: `${tag}_2`, description: null, isPublic: false })
    ).id;
    await Promise.all(workIds.map((w) => addWork(pool, ownerId, other, w)));
    const { positions } = await order(other);
    expect(positions).toEqual([1, 2, 3]);
  });

  it('чужий користувач не може змінити добірку: 404, як ніби її немає', async () => {
    await expect(addWork(pool, strangerId, collectionId, workIds[0])).rejects.toMatchObject({ status: 404 });
    await expect(
      updateCollection(pool, strangerId, collectionId, { title: 'зламано' }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('приватна добірка невидима для чужого користувача', async () => {
    await updateCollection(pool, ownerId, collectionId, { isPublic: false });
    await expect(getCollection(pool, collectionId, strangerId)).rejects.toMatchObject({ status: 404 });
    await expect(getCollection(pool, collectionId, null)).rejects.toMatchObject({ status: 404 });
  });
});
