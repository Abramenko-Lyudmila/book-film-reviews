# Спільнота рецензій на книги та фільми

Курсовий проєкт з дисципліни «Веб-технології та веб-дизайн».
Каталог творів з оцінками й рецензіями (спойлери приховані за замовчуванням).

## Стек

React + TypeScript (Vite) · Node.js + Express + TypeScript · PostgreSQL · Docker · GitHub Actions

## Запуск усього стеку однією командою

1. Скопіюйте `.env.example` у `.env` і задайте значення.
2. `docker compose up --build`
3. Застосунок: http://localhost:3000 (міграції застосовуються автоматично).
4. Тестові дані: `docker compose exec app node dist/scripts/seed.js`
   (користувачі `reader@example.com`, `editor@example.com`, `admin@example.com`, пароль `password123`).

## Демо (Production)

1. Live URL: https://book-film-reviews-1.onrender.com
2. Health check: https://book-film-reviews-1.onrender.com/health
3. Тестові акаунти (пароль `password123`): `reader@example.com`, `editor@example.com`, `admin@example.com`

## Розробка

```
docker compose up -d db          # лише база
cd backend && npm install && npm run migrate && npm run seed && npm run dev   # API на :3000
cd frontend && npm install && npm run dev                                     # інтерфейс на :5173
```

## Перевірки

```
cd backend && npm run typecheck && npm test   # тести потребують запущеної бази
cd frontend && npm run build
```

## Скинути базу з нуля

`docker compose down -v`, потім знову запустити і виконати міграції та сиди.
