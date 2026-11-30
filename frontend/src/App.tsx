import { Link, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import CatalogPage from './pages/CatalogPage';
import LoginPage from './pages/LoginPage';
import WorkPage from './pages/WorkPage';

export default function App() {
  const { user, logout } = useAuth();

  return (
    <>
      <header className="site-header">
        <div className="container bar">
          <Link to="/" className="brand">Спільнота рецензій</Link>
          <nav aria-label="Основна навігація">
            {user ? (
              <>
                <span className="user-name">{user.username}</span>
                <button type="button" className="btn btn-secondary" onClick={logout}>Вийти</button>
              </>
            ) : (
              <Link to="/login" className="btn">Увійти</Link>
            )}
          </nav>
        </div>
      </header>
      <main className="container">
        <Routes>
          <Route path="/" element={<CatalogPage />} />
          <Route path="/works/:id" element={<WorkPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="*" element={<p>Сторінку не знайдено.</p>} />
        </Routes>
      </main>
    </>
  );
}
