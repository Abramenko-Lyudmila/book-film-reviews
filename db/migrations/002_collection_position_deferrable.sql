-- Порядкові номери в добірці зсуваються пакетно (UPDATE ... position = position - 1).
-- Звичайне обмеження унікальності перевіряється після кожного рядка й давало б хибні конфлікти,
-- тому робимо його відкладеним: перевірка виконується в кінці транзакції.
ALTER TABLE collection_works DROP CONSTRAINT collection_works_collection_id_position_key;
ALTER TABLE collection_works
  ADD CONSTRAINT uq_collection_position UNIQUE (collection_id, position) DEFERRABLE INITIALLY DEFERRED;
