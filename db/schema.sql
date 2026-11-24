-- =====================================================
-- Спільнота рецензій на книги та фільми: схема PostgreSQL
-- =====================================================

-- Ролі користувачів: reader, editor, admin (гість не має акаунта)
CREATE TYPE user_role AS ENUM ('reader', 'editor', 'admin');
-- Тип твору
CREATE TYPE work_kind AS ENUM ('book', 'film');
-- Статус у особистому списку
CREATE TYPE shelf_status AS ENUM ('read', 'reading', 'want_to_read');

CREATE TABLE users (
    id            SERIAL PRIMARY KEY,
    email         VARCHAR(255) NOT NULL UNIQUE,
    username      VARCHAR(50)  NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,          -- ніколи не зберігаємо пароль у відкритому вигляді
    role          user_role    NOT NULL DEFAULT 'reader',
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE authors (
    id        SERIAL PRIMARY KEY,
    name      VARCHAR(200) NOT NULL,
    bio       TEXT,
    birth_year INT
);

CREATE TABLE genres (
    id   SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE works (
    id            SERIAL PRIMARY KEY,
    kind          work_kind    NOT NULL,
    title         VARCHAR(300) NOT NULL,
    description   TEXT,
    year          INT,
    -- Денормалізовані поля: оновлюються в тій самій транзакції, що й оцінка
    avg_rating    NUMERIC(4,2) NOT NULL DEFAULT 0,
    ratings_count INT          NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- ---------- Зв'язки багато-до-багатьох ----------
CREATE TABLE work_genres (
    work_id  INT NOT NULL REFERENCES works(id)  ON DELETE CASCADE,
    genre_id INT NOT NULL REFERENCES genres(id) ON DELETE CASCADE,
    PRIMARY KEY (work_id, genre_id)
);

CREATE TABLE work_authors (
    work_id   INT NOT NULL REFERENCES works(id)   ON DELETE CASCADE,
    author_id INT NOT NULL REFERENCES authors(id) ON DELETE CASCADE,
    PRIMARY KEY (work_id, author_id)
);

-- ---------- Оцінки ----------
CREATE TABLE ratings (
    id         SERIAL PRIMARY KEY,
    user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    work_id    INT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
    score      SMALLINT NOT NULL CHECK (score BETWEEN 1 AND 10),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- ГОЛОВНЕ: одна оцінка на користувача і твір гарантується базою, а не кодом
    CONSTRAINT uq_rating_user_work UNIQUE (user_id, work_id)
);

-- ---------- Рецензії ----------
CREATE TABLE reviews (
    id           SERIAL PRIMARY KEY,
    user_id      INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    work_id      INT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
    body         TEXT NOT NULL,
    has_spoilers BOOLEAN NOT NULL DEFAULT FALSE,  -- позначка автора
    is_hidden    BOOLEAN NOT NULL DEFAULT FALSE,  -- приховав редактор
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Добірки (М:М з порядковим номером) ----------
CREATE TABLE collections (
    id         SERIAL PRIMARY KEY,
    owner_id   INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title      VARCHAR(200) NOT NULL,
    description TEXT,
    is_public  BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE collection_works (
    collection_id INT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    work_id       INT NOT NULL REFERENCES works(id)       ON DELETE CASCADE,
    position      INT NOT NULL,                            -- порядковий номер у добірці
    PRIMARY KEY (collection_id, work_id),
    UNIQUE (collection_id, position)
);

-- ---------- Особисті списки читача ----------
CREATE TABLE shelf_items (
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    work_id INT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
    status  shelf_status NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, work_id)
);

-- ---------- Підписки на рецензентів ----------
CREATE TABLE follows (
    follower_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    followee_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (follower_id, followee_id),
    CHECK (follower_id <> followee_id)                     -- не можна підписатись на себе
);

-- ---------- Індекси для фільтрів, сортування та стрічки ----------
CREATE INDEX idx_works_year        ON works (year);
CREATE INDEX idx_works_avg_rating  ON works (avg_rating DESC);
CREATE INDEX idx_works_popularity  ON works (ratings_count DESC);
CREATE INDEX idx_reviews_work      ON reviews (work_id, created_at DESC);
CREATE INDEX idx_reviews_user      ON reviews (user_id, created_at DESC);
CREATE INDEX idx_ratings_work      ON ratings (work_id);
CREATE INDEX idx_work_genres_genre ON work_genres (genre_id);

-- =====================================================
-- ПРИКЛАД: виставлення оцінки з перерахунком рейтингу
-- Виконується в ОДНІЙ транзакції (в коді: BEGIN ... COMMIT)
-- $1 = user_id, $2 = work_id, $3 = score
-- =====================================================
-- BEGIN;
--   -- блокуємо рядок твору, щоб паралельні оцінки йшли по черзі
--   SELECT id FROM works WHERE id = $2 FOR UPDATE;
--
--   -- вставка або заміна попередньої оцінки того ж користувача
--   INSERT INTO ratings (user_id, work_id, score)
--   VALUES ($1, $2, $3)
--   ON CONFLICT (user_id, work_id)
--   DO UPDATE SET score = EXCLUDED.score, updated_at = now();
--
--   -- перерахунок із фактичних оцінок (завжди узгоджено)
--   UPDATE works w
--   SET avg_rating    = s.avg,
--       ratings_count = s.cnt
--   FROM (SELECT ROUND(AVG(score), 2) AS avg, COUNT(*) AS cnt
--         FROM ratings WHERE work_id = $2) s
--   WHERE w.id = $2;
-- COMMIT;
