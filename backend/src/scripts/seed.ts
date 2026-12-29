import bcrypt from 'bcryptjs';
import { pool } from '../db';
import { generateSeed } from './seedData';

// Запуск: npm run seed
// УВАГА: спершу очищає всі таблиці й заповнює їх заново (усі користувачі мають пароль password123).
async function main() {
  const d = generateSeed();
  const hash = await bcrypt.hash('password123', 10);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('TRUNCATE users, authors, genres, works RESTART IDENTITY CASCADE');

    // WITH ORDINALITY + ORDER BY гарантують, що id видаються в тому ж порядку, що й у масивах
    await client.query(
      `INSERT INTO users (email, username, role, password_hash)
       SELECT e, u, r::user_role, $4::text
         FROM unnest($1::text[], $2::text[], $3::text[]) WITH ORDINALITY AS t(e, u, r, ord)
        ORDER BY ord`,
      [d.users.map((x) => x.email), d.users.map((x) => x.username), d.users.map((x) => x.role), hash],
    );

    await client.query(
      `INSERT INTO authors (name, bio, birth_year)
       SELECT n, b, y FROM unnest($1::text[], $2::text[], $3::int[]) WITH ORDINALITY AS t(n, b, y, ord)
        ORDER BY ord`,
      [d.authors.map((x) => x.name), d.authors.map((x) => x.bio), d.authors.map((x) => x.birthYear)],
    );

    await client.query(
      `INSERT INTO genres (name)
       SELECT n FROM unnest($1::text[]) WITH ORDINALITY AS t(n, ord) ORDER BY ord`,
      [d.genres],
    );

    await client.query(
      `INSERT INTO works (kind, title, description, year, created_at)
       SELECT k::work_kind, t, de, y, now() - make_interval(days => dg)
         FROM unnest($1::text[], $2::text[], $3::text[], $4::int[], $5::int[])
              WITH ORDINALITY AS x(k, t, de, y, dg, ord)
        ORDER BY ord`,
      [
        d.works.map((w) => w.kind),
        d.works.map((w) => w.title),
        d.works.map((w) => w.description),
        d.works.map((w) => w.year),
        d.works.map((w) => w.daysAgo),
      ],
    );

    await client.query(
      'INSERT INTO work_genres (work_id, genre_id) SELECT * FROM unnest($1::int[], $2::int[])',
      [d.workGenres.map((x) => x[0]), d.workGenres.map((x) => x[1])],
    );
    await client.query(
      'INSERT INTO work_authors (work_id, author_id) SELECT * FROM unnest($1::int[], $2::int[])',
      [d.workAuthors.map((x) => x[0]), d.workAuthors.map((x) => x[1])],
    );
    await client.query(
      `INSERT INTO ratings (user_id, work_id, score, created_at, updated_at)
       SELECT u, w, s, now() - make_interval(days => dg), now() - make_interval(days => dg)
         FROM unnest($1::int[], $2::int[], $3::int[], $4::int[]) AS t(u, w, s, dg)`,
      [
        d.ratings.map((x) => x.userId),
        d.ratings.map((x) => x.workId),
        d.ratings.map((x) => x.score),
        d.ratings.map((x) => x.daysAgo),
      ],
    );
    await client.query(
      `INSERT INTO reviews (user_id, work_id, body, has_spoilers, created_at)
       SELECT u, w, b, s, now() - make_interval(days => dg)
         FROM unnest($1::int[], $2::int[], $3::text[], $4::boolean[], $5::int[]) AS t(u, w, b, s, dg)`,
      [
        d.reviews.map((x) => x.userId),
        d.reviews.map((x) => x.workId),
        d.reviews.map((x) => x.body),
        d.reviews.map((x) => x.hasSpoilers),
        d.reviews.map((x) => x.daysAgo),
      ],
    );

    // Середній рейтинг і кількість оцінок рахуємо з фактичних оцінок
    await client.query(
      `UPDATE works w SET avg_rating = s.avg, ratings_count = s.cnt
         FROM (SELECT work_id, ROUND(AVG(score), 2) AS avg, COUNT(*)::int AS cnt
                 FROM ratings GROUP BY work_id) s
        WHERE w.id = s.work_id`,
    );

    await client.query('COMMIT');
    console.log(
      `Готово: ${d.users.length} користувачів, ${d.authors.length} авторів, ${d.works.length} творів, ${d.ratings.length} оцінок, ${d.reviews.length} рецензій.`,
    );
    console.log('Вхід: reader@example.com / editor@example.com / admin@example.com, пароль password123');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
