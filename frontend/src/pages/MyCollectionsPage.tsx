import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, ApiError } from '../api';
import { useAuth } from '../auth';
import { useFetch } from '../useFetch';
import type { CollectionSummary } from '../types';

export default function MyCollectionsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, loading, error } = useFetch<CollectionSummary[]>(user ? '/me/collections' : null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (!user)
    return (
      <p>
        <Link to="/login">Увійдіть</Link>, щоб керувати добірками.
      </p>
    );

  async function create(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError(null);
    try {
      const created = await api<{ id: number }>('/collections', {
        method: 'POST',
        body: { title, description: description || null, isPublic },
      });
      navigate(`/collections/${created.id}`);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.title : 'Не вдалося створити добірку');
      setBusy(false);
    }
  }

  return (
    <section>
      <h1>Мої добірки</h1>

      <form onSubmit={create} className="form narrow">
        <label>
          Назва нової добірки
          <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} />
        </label>
        <label>
          Опис
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            maxLength={2000}
          />
        </label>
        <label className="check">
          <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
          Публічна (видна всім)
        </label>
        {formError && (
          <p role="alert" className="error">
            {formError}
          </p>
        )}
        <button type="submit" className="btn" disabled={busy}>
          Створити
        </button>
      </form>

      {loading && <p role="status">Завантаження…</p>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!loading && !error && data && data.length === 0 && <p>У вас ще немає добірок.</p>}
      {data && data.length > 0 && (
        <ul className="grid">
          {data.map((c) => (
            <li key={c.id}>
              <article className="card">
                <h2>
                  <Link to={`/collections/${c.id}`}>{c.title}</Link>
                </h2>
                <p className="kind">
                  {c.isPublic ? 'Публічна' : 'Приватна'} · творів: {c.worksCount}
                </p>
              </article>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
