# Спільнота рецензій на книги та фільми

Курсовий проєкт з дисципліни «Веб-технології та веб-дизайн».

## Стек
React · Node.js/Express · PostgreSQL · Docker

## Запуск бази даних
1. Скопіюйте `.env.example` у `.env`.
2. Виконайте: `docker compose up -d`
3. Перевірка: `docker exec -it reviews_db psql -U reviews -d reviews -c "\dt"`
   (має показати список таблиць).

## Скинути базу з нуля
`docker compose down -v && docker compose up -d`
