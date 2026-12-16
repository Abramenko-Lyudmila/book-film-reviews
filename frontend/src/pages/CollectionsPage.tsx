import { useState } from 'react';
import { Link } from 'react-router-dom';
import Pager from '../components/Pager';
import { useFetch } from '../useFetch';
import type { CollectionSummary, Paged } from '../types';

// Публічні добірки доступні всім, навіть гостям
export default function CollectionsPage() {
  const [page, setPage] = useState(1);
  const { data, loading, error } = useFetch<Paged<CollectionSummary>>(
    `/collections?page=${page}&pageSize=12`,
  );

  return (
    <section>
      <h1>Добірки</h1>
      {loading && <p role="status">Завантаження…</p>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!loading && !error && data && data.items.length === 0 && <p>Публічних добірок поки немає.</p>}
      {data && data.items.length > 0 && (
        <ul className="grid">
          {data.items.map((c) => (
            <li key={c.id}>
              <article className="card">
                <h2>
                  <Link to={`/collections/${c.id}`}>{c.title}</Link>
                </h2>
                <p className="kind">
                  Автор: <Link to={`/users/${c.ownerId}`}>{c.ownerName}</Link> · творів: {c.worksCount}
                </p>
                {c.description && <p>{c.description}</p>}
              </article>
            </li>
          ))}
        </ul>
      )}
      {data && <Pager page={page} total={data.total} pageSize={data.pageSize} onChange={setPage} />}
    </section>
  );
}
