import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../api';
import { useAuth } from '../auth';
import { useFetch } from '../useFetch';
import type { Author, Genre } from '../types';

export default function EditorPage() {
  const { user } = useAuth();
  if (!user || (user.role !== 'editor' && user.role !== 'admin')) {
    return (
      <p role="alert" className="error">
        Ця сторінка доступна лише редакторам каталогу.
      </p>
    );
  }
  return (
    <section>
      <h1>Редактор каталогу</h1>
      <NewWorkForm />
      <NewAuthorForm />
      <MergeForm />
    </section>
  );
}

function errText(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.title : fallback;
}

function NewWorkForm() {
  const genres = useFetch<Genre[]>('/genres');
  const [kind, setKind] = useState<'book' | 'film'>('book');
  const [title, setTitle] = useState('');
  const [year, setYear] = useState('');
  const [description, setDescription] = useState('');
  const [genreIds, setGenreIds] = useState<number[]>([]);
  const [chosen, setChosen] = useState<Author[]>([]);
  const [query, setQuery] = useState('');
  const found = useFetch<Author[]>(
    query.trim().length >= 2 ? `/authors?q=${encodeURIComponent(query.trim())}` : null,
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; workId?: number; isError?: boolean } | null>(null);

  function toggleGenre(id: number) {
    setGenreIds((prev) => (prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id]));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const res = await api<{ id: number }>('/works', {
        method: 'POST',
        body: {
          kind,
          title,
          description: description || null,
          year: /^\d{4}$/.test(year) ? Number(year) : null,
          genreIds,
          authorIds: chosen.map((a) => a.id),
        },
      });
      setMessage({ text: 'Твір створено.', workId: res.id });
      setTitle('');
      setYear('');
      setDescription('');
      setGenreIds([]);
      setChosen([]);
      setQuery('');
    } catch (err) {
      setMessage({ text: errText(err, 'Не вдалося створити твір'), isError: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="form narrow">
      <h2>Новий твір</h2>
      <label>
        Тип
        <select value={kind} onChange={(e) => setKind(e.target.value as 'book' | 'film')}>
          <option value="book">Книга</option>
          <option value="film">Фільм</option>
        </select>
      </label>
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
          rows={3}
          maxLength={5000}
        />
      </label>

      <fieldset>
        <legend>Жанри</legend>
        {genres.data?.map((g) => (
          <label key={g.id} className="check">
            <input type="checkbox" checked={genreIds.includes(g.id)} onChange={() => toggleGenre(g.id)} />{' '}
            {g.name}
          </label>
        ))}
      </fieldset>

      <fieldset>
        <legend>Автори</legend>
        {chosen.length > 0 && (
          <ul className="chips">
            {chosen.map((a) => (
              <li key={a.id}>
                {a.name}{' '}
                <button
                  type="button"
                  className="link"
                  onClick={() => setChosen(chosen.filter((c) => c.id !== a.id))}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
        <label>
          Пошук автора (від 2 літер)
          <input value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        {found.data && found.data.length === 0 && (
          <p className="hint">Нічого не знайдено. Створіть автора нижче.</p>
        )}
        {found.data && found.data.length > 0 && (
          <ul className="chips">
            {found.data
              .filter((a) => !chosen.some((c) => c.id === a.id))
              .map((a) => (
                <li key={a.id}>
                  <button type="button" className="link" onClick={() => setChosen([...chosen, a])}>
                    + {a.name}
                  </button>
                </li>
              ))}
          </ul>
        )}
      </fieldset>

      {message && (
        <p role={message.isError ? 'alert' : 'status'} className={message.isError ? 'error' : 'hint'}>
          {message.text} {message.workId && <Link to={`/works/${message.workId}`}>Відкрити</Link>}
        </p>
      )}
      <button type="submit" className="btn" disabled={busy}>
        Створити твір
      </button>
    </form>
  );
}

function NewAuthorForm() {
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const a = await api<Author>('/authors', {
        method: 'POST',
        body: { name, bio: bio || null, birthYear: /^\d{4}$/.test(birthYear) ? Number(birthYear) : null },
      });
      setMessage({ text: `Автора «${a.name}» створено.` });
      setName('');
      setBio('');
      setBirthYear('');
    } catch (err) {
      setMessage({ text: errText(err, 'Не вдалося створити автора'), isError: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="form narrow">
      <h2>Новий автор</h2>
      <label>
        Ім’я
        <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={200} />
      </label>
      <label>
        Рік народження
        <input
          value={birthYear}
          onChange={(e) => setBirthYear(e.target.value)}
          inputMode="numeric"
          maxLength={4}
        />
      </label>
      <label>
        Біографія
        <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} maxLength={5000} />
      </label>
      {message && (
        <p role={message.isError ? 'alert' : 'status'} className={message.isError ? 'error' : 'hint'}>
          {message.text}
        </p>
      )}
      <button type="submit" className="btn" disabled={busy}>
        Створити автора
      </button>
    </form>
  );
}

function MergeForm() {
  const [target, setTarget] = useState('');
  const [duplicate, setDuplicate] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!window.confirm(`Злити твір №${duplicate} у твір №${target}? Дубліката буде видалено.`)) return;
    setBusy(true);
    setMessage(null);
    try {
      const r = await api<{ id: number; avgRating: number; ratingsCount: number }>(`/works/${target}/merge`, {
        method: 'POST',
        body: { duplicateId: Number(duplicate) },
      });
      setMessage({ text: `Готово. Твір №${r.id}: рейтинг ${r.avgRating}, оцінок ${r.ratingsCount}.` });
      setTarget('');
      setDuplicate('');
    } catch (err) {
      setMessage({ text: errText(err, 'Не вдалося злити твори'), isError: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="form narrow">
      <h2>Злиття дублікатів</h2>
      <p className="hint">Номер твору видно в адресі його сторінки, наприклад /works/123.</p>
      <label>
        Основний твір (№)
        <input value={target} onChange={(e) => setTarget(e.target.value)} required inputMode="numeric" />
      </label>
      <label>
        Дублікат (№, буде видалений)
        <input
          value={duplicate}
          onChange={(e) => setDuplicate(e.target.value)}
          required
          inputMode="numeric"
        />
      </label>
      {message && (
        <p role={message.isError ? 'alert' : 'status'} className={message.isError ? 'error' : 'hint'}>
          {message.text}
        </p>
      )}
      <button type="submit" className="btn" disabled={busy}>
        Злити
      </button>
    </form>
  );
}
