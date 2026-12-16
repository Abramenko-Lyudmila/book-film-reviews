import { useState } from 'react';
import { Link } from 'react-router-dom';
import Pager from '../components/Pager';
import { useAuth } from '../auth';
import { useFetch } from '../useFetch';
import type { Paged, ShelfItem, ShelfStatus } from '../types';

const TABS: { value: ShelfStatus | ''; label: string }[] = [
  { value: '', label: 'Усі' },
  { value: 'read', label: 'Прочитано' },
  { value: 'reading', label: 'Читаю' },
  { value: 'want_to_read', label: 'Хочу прочитати' },
];

export default function ShelfPage() {
  const { user } = useAuth();
  const [status, setStatus] = useState<ShelfStatus | ''>('');
  const [page, setPage] = useState(1);

  const qs = new URLSearchParams({ page: String(page), pageSize: '12' });
  if (status) qs.set('status', status);
  const { data, loading, error } = useFetch<Paged<ShelfItem>>(user ? `/me/shelf?${qs}` : null);

  if (!user)
    return (
      <p>
        <Link to="/login">Увійдіть</Link>, щоб бачити свої списки.
      </p>
    );

  return (
    <section>
      <h1>Мої списки</h1>
      <div className="tabs" role="group" aria-label="Фільтр списку">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            className={status === t.value ? 'btn' : 'btn btn-secondary'}
            aria-pressed={status === t.value}
            onClick={() => {
              setStatus(t.value);
              setPage(1);
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && <p role="status">Завантаження…</p>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!loading && !error && data && data.items.length === 0 && <p>У цьому списку поки нічого немає.</p>}

      {data && data.items.length > 0 && (
        <ul className="grid">
          {data.items.map((w) => (
            <li key={w.id}>
              <article className="card">
                <p className="kind">
                  {w.kind === 'book' ? 'Книга' : 'Фільм'}
                  {w.year ? `, ${w.year}` : ''}
                </p>
                <h2>
                  <Link to={`/works/${w.id}`}>{w.title}</Link>
                </h2>
                <p className="hint">{TABS.find((t) => t.value === w.status)?.label}</p>
              </article>
            </li>
          ))}
        </ul>
      )}
      {data && <Pager page={page} total={data.total} pageSize={data.pageSize} onChange={setPage} />}
    </section>
  );
}
