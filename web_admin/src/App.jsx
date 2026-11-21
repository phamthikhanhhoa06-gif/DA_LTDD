import { useEffect, useState } from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate
} from 'react-router-dom';
import { onAuthStateChanged, signOut } from 'firebase/auth';

import { auth } from './firebase';
import api from './api';

import AdminLogin from './pages/AdminLogin';
import UsersPage from './pages/UsersPage';
import SchoolsPage from './pages/SchoolsPage';
import DocumentModerationPage from './pages/DocumentModerationPage';
import DocumentManagementPage from './pages/DocumentManagementPage';
import DashboardPage from './pages/DashboardPage';
import BroadcastNotificationPage from './pages/BroadcastNotificationPage';
import AuditLogPage from './pages/AuditLogPage';
import ReportsPage from './pages/social/ReportsPage';
import CategoriesPage from './pages/social/CategoriesPage';

import './style.css';

// Component bảo vệ Route bắt buộc đăng nhập
function RequireAuth({ children, allowedRoles }) {
  const [ready, setReady] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [dbUser, setDbUser] = useState(null);

  useEffect(() => {
    let disposed = false;
    let authVersion = 0;

    const unsubscribe = onAuthStateChanged(auth, firebaseUser => {
      const requestVersion = ++authVersion;

      if (!firebaseUser) {
        setCurrentUser(null);
        setDbUser(null);
        setReady(true);
        return;
      }

      setCurrentUser(firebaseUser);
      setReady(false);

      api.get('/auth/me')
        .then(({ data }) => {
          if (!disposed && requestVersion === authVersion) setDbUser(data.user);
        })
        .catch(() => {
          if (!disposed && requestVersion === authVersion) setDbUser(null);
        })
        .finally(() => {
          if (!disposed && requestVersion === authVersion) setReady(true);
        });
    });

    return () => {
      disposed = true;
      unsubscribe();
    };
  }, []);

  if (!ready) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: '#F8FAFC' }}>
        <p style={{ color: '#64748B', fontWeight: 'bold' }}>Đang xác thực quyền truy cập...</p>
      </div>
    );
  }

  if (!currentUser || !dbUser) return <Navigate to="/login" replace />;

  if (
    dbUser.trang_thai_tai_khoan !== 'active' ||
    (allowedRoles && !allowedRoles.includes(dbUser.vai_tro))
  ) {
    return <Navigate to={['admin', 'moderator'].includes(dbUser.vai_tro) ? '/dashboard' : '/login'} replace />;
  }

  return children(dbUser);
}

