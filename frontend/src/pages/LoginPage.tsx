import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../api';
import { useAuth } from '../auth';

export default function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<string[]>([]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setDetails([]);
    try {
      if (mode === 'login') await login(email, password);
      else await register(email, username, password);
      navigate('/');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.title);
        setDetails(err.fieldErrors.map((f) => `${f.field}: ${f.message}`));
      } else {
        setError('Щось пішло не так');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="narrow">
      <h1>{mode === 'login' ? 'Вхід' : 'Реєстрація'}</h1>
      <form onSubmit={submit} className="form">
        <label>
          Пошта
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
        </label>
        {mode === 'register' && (
          <label>
            Ім’я користувача
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              minLength={3}
              maxLength={50}
              autoComplete="username"
            />
          </label>
        )}
        <label>
          Пароль
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={mode === 'register' ? 8 : 1}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          />
        </label>

        {error && (
          <div role="alert" className="error">
            <p>{error}</p>
            {details.length > 0 && (
              <ul>
                {details.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <button type="submit" className="btn" disabled={busy}>
          {mode === 'login' ? 'Увійти' : 'Зареєструватися'}
        </button>
      </form>
      <p>
        <button
          type="button"
          className="link"
          onClick={() => {
            setMode(mode === 'login' ? 'register' : 'login');
            setError(null);
            setDetails([]);
          }}
        >
          {mode === 'login' ? 'Немає акаунта? Зареєструватися' : 'Вже є акаунт? Увійти'}
        </button>
      </p>
    </section>
  );
}
