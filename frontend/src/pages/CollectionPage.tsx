import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../api';
import { useAuth } from '../auth';
import { useFetch } from '../useFetch';
import type { CollectionDetail } from '../types';

export default function CollectionPage() {
  const { id } = useParams();
  const collectionId = Number(id);
  const { user } = useAuth();
  const navigate = useNavigate();
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // user?.id у адресі: після входу/виходу добірка завантажується заново
  const { data, loading, error } = useFetch<CollectionDetail>(
    `/collections/${collectionId}?v=${user?.id ?? 0}`,
    reload,
  );

  // Виконує дію на сервері й перезавантажує добірку
  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    setActionError(null);
    try {
      await fn();
      setReload((n) => n + 1);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.title : 'Не вдалося виконати дію');
    } finally {
      setBusy(false);
    }
  }

  if (error)
    return (
      <p role="alert" className="error">
        {error}
      </p>
    );
  if (!data) return loading ? <p role="status">Завантаження…</p> : null;

  const isOwner = user?.id === data.ownerId;
  const last = data.works.length;

  return (
    <section>
      <p>
        <Link to="/collections">← До добірок</Link>
      </p>
      <h1>{data.title}</h1>
      <p className="kind">
        Автор: <Link to={`/users/${data.ownerId}`}>{data.ownerName}</Link> ·{' '}
        {data.isPublic ? 'публічна' : 'приватна'}
      </p>
      {data.description && <p>{data.description}</p>}

      {isOwner && (
        <div className="shelf">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busy}
            onClick={() =>
              act(() =>
                api(`/collections/${collectionId}`, { method: 'PATCH', body: { isPublic: !data.isPublic } }),
              )
            }
          >
            {data.isPublic ? 'Зробити приватною' : 'Зробити публічною'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busy}
            onClick={async () => {
              if (!window.confirm('Видалити цю добірку?')) return;
              await act(() => api(`/collections/${collectionId}`, { method: 'DELETE' }));
              navigate('/me/collections');
            }}
          >
            Видалити добірку
          </button>
        </div>
      )}
      {actionError && (
        <p role="alert" className="error">
          {actionError}
        </p>
      )}

      {data.works.length === 0 && <p>У добірці поки немає творів. Додайте їх зі сторінки твору.</p>}
      {data.works.length > 0 && (
        <ol className="ordered">
          {data.works.map((w) => (
            <li key={w.id}>
              <article className="card row">
                <div>
                  <strong>{w.position}.</strong> <Link to={`/works/${w.id}`}>{w.title}</Link>
                  <span className="kind">
                    {' '}
                    · {w.kind === 'book' ? 'книга' : 'фільм'}
                    {w.year ? `, ${w.year}` : ''}
                  </span>
                </div>
                {isOwner && (
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      aria-label={`Підняти «${w.title}» вище`}
                      disabled={busy || w.position === 1}
                      onClick={() =>
                        act(() =>
                          api(`/collections/${collectionId}/works/${w.id}/position`, {
                            method: 'PUT',
                            body: { position: w.position - 1 },
                          }),
                        )
                      }
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      aria-label={`Опустити «${w.title}» нижче`}
                      disabled={busy || w.position === last}
                      onClick={() =>
                        act(() =>
                          api(`/collections/${collectionId}/works/${w.id}/position`, {
                            method: 'PUT',
                            body: { position: w.position + 1 },
                          }),
                        )
                      }
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="link"
                      disabled={busy}
                      onClick={() =>
                        act(() => api(`/collections/${collectionId}/works/${w.id}`, { method: 'DELETE' }))
                      }
                    >
                      Прибрати
                    </button>
                  </div>
                )}
              </article>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
