import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiError } from '../api';
import Pager from '../components/Pager';
import { useAuth } from '../auth';
import { useFetch } from '../useFetch';
import type { Paged, Profile, UserReview } from '../types';

export default function ProfilePage() {
  const { id } = useParams();
  const userId = Number(id);
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // user?.id у ключі: після входу/виходу профіль завантажується заново (змінюється isFollowing)
  const profile = useFetch<Profile>(`/users/${userId}?v=${user?.id ?? 0}`, reload);
  const reviews = useFetch<Paged<UserReview>>(`/users/${userId}/reviews?page=${page}&pageSize=10`);

  async function toggleFollow(isFollowing: boolean) {
    setBusy(true);
    setActionError(null);
    try {
      await api(`/users/${userId}/follow`, { method: isFollowing ? 'DELETE' : 'PUT' });
      setReload((n) => n + 1);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.title : 'Не вдалося виконати дію');
    } finally {
      setBusy(false);
    }
  }

  if (profile.error)
    return (
      <p role="alert" className="error">
        {profile.error}
      </p>
    );
  if (!profile.data) return <p role="status">Завантаження…</p>;
  const p = profile.data;

  return (
    <section>
      <h1>{p.username}</h1>
      <p className="hint">
        Рецензій: {p.reviewsCount} · Оцінок: {p.ratingsCount} · Підписників: {p.followersCount} · Підписок:{' '}
        {p.followingCount}
      </p>

      {user && user.id !== p.id && (
        <button
          type="button"
          className={p.isFollowing ? 'btn btn-secondary' : 'btn'}
          disabled={busy}
          onClick={() => toggleFollow(p.isFollowing)}
        >
          {p.isFollowing ? 'Відписатися' : 'Підписатися'}
        </button>
      )}
      {actionError && (
        <p role="alert" className="error">
          {actionError}
        </p>
      )}

      <h2>Рецензії</h2>
      {reviews.loading && <p role="status">Завантаження…</p>}
      {reviews.error && (
        <p role="alert" className="error">
          {reviews.error}
        </p>
      )}
      {reviews.data && reviews.data.items.length === 0 && <p>Рецензій поки немає.</p>}
      {reviews.data && reviews.data.items.length > 0 && (
        <ul className="reviews">
          {reviews.data.items.map((r) => (
            <li key={r.id}>
              <article className="card">
                <p className="kind">
                  <Link to={`/works/${r.workId}`}>{r.workTitle}</Link> ·{' '}
                  {new Date(r.createdAt).toLocaleDateString('uk-UA')}
                </p>
                {r.body !== null ? (
                  <p className="review-body">{r.body}</p>
                ) : (
                  <p className="hint">
                    Рецензія містить спойлери.{' '}
                    <Link to={`/works/${r.workId}`}>Відкрити на сторінці твору</Link>
                  </p>
                )}
              </article>
            </li>
          ))}
        </ul>
      )}
      {reviews.data && (
        <Pager page={page} total={reviews.data.total} pageSize={reviews.data.pageSize} onChange={setPage} />
      )}
    </section>
  );
}
