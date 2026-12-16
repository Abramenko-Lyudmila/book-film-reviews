import { useState } from 'react';
import { Link } from 'react-router-dom';
import Pager from '../components/Pager';
import { useAuth } from '../auth';
import { useFetch } from '../useFetch';
import type { FeedItem, Paged } from '../types';

export default function FeedPage() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const { data, loading, error } = useFetch<Paged<FeedItem>>(
    user ? `/me/feed?page=${page}&pageSize=15` : null,
  );

  if (!user)
    return (
      <p>
        <Link to="/login">Увійдіть</Link>, щоб бачити стрічку.
      </p>
    );

  return (
    <section>
      <h1>Стрічка активності</h1>
      {loading && <p role="status">Завантаження…</p>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!loading && !error && data && data.items.length === 0 && (
        <p>
          Тут з’являтимуться оцінки та рецензії користувачів, на яких ви підписані. Підпишіться на когось на
          сторінці його профілю.
        </p>
      )}

      {data && data.items.length > 0 && (
        <ul className="reviews">
          {data.items.map((it) => (
            <li key={`${it.type}-${it.id}`}>
              <article className="card">
                <p className="kind">{new Date(it.createdAt).toLocaleString('uk-UA')}</p>
                <p>
                  <Link to={`/users/${it.userId}`}>{it.username}</Link>{' '}
                  {it.type === 'rating' ? `оцінив(ла) на ${it.score}` : 'написав(ла) рецензію на'}{' '}
                  <Link to={`/works/${it.workId}`}>{it.workTitle}</Link>
                </p>
                {it.type === 'review' &&
                  (it.body !== null ? (
                    <p className="review-body">{it.body}</p>
                  ) : (
                    <p className="hint">Рецензія містить спойлери.</p>
                  ))}
              </article>
            </li>
          ))}
        </ul>
      )}
      {data && <Pager page={page} total={data.total} pageSize={data.pageSize} onChange={setPage} />}
    </section>
  );
}
