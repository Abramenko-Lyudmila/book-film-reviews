import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiError } from '../api';
import { useAuth } from '../auth';
import type { ReviewItem, ReviewListResponse, WorkDetails } from '../types';

export default function WorkPage() {
  const { id } = useParams();
  const workId = Number(id);
  const { user } = useAuth();

  const [work, setWork] = useState<WorkDetails | null>(null);
  const [workError, setWorkError] = useState<string | null>(null);
  const [reviews, setReviews] = useState<ReviewListResponse | null>(null);
  const [reviewsError, setReviewsError] = useState<string | null>(null);
  const [reload, setReload] = useState(0); // збільшуємо, щоб перезавантажити рецензії

  useEffect(() => {
    const ctrl = new AbortController();
    setWork(null);
    setWorkError(null);
    api<WorkDetails>(`/works/${workId}`, { signal: ctrl.signal })
      .then(setWork)
      .catch((e: unknown) => {
        if ((e as Error).name === 'AbortError') return;
        setWorkError(e instanceof ApiError ? e.title : 'Не вдалося завантажити твір');
      });
    return () => ctrl.abort();
  }, [workId]);

  useEffect(() => {
    const ctrl = new AbortController();
    setReviewsError(null);
    api<ReviewListResponse>(`/works/${workId}/reviews`, { signal: ctrl.signal })
      .then(setReviews)
      .catch((e: unknown) => {
        if ((e as Error).name === 'AbortError') return;
        setReviewsError(e instanceof ApiError ? e.title : 'Не вдалося завантажити рецензії');
      });
    return () => ctrl.abort();
  }, [workId, reload]);

  if (workError) return <p role="alert" className="error">{workError}</p>;
  if (!work) return <p role="status">Завантаження…</p>;

  const canModerate = user?.role === 'editor' || user?.role === 'admin';

  return (
    <article>
      <p><Link to="/">← До каталогу</Link></p>
      <h1>{work.title}</h1>
      <p className="kind">
        {work.kind === 'book' ? 'Книга' : 'Фільм'}{work.year ? `, ${work.year}` : ''}
        {work.authors.length > 0 && ` · ${work.authors.join(', ')}`}
      </p>
      {work.genres.length > 0 && <p className="kind">Жанри: {work.genres.join(', ')}</p>}
      <p className="rating">
        <strong>{work.ratingsCount > 0 ? work.avgRating.toFixed(1) : '—'}</strong>
        <span> / 10 · оцінок: {work.ratingsCount}</span>
      </p>
      {work.description && <p>{work.description}</p>}

      <section>
        <h2>Рецензії</h2>
        {user ? (
          <ReviewForm workId={workId} onCreated={() => setReload((n) => n + 1)} />
        ) : (
          <p className="hint"><Link to="/login">Увійдіть</Link>, щоб написати рецензію</p>
        )}

        {reviewsError && <p role="alert" className="error">{reviewsError}</p>}
        {!reviewsError && !reviews && <p role="status">Завантаження рецензій…</p>}
        {reviews && reviews.items.length === 0 && <p>Рецензій поки немає.</p>}
        {reviews && reviews.items.length > 0 && (
          <ul className="reviews">
            {reviews.items.map((r) => (
              <li key={r.id}>
                <ReviewCard review={r} canModerate={canModerate} onHidden={() => setReload((n) => n + 1)} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  );
}

function ReviewForm({ workId, onCreated }: { workId: number; onCreated: () => void }) {
  const [body, setBody] = useState('');
  const [hasSpoilers, setHasSpoilers] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(`/works/${workId}/reviews`, { method: 'POST', body: { body, hasSpoilers } });
      setBody('');
      setHasSpoilers(false);
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.title : 'Не вдалося зберегти рецензію');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="form">
      <label>
        Ваша рецензія
        <textarea value={body} onChange={(e) => setBody(e.target.value)} required minLength={10} maxLength={5000} rows={5} />
      </label>
      <label className="check">
        <input type="checkbox" checked={hasSpoilers} onChange={(e) => setHasSpoilers(e.target.checked)} />
        Містить спойлери
      </label>
      {error && <p role="alert" className="error">{error}</p>}
      <button type="submit" className="btn" disabled={busy}>Опублікувати</button>
    </form>
  );
}

function ReviewCard({ review, canModerate, onHidden }: {
  review: ReviewItem;
  canModerate: boolean;
  onHidden: () => void;
}) {
  const [body, setBody] = useState<string | null>(review.body);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Спойлер розкривається лише дією користувача: текст завантажується окремим запитом
  async function reveal() {
    setBusy(true);
    setError(null);
    try {
      const full = await api<ReviewItem>(`/reviews/${review.id}`);
      setBody(full.body);
    } catch (err) {
      setError(err instanceof ApiError ? err.title : 'Не вдалося завантажити рецензію');
    } finally {
      setBusy(false);
    }
  }

  async function hide() {
    setBusy(true);
    setError(null);
    try {
      await api(`/reviews/${review.id}/hidden`, { method: 'PATCH', body: { hidden: true } });
      onHidden();
    } catch (err) {
      setError(err instanceof ApiError ? err.title : 'Не вдалося приховати рецензію');
      setBusy(false);
    }
  }

  return (
    <article className="card">
      <p className="kind">{review.author} · {new Date(review.createdAt).toLocaleDateString('uk-UA')}</p>
      {body !== null ? (
        <p className="review-body">{body}</p>
      ) : (
        <div className="spoiler">
          <p>Ця рецензія містить спойлери.</p>
          <button type="button" className="btn btn-secondary" onClick={reveal} disabled={busy}>Показати</button>
        </div>
      )}
      {error && <p role="alert" className="error">{error}</p>}
      {canModerate && (
        <button type="button" className="link" onClick={hide} disabled={busy}>Приховати рецензію</button>
      )}
    </article>
  );
}
