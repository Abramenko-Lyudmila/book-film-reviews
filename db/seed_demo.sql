-- Невелика демонстраційна вибірка, щоб перевірити API. Повні сиди (800 творів тощо) зробимо пізніше.
INSERT INTO genres (name) VALUES ('Фантастика'), ('Драма'), ('Детектив') ON CONFLICT DO NOTHING;

INSERT INTO works (kind, title, description, year) VALUES
  ('book', 'Дюна', 'Класика наукової фантастики.', 1965),
  ('film', 'Зелена миля', 'Драма за романом Стівена Кінга.', 1999),
  ('book', 'Вбивство у «Східному експресі»', 'Детектив Агати Крісті.', 1934);

INSERT INTO work_genres (work_id, genre_id)
SELECT w.id, g.id FROM works w, genres g
WHERE (w.title = 'Дюна' AND g.name = 'Фантастика')
   OR (w.title = 'Зелена миля' AND g.name = 'Драма')
   OR (w.title LIKE 'Вбивство%' AND g.name = 'Детектив');
