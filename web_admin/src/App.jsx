import { useEffect, useState } from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from 'react-router-dom';
import { onAuthStateChanged, signOut } from 'firebase/auth';

import { auth } from './firebase';

import AdminLogin from './pages/AdminLogin';
import UsersPage from './pages/UsersPage';
import SchoolsPage from './pages/SchoolsPage';

import DocumentModerationPage from './pages/DocumentModerationPage';
import DocumentManagementPage from './pages/DocumentManagementPage';

import './style.css';

function RequireAuth({ children }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setReady(true);
    });

    return unsubscribe;
  }, []);

  if (!ready) {
    return <p className="page">Đang kiểm tra đăng nhập...</p>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function Layout({ children }) {
  const navigate = useNavigate();

  async function logout() {
    try {
      await signOut(auth);
      navigate('/login', { replace: true });
    } catch (error) {
      console.error('Đăng xuất thất bại:', error);
    }
  }

  return (
    <div>
      <nav className="nav">
        <strong>Admin Student Docs</strong>

        <Link to="/users">Người dùng</Link>
        <Link to="/schools">Trường học</Link>
        <Link to="/documents/moderation">Kiểm duyệt tài liệu</Link>
        <Link to="/documents/management">Quản lý tài liệu</Link>

        <button type="button" onClick={logout}>
          Đăng xuất
        </button>
      </nav>

      <main className="page">{children}</main>
    </div>
  );
}

function ProtectedPage({ children }) {
  return (
    <RequireAuth>
      <Layout>{children}</Layout>
    </RequireAuth>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<AdminLogin />} />

        <Route
          path="/users"
          element={
            <ProtectedPage>
              <UsersPage />
            </ProtectedPage>
          }
        />

        <Route
          path="/schools"
          element={
            <ProtectedPage>
              <SchoolsPage />
            </ProtectedPage>
          }
        />

        <Route
          path="/documents/moderation"
          element={
            <ProtectedPage>
              <DocumentModerationPage />
            </ProtectedPage>
          }
        />

        <Route
          path="/documents/management"
          element={
            <ProtectedPage>
              <DocumentManagementPage />
            </ProtectedPage>
          }
        />

        <Route path="/" element={<Navigate to="/users" replace />} />
        <Route path="*" element={<Navigate to="/users" replace />} />
      </Routes>
    </BrowserRouter>
  );
}