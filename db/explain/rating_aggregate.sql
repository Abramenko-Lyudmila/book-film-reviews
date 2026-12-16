-- EXPLAIN до і після індексу для запиту, який перераховує середню оцінку твору
-- (той самий запит виконується у ratingsService.setRating після кожної оцінки).
--
-- Запуск (PowerShell, зовнішня папка проєкту):
--   Get-Content db\explain\rating_aggregate.sql | docker exec -i reviews_db psql -U reviews -d reviews
-- (якщо в .env інші DB_USER / DB_NAME, підставте їх)

\echo '=== ДО: індексу по work_id немає ==='
DROP INDEX IF EXISTS idx_ratings_work;
ANALYZE ratings;
EXPLAIN (ANALYZE, BUFFERS)
SELECT ROUND(AVG(score), 2) AS avg, COUNT(*)::int AS cnt FROM ratings WHERE work_id = 5;

\echo '=== ПІСЛЯ: індекс створено ==='
CREATE INDEX idx_ratings_work ON ratings (work_id);
ANALYZE ratings;
EXPLAIN (ANALYZE, BUFFERS)
SELECT ROUND(AVG(score), 2) AS avg, COUNT(*)::int AS cnt FROM ratings WHERE work_id = 5;
