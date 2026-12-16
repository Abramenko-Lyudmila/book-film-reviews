# Резервне копіювання і відновлення бази

Локальна база працює в контейнері `reviews_db` (PostgreSQL 16). Значення `DB_USER` і `DB_NAME`
беруться з файлу `.env` (нижче показано типові `reviews`).

## Резервна копія

```powershell
docker exec reviews_db pg_dump -U reviews -Fc reviews -f /tmp/backup.dump
docker cp reviews_db:/tmp/backup.dump .\backup.dump
```

`-Fc` створює стиснутий формат, який відновлюється через `pg_restore`.
Не використовуйте `>` у PowerShell: воно псує двійковий файл кодуванням.

## Відновлення (перевірка в окремій базі, щоб не чіпати робочу)

```powershell
docker exec reviews_db psql -U reviews -d postgres -c "CREATE DATABASE reviews_restore"
docker cp .\backup.dump reviews_db:/tmp/backup.dump
docker exec reviews_db pg_restore -U reviews -d reviews_restore /tmp/backup.dump
```

## Перевірка, що відновлення вдалося

Кількість рядків у відновленій базі має збігатися з робочою:

```powershell
foreach ($db in 'reviews','reviews_restore') {
  docker exec reviews_db psql -U reviews -d $db -t -c "SELECT (SELECT count(*) FROM works) works, (SELECT count(*) FROM ratings) ratings, (SELECT count(*) FROM reviews) reviews, (SELECT count(*) FROM users) users"
}
```

Після перевірки тестову базу можна видалити:

```powershell
docker exec reviews_db psql -U reviews -d postgres -c "DROP DATABASE reviews_restore"
```

## Повне відновлення робочої бази

Зупинити застосунок, видалити базу, створити порожню, виконати `pg_restore` у неї
(`pg_restore -U reviews -d reviews --clean --if-exists /tmp/backup.dump`).

## Продакшн (Neon)

Neon робить автоматичні знімки історії (point-in-time restore) у межах безкоштовного
плану; для власної копії використовується той самий `pg_dump` з рядком підключення `DATABASE_URL`.
