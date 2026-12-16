import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api';
import Pager from '../components/Pager';
import { useAuth } from '../auth';
import { useFetch } from '../useFetch';
import type { ActivityReport, AdminUser, Genre, Paged } from '../types';

type Tab = 'genres' | 'users' | 'report';

export default function AdminPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>('genres');

  if (!user || user.role !== 'admin') {
    return (
      <p role="alert" className="error">
        Ця сторінка доступна лише адміністратору.
      </p>
    );
  }

  const tabs: { value: Tab; label: string }[] = [
    { value: 'genres', label: 'Жанри' },
    { value: 'users', label: 'Користувачі' },
    { value: 'report', label: 'Звіт активності' },
  ];

  return (
    <section>
      <h1>Адміністрування</h1>
      <div className="tabs" role="group" aria-label="Розділи">
        {tabs.map((t) => (
          <button
            key={t.value}
            type="button"
            className={tab === t.value ? 'btn' : 'btn btn-secondary'}
            aria-pressed={tab === t.value}
            onClick={() => setTab(t.value)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'genres' && <GenresAdmin />}
      {tab === 'users' && <UsersAdmin />}
      {tab === 'report' && <ReportAdmin />}
    </section>
  );
}

function errText(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.title : fallback;
}

function GenresAdmin() {
  const [reload, setReload] = useState(0);
  const { data, loading, error } = useFetch<Genre[]>('/genres', reload);
  const [name, setName] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  async function run(fn: () => Promise<unknown>) {
    setMessage(null);
    try {
      await fn();
      setReload((n) => n + 1);
    } catch (err) {
      setMessage(errText(err, 'Не вдалося виконати дію'));
    }
  }

  async function add(e: FormEvent) {
    e.preventDefault();
    await run(() => api('/genres', { method: 'POST', body: { name } }));
    setName('');
  }

  return (
    <div>
      <form onSubmit={add} className="shelf">
        <label>
          Новий жанр <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} />
        </label>
        <button type="submit" className="btn">
          Додати
        </button>
      </form>
      {message && (
        <p role="alert" className="error">
          {message}
        </p>
      )}
      {loading && !data && <p role="status">Завантаження…</p>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {data && (
        <ul className="ordered">
          {data.map((g) => (
            <li key={g.id}>
              <div className="card row">
                <span>{g.name}</span>
                <span className="row-actions">
                  <button
                    type="button"
                    className="link"
                    onClick={() => {
                      const next = window.prompt('Нова назва жанру', g.name);
                      if (next && next.trim())
                        void run(() =>
                          api(`/genres/${g.id}`, { method: 'PATCH', body: { name: next.trim() } }),
                        );
                    }}
                  >
                    Перейменувати
                  </button>
                  <button
                    type="button"
                    className="link"
                    onClick={() => {
                      if (window.confirm(`Видалити жанр «${g.name}»? Він зникне зі всіх творів.`))
                        void run(() => api(`/genres/${g.id}`, { method: 'DELETE' }));
                    }}
                  >
                    Видалити
                  </button>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function UsersAdmin() {
  const { user: me } = useAuth();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const qs = new URLSearchParams({ page: String(page), pageSize: '20' });
  if (q.trim()) qs.set('q', q.trim());
  const { data, loading, error } = useFetch<Paged<AdminUser>>(`/admin/users?${qs}`, reload);

  async function changeRole(id: number, role: string) {
    setMessage(null);
    try {
      await api(`/admin/users/${id}/role`, { method: 'PATCH', body: { role } });
      setMessage('Роль змінено. Вона набуде чинності після повторного входу користувача.');
      setReload((n) => n + 1);
    } catch (err) {
      setMessage(errText(err, 'Не вдалося змінити роль'));
    }
  }

  return (
    <div>
      <label>
        Пошук (ім’я або пошта)
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
      </label>
      {message && (
        <p role="status" className="hint">
          {message}
        </p>
      )}
      {loading && !data && <p role="status">Завантаження…</p>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {data && data.items.length === 0 && <p>Нікого не знайдено.</p>}
      {data && data.items.length > 0 && (
        <ul className="ordered">
          {data.items.map((u) => (
            <li key={u.id}>
              <div className="card row">
                <span>
                  {u.username} <span className="kind">· {u.email}</span>
                </span>
                <label>
                  <span className="visually-hidden">Роль користувача {u.username}</span>
                  <select
                    value={u.role}
                    disabled={u.id === me?.id}
                    onChange={(e) => void changeRole(u.id, e.target.value)}
                  >
                    <option value="reader">Читач</option>
                    <option value="editor">Редактор</option>
                    <option value="admin">Адміністратор</option>
                  </select>
                </label>
              </div>
            </li>
          ))}
        </ul>
      )}
      {data && <Pager page={page} total={data.total} pageSize={data.pageSize} onChange={setPage} />}
    </div>
  );
}

function ReportAdmin() {
  const [days, setDays] = useState(30);
  const { data, loading, error } = useFetch<ActivityReport>(`/admin/report?days=${days}`);

  return (
    <div>
      <label>
        Період{' '}
        <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={7}>7 днів</option>
          <option value={30}>30 днів</option>
          <option value={90}>90 днів</option>
        </select>
      </label>
      {loading && !data && <p role="status">Завантаження…</p>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {data && (
        <>
          <h2>Усього</h2>
          <p>
            Користувачів: {data.totals.users} · Творів: {data.totals.works} · Оцінок: {data.totals.ratings} ·
            Рецензій: {data.totals.reviews} (прихованих: {data.totals.hiddenReviews})
          </p>

          <h2>За днями</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Дата</th>
                  <th>Нові користувачі</th>
                  <th>Оцінки</th>
                  <th>Рецензії</th>
                </tr>
              </thead>
              <tbody>
                {data.daily.map((d) => (
                  <tr key={d.day}>
                    <td>{d.day}</td>
                    <td>{d.users}</td>
                    <td>{d.ratings}</td>
                    <td>{d.reviews}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2>Найпопулярніші твори</h2>
          <ol>
            {data.topWorks.map((w) => (
              <li key={w.id}>
                {w.title}: оцінок {w.ratingsCount}, середня {w.avgRating.toFixed(1)}
              </li>
            ))}
          </ol>
          <h2>Найактивніші рецензенти</h2>
          <ol>
            {data.topReviewers.map((r) => (
              <li key={r.id}>
                {r.username}: рецензій {r.reviews}
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
