import { useEffect, useState } from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate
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
    return onAuthStateChanged(auth, currentUser => {
      setUser(currentUser);
      setReady(true);
    });
  }, []);

  if (!ready) return <p className="page">Đang tải...</p>;

  if (!user) return <Navigate to="/login" replace />;

  return children;
}

function Layout({ children }) {
  const navigate = useNavigate();

  const logout = async () => {
    await signOut(auth);
    navigate('/login');
  };

  return (
    <div>
      <nav className="nav">
        <strong>Admin Student Docs</strong>
        <Link to="/users">Người dùng</Link>
        <Link to="/schools">Trường học</Link>

        <Link to="/documents/moderation">
          Kiểm duyệt tài liệu
        </Link>
        <Link to="/documents/management">
          Quản lý tài liệu
        </Link>

        <button onClick={logout}>Đăng xuất</button>
      </nav>

      <main className="page">{children}</main>
    </div>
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
            <RequireAuth>
              <Layout>
                <UsersPage />
              </Layout>
            </RequireAuth>
          }
        />

        <Route
          path="/schools"
          element={
            <RequireAuth>
              <Layout>
                <SchoolsPage />
              </Layout>
            </RequireAuth>
          }
        />

        <Route
          path="/documents/moderation"
          element={
            <RequireAuth>
              <Layout>
                <DocumentModerationPage />
              </Layout>
            </RequireAuth>
          }
        />

        <Route
          path="/documents/management"
          element={
            <RequireAuth>
              <Layout>
                <DocumentManagementPage />
              </Layout>
            </RequireAuth>
          }
        />

        <Route path="*" element={<Navigate to="/users" replace />} />
      </Routes>
    </BrowserRouter>
  );
}