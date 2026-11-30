import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../api';
import { useAuth } from '../auth';
import type { WorkItem, WorkListResponse } from '../types';

const PAGE_SIZE = 12;
const SORTS = [
  { value: 'rating', label: 'За рейтингом' },
  { value: 'popularity', label: 'За популярністю' },
  { value: 'year', label: 'За роком' },
  { value: 'new', label: 'Нові' },
];

export default function CatalogPage() {
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState('rating');
  const [data, setData] = useState<WorkListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Завантаження списку; при зміні сторінки чи сортування старий запит скасовується
  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    api<WorkListResponse>(`/works?page=${page}&pageSize=${PAGE_SIZE}&sort=${sort}`, { signal: ctrl.signal })
      .then(setData)
      .catch((e: unknown) => {
        if ((e as Error).name === 'AbortError') return;
        setError(e instanceof ApiError ? e.title : 'Не вдалося завантажити каталог');
      })
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });
    return () => ctrl.abort();
  }, [page, sort]);

  // Після оцінки оновлюємо картку без перезавантаження сторінки
  function handleRated(id: number, avgRating: number, ratingsCount: number) {
    setData((d) => d && {
      ...d,
      items: d.items.map((w) => (w.id === id ? { ...w, avgRating, ratingsCount } : w)),
    });
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <section>
      <h1>Каталог</h1>

      <div className="toolbar">
        <label>
          Сортування{' '}
          <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
            {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </label>
      </div>

      {/* Три окремі стани: завантаження, помилка, порожній результат */}
      {loading && <p role="status">Завантаження…</p>}
      {error && <p role="alert" className="error">{error}</p>}
      {!loading && !error && data && data.items.length === 0 && <p>Нічого не знайдено.</p>}

      {!error && data && data.items.length > 0 && (
        <ul className="grid">
          {data.items.map((w) => (
            <li key={w.id}><WorkCard work={w} onRated={handleRated} /></li>
          ))}
        </ul>
      )}

      {data && totalPages > 1 && (
        <nav className="pager" aria-label="Сторінки">
          <button type="button" className="btn btn-secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Назад</button>
          <span>Сторінка {page} з {totalPages}</span>
          <button type="button" className="btn btn-secondary" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Далі</button>
        </nav>
      )}
    </section>
  );
}

function WorkCard({ work, onRated }: {
  work: WorkItem;
  onRated: (id: number, avg: number, count: number) => void;
}) {
  const { user } = useAuth();
  const [score, setScore] = useState(8);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const res = await api<{ score: number; avgRating: number; ratingsCount: number }>(
        `/works/${work.id}/rating`,
        { method: 'PUT', body: { score } },
      );
      onRated(work.id, res.avgRating, res.ratingsCount);
      setMessage(`Вашу оцінку збережено: ${res.score}`);
    } catch (err) {
      setMessage(err instanceof ApiError ? err.title : 'Не вдалося зберегти оцінку');
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="card">
      <p className="kind">{work.kind === 'book' ? 'Книга' : 'Фільм'}{work.year ? `, ${work.year}` : ''}</p>
      <h2><Link to={`/works/${work.id}`}>{work.title}</Link></h2>
      <p className="rating">
        <strong>{work.ratingsCount > 0 ? work.avgRating.toFixed(1) : '—'}</strong>
        <span> / 10 · оцінок: {work.ratingsCount}</span>
      </p>

      {user ? (
        <form onSubmit={submit} className="rate-form">
          <label>
            Ваша оцінка{' '}
            <select value={score} onChange={(e) => setScore(Number(e.target.value))}>
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <button type="submit" className="btn" disabled={busy}>Оцінити</button>
        </form>
      ) : (
        <p className="hint"><Link to="/login">Увійдіть</Link>, щоб оцінити</p>
      )}
      {message && <p role="status" className="hint">{message}</p>}
    </article>
  );
}
