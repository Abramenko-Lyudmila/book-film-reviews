import { Link, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import AdminPage from './pages/AdminPage';
import CatalogPage from './pages/CatalogPage';
import CollectionPage from './pages/CollectionPage';
import CollectionsPage from './pages/CollectionsPage';
import MyCollectionsPage from './pages/MyCollectionsPage';
import EditorPage from './pages/EditorPage';
import FeedPage from './pages/FeedPage';
import LoginPage from './pages/LoginPage';
import ProfilePage from './pages/ProfilePage';
import ShelfPage from './pages/ShelfPage';
import WorkPage from './pages/WorkPage';

export default function App() {
  const { user, logout } = useAuth();

  return (
    <>
      <header className="site-header">
        <div className="container bar">
          <Link to="/" className="brand">
            Спільнота рецензій
          </Link>
          <nav aria-label="Основна навігація">
            <Link to="/collections">Добірки</Link>
            {user ? (
              <>
                <Link to="/me/shelf">Мої списки</Link>
                <Link to="/me/collections">Мої добірки</Link>
                {(user.role === 'editor' || user.role === 'admin') && <Link to="/editor">Редактор</Link>}
                {user.role === 'admin' && <Link to="/admin">Адмін</Link>}
                <Link to="/me/feed">Стрічка</Link>
                <Link to={`/users/${user.id}`} className="user-name">
                  {user.username}
                </Link>
                <button type="button" className="btn btn-secondary" onClick={logout}>
                  Вийти
                </button>
              </>
            ) : (
              <Link to="/login" className="btn">
                Увійти
              </Link>
            )}
          </nav>
        </div>
      </header>
      <main className="container">
        <Routes>
          <Route path="/" element={<CatalogPage />} />
          <Route path="/works/:id" element={<WorkPage />} />
          <Route path="/collections" element={<CollectionsPage />} />
          <Route path="/collections/:id" element={<CollectionPage />} />
          <Route path="/me/collections" element={<MyCollectionsPage />} />
          <Route path="/users/:id" element={<ProfilePage />} />
          <Route path="/me/shelf" element={<ShelfPage />} />
          <Route path="/me/feed" element={<FeedPage />} />
          <Route path="/editor" element={<EditorPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="*" element={<p>Сторінку не знайдено.</p>} />
        </Routes>
      </main>
    </>
  );
}
