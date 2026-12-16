import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiError } from '../api';
import { useAuth } from '../auth';
import { useFetch } from '../useFetch';
import type { CollectionSummary, ReviewItem, ReviewListResponse, ShelfStatus, WorkDetails } from '../types';

export default function WorkPage() {
  const { id } = useParams();
  const workId = Number(id);
  const { user } = useAuth();

  const [work, setWork] = useState<WorkDetails | null>(null);
  const [workError, setWorkError] = useState<string | null>(null);
  const [reviews, setReviews] = useState<ReviewListResponse | null>(null);
  const [reviewsError, setReviewsError] = useState<string | null>(null);
  const [reload, setReload] = useState(0); // збільшуємо, щоб перезавантажити рецензії
  const [workReload, setWorkReload] = useState(0); // те саме для даних твору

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
  }, [workId, user?.id, workReload]);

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

  if (workError)
    return (
      <p role="alert" className="error">
        {workError}
      </p>
    );
  if (!work) return <p role="status">Завантаження…</p>;

  const canModerate = user?.role === 'editor' || user?.role === 'admin';

  return (
    <article>
      <p>
        <Link to="/">← До каталогу</Link>
      </p>
      <h1>{work.title}</h1>
      <p className="kind">
        {work.kind === 'book' ? 'Книга' : 'Фільм'}
        {work.year ? `, ${work.year}` : ''}
        {work.authors.length > 0 && ` · ${work.authors.join(', ')}`}
      </p>
      {work.genres.length > 0 && <p className="kind">Жанри: {work.genres.join(', ')}</p>}
      <p className="rating">
        <strong>{work.ratingsCount > 0 ? work.avgRating.toFixed(1) : '—'}</strong>
        <span> / 10 · оцінок: {work.ratingsCount}</span>
      </p>
      {work.myRating !== null && <p className="hint">Ваша оцінка: {work.myRating}</p>}
      {user && <ShelfControl key={work.id} workId={work.id} initial={work.myShelf} />}
      {user && <AddToCollection workId={work.id} />}
      {canModerate && <EditWork work={work} onSaved={() => setWorkReload((n) => n + 1)} />}
      {work.description && <p>{work.description}</p>}

      <section>
        <h2>Рецензії</h2>
        {user ? (
          <ReviewForm workId={workId} onCreated={() => setReload((n) => n + 1)} />
        ) : (
          <p className="hint">
            <Link to="/login">Увійдіть</Link>, щоб написати рецензію
          </p>
        )}

        {reviewsError && (
          <p role="alert" className="error">
            {reviewsError}
          </p>
        )}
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
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          required
          minLength={10}
          maxLength={5000}
          rows={5}
        />
      </label>
      <label className="check">
        <input type="checkbox" checked={hasSpoilers} onChange={(e) => setHasSpoilers(e.target.checked)} />
        Містить спойлери
      </label>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button type="submit" className="btn" disabled={busy}>
        Опублікувати
      </button>
    </form>
  );
}

function ReviewCard({
  review,
  canModerate,
  onHidden,
}: {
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
      <p className="kind">
        <Link to={`/users/${review.authorId}`}>{review.author}</Link> ·{' '}
        {new Date(review.createdAt).toLocaleDateString('uk-UA')}
      </p>
      {body !== null ? (
        <p className="review-body">{body}</p>
      ) : (
        <div className="spoiler">
          <p>Ця рецензія містить спойлери.</p>
          <button type="button" className="btn btn-secondary" onClick={reveal} disabled={busy}>
            Показати
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {canModerate && (
        <button type="button" className="link" onClick={hide} disabled={busy}>
          Приховати рецензію
        </button>
      )}
    </article>
  );
}

const SHELF_LABELS: Record<ShelfStatus, string> = {
  read: 'Прочитано',
  reading: 'Читаю',
  want_to_read: 'Хочу прочитати',
};

// Кнопки особистого списку. Повторне натискання на активну кнопку прибирає твір зі списку.
function ShelfControl({ workId, initial }: { workId: number; initial: ShelfStatus | null }) {
  const [status, setStatus] = useState<ShelfStatus | null>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function choose(next: ShelfStatus | null) {
    setBusy(true);
    setError(null);
    try {
      if (next) await api(`/works/${workId}/shelf`, { method: 'PUT', body: { status: next } });
      else await api(`/works/${workId}/shelf`, { method: 'DELETE' });
      setStatus(next);
    } catch (err) {
      setError(err instanceof ApiError ? err.title : 'Не вдалося зберегти список');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="shelf" role="group" aria-label="Мій список">
      {(Object.keys(SHELF_LABELS) as ShelfStatus[]).map((s) => (
        <button
          key={s}
          type="button"
          className={status === s ? 'btn' : 'btn btn-secondary'}
          aria-pressed={status === s}
          disabled={busy}
          onClick={() => choose(status === s ? null : s)}
        >
          {SHELF_LABELS[s]}
        </button>
      ))}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </div>
  );
}

// Додавання твору в одну з власних добірок
function AddToCollection({ workId }: { workId: number }) {
  const { data } = useFetch<CollectionSummary[]>('/me/collections');
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!data || data.length === 0) {
    return (
      <p className="hint">
        У вас ще немає добірок. <Link to="/me/collections">Створити</Link>
      </p>
    );
  }

  async function add() {
    if (!selected) return;
    setBusy(true);
    setMessage(null);
    try {
      await api(`/collections/${selected}/works/${workId}`, { method: 'PUT' });
      setMessage('Додано до добірки');
    } catch (err) {
      setMessage(err instanceof ApiError ? err.title : 'Не вдалося додати');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="shelf">
      <label>
        Додати до добірки{' '}
        <select value={selected} onChange={(e) => setSelected(e.target.value)}>
          <option value="">Оберіть добірку</option>
          {data.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </label>
      <button type="button" className="btn btn-secondary" disabled={busy || !selected} onClick={add}>
        Додати
      </button>
      {message && (
        <p role="status" className="hint">
          {message}
        </p>
      )}
    </div>
  );
}

// Редагування назви, року та опису (лише редактор каталогу й адміністратор)
function EditWork({ work, onSaved }: { work: WorkDetails; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(work.title);
  const [year, setYear] = useState(work.year ? String(work.year) : '');
  const [description, setDescription] = useState(work.description ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body: Record<string, unknown> = { title, description };
      if (/^\d{4}$/.test(year)) body.year = Number(year);
      await api(`/works/${work.id}`, { method: 'PATCH', body });
      setOpen(false);
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.title : 'Не вдалося зберегти');
    } finally {
      setBusy(false);
    }
  }

  if (!open)
    return (
      <button type="button" className="btn btn-secondary" onClick={() => setOpen(true)}>
        Редагувати твір
      </button>
    );
  return (
    <form onSubmit={save} className="form narrow">
      <label>
        Назва
        <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={300} />
      </label>
      <label>
        Рік
        <input value={year} onChange={(e) => setYear(e.target.value)} inputMode="numeric" maxLength={4} />
      </label>
      <label>
        Опис
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={4}
          maxLength={5000}
        />
      </label>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="shelf">
        <button type="submit" className="btn" disabled={busy}>
          Зберегти
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>
          Скасувати
        </button>
      </div>
    </form>
  );
}