// Component Layout dùng chung có Sidebar & Header
function Layout({ children, user }) {
  const navigate = useNavigate();
  const location = useLocation();

  const logout = async () => {
    try {
      await signOut(auth);
      navigate('/login', { replace: true });
    } catch (error) {
      console.error('Đăng xuất thất bại:', error);
    }
  };

  const navItems = [
    { path: '/dashboard', icon: '📊', label: 'Tổng quan (Dashboard)' },
    { path: '/schools', icon: '🏫', label: 'Quản trị miền EDU & Trường', roles: ['admin'] },
    { path: '/users', icon: '👥', label: 'Quản lý người dùng', roles: ['admin'] },
    { path: '/documents/management', icon: '📁', label: 'Kho tài liệu', roles: ['admin'] },
    { path: '/documents/moderation', icon: '🚩', label: 'Kiểm duyệt & Báo cáo' },
    { path: '/reports', icon: '⚠️', label: 'Xử lý báo cáo vi phạm' },
    { path: '/categories', icon: '🗂️', label: 'Quản lý danh mục', roles: ['admin'] },
    { path: '/audit-logs', icon: '🛡️', label: 'Nhật ký kiểm toán (Audit Log)' },
    { path: '/notifications/broadcast', icon: '📢', label: 'Gửi thông báo hệ thống' },
  ];

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#F8FAFC' }}>
      {/* SIDEBAR BÊN TRÁI */}
      <aside
        style={{
          width: '250px',
          background: '#FFFFFF',
          borderRight: '1px solid #E2E8F0',
          display: 'flex',
          flexDirection: 'column',
          flexShrink: 0
        }}
      >
        {/* Logo Header */}
        <div style={{ padding: '20px 18px', display: 'flex', alignItems: 'center', gap: '10px', borderBottom: '1px solid #F1F5F9' }}>
          <div style={{ background: '#0D6EFD', padding: '8px', borderRadius: '8px', color: 'white', display: 'flex' }}>
            <span style={{ fontSize: '18px' }}>📖</span>
          </div>
          <div>
            <strong style={{ fontSize: '15px', color: '#0F172A', display: 'block' }}>Student Docs</strong>
            <span style={{ fontSize: '9px', color: '#64748B', fontWeight: 'bold', letterSpacing: '0.8px' }}>ADMIN PORTAL</span>
          </div>
        </div>

        {/* Menu Items */}
        <div style={{ padding: '16px 12px', display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 }}>
          <span style={{ fontSize: '10px', color: '#94A3B8', fontWeight: 'bold', padding: '4px 8px', letterSpacing: '0.5px' }}>
            HỆ THỐNG QUẢN TRỊ
          </span>

          {navItems.filter((item) => !item.roles || item.roles.includes(user.vai_tro)).map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  textDecoration: 'none',
                  fontSize: '13px',
                  fontWeight: isActive ? 'bold' : '500',
                  background: isActive ? '#0D6EFD' : 'transparent',
                  color: isActive ? '#FFFFFF' : '#475569',
                  transition: 'all 0.2s'
                }}
              >
                <span>{item.icon}</span> {item.label}
              </Link>
            );
          })}
        </div>

        {/* Footer Sidebar: Admin Profile */}
        <div style={{ padding: '14px 16px', borderTop: '1px solid #F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#0D6EFD', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 'bold' }}>
              AD
            </div>
            <div style={{ overflow: 'hidden' }}>
              <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#0F172A' }}>Administrator</div>
              <div style={{ fontSize: '10px', color: '#64748B', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                admin@huit.edu.vn
              </div>
            </div>
          </div>
          <button
            onClick={logout}
            title="Đăng xuất"
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '16px', padding: '4px' }}
          >
            🔒
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {/* Top Header */}
        <header
          style={{
            height: '56px',
            background: '#FFFFFF',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 24px',
            flexShrink: 0
          }}
        >
          <div style={{ fontSize: '12px', color: '#64748B', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span>🏠</span> / <span>Hệ thống Quản trị</span> / <strong style={{ color: '#0F172A' }}>{location.pathname}</strong>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <input
              type="text"
              placeholder="🔍 Tìm kiếm sinh viên, tài liệu..."
              style={{ padding: '6px 12px', fontSize: '12px', width: '220px', borderRadius: '6px', border: '1px solid #CBD5E1', outline: 'none' }}
            />
            <span style={{ cursor: 'pointer', fontSize: '18px' }} title="Thông báo">🔔</span>
            <button
              onClick={logout}
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                background: '#FEF2F2',
                color: '#EF4444',
                border: '1px solid #FCA5A5',
                borderRadius: '6px',
                cursor: 'pointer',
                fontWeight: 'bold'
              }}
            >
              Đăng xuất
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main style={{ padding: '24px', flex: 1, overflowY: 'auto' }}>{children}</main>
      </div>
    </div>
  );
}

// Bọc Protect Component
function ProtectedPage({ children, allowedRoles = ['admin', 'moderator'] }) {
  return (
    <RequireAuth allowedRoles={allowedRoles}>
      {(user) => <Layout user={user}>{children}</Layout>}
    </RequireAuth>
  );
}

// Main App Routes
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<AdminLogin />} />

        <Route path="/dashboard" element={<ProtectedPage><DashboardPage /></ProtectedPage>} />
        <Route path="/users" element={<ProtectedPage allowedRoles={['admin']}><UsersPage /></ProtectedPage>} />
        <Route path="/schools" element={<ProtectedPage allowedRoles={['admin']}><SchoolsPage /></ProtectedPage>} />
        <Route path="/documents/moderation" element={<ProtectedPage allowedRoles={['admin', 'moderator']}><DocumentModerationPage /></ProtectedPage>} />
        <Route path="/documents/management" element={<ProtectedPage allowedRoles={['admin']}><DocumentManagementPage /></ProtectedPage>} />
        <Route path="/notifications/broadcast" element={<ProtectedPage><BroadcastNotificationPage /></ProtectedPage>} />
        <Route path="/reports" element={<ProtectedPage><ReportsPage /></ProtectedPage>} />
        <Route path="/categories" element={<ProtectedPage allowedRoles={['admin']}><CategoriesPage /></ProtectedPage>} /> 
        <Route path="/audit-logs" element={<ProtectedPage><AuditLogPage /></ProtectedPage>} />

        {/* Fallback Routes */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
