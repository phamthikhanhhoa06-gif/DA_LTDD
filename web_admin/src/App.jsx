import { useCallback, useEffect, useRef, useState } from 'react';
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
import FeedbackPage from './pages/FeedbackPage';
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
    if (dbUser.trang_thai_tai_khoan !== 'active') {
      return <Navigate to="/login" replace />;
    }
    return (
      <Navigate
        to={
          dbUser.vai_tro === 'admin'
            ? '/dashboard'
            : dbUser.vai_tro === 'moderator'
              ? '/documents/moderation'
              : '/login'
        }
        replace
      />
    );
  }

  return children(dbUser);
}

// Component Layout dùng chung có Sidebar & Header
function Layout({ children, user }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [quickSearch, setQuickSearch] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifItems, setNotifItems] = useState([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const notifRef = useRef(null);

  const loadUnreadCount = useCallback(async () => {
    try {
      const res = await api.get('/notifications/unread-count');
      setUnreadCount(Number(res.data?.unread_count || 0));
    } catch (_) {
      // Giữ nguyên số hiện tại nếu mất mạng tạm thời
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    try {
      setNotifLoading(true);
      const res = await api.get('/notifications', { params: { page: 1, limit: 10 } });
      setNotifItems(res.data?.items || []);
      if (typeof res.data?.unread_count === 'number') {
        setUnreadCount(res.data.unread_count);
      }
    } catch (_) {
      setNotifItems([]);
    } finally {
      setNotifLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUnreadCount();
    const timer = setInterval(loadUnreadCount, 20000);
    return () => clearInterval(timer);
  }, [loadUnreadCount, location.pathname]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleToggleNotifications = () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next) {
      loadNotifications();
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setUnreadCount(0);
      setNotifItems((prev) => prev.map((item) => ({ ...item, da_doc: true })));
    } catch (_) {
      // ignore
    }
  };

  const handleClickNotification = async (item) => {
    if (!item.da_doc) {
      try {
        const res = await api.patch(`/notifications/${item.ma_thong_bao}/read`);
        if (typeof res.data?.unread_count === 'number') {
          setUnreadCount(res.data.unread_count);
        } else {
          setUnreadCount((c) => Math.max(0, c - 1));
        }
        setNotifItems((prev) =>
          prev.map((n) => (n.ma_thong_bao === item.ma_thong_bao ? { ...n, da_doc: true } : n))
        );
      } catch (_) {
        // ignore
      }
    }

    setNotifOpen(false);
    const type = String(item.loai_thong_bao || '').toLowerCase();
    const refType = String(item.loai_tham_chieu || '').toLowerCase();
    if (type === 'new_document_pending') {
      navigate('/documents/moderation');
    } else if (type === 'reported_hidden' || refType === 'bao_cao') {
      navigate('/reports');
    } else if ((type === 'new_feedback' || refType === 'gop_y') && user.vai_tro === 'admin') {
      navigate('/feedback');
    }
  };

  const handleQuickSearchSubmit = (e) => {
    e.preventDefault();
    const keyword = quickSearch.trim();
    if (user.vai_tro === 'admin') {
      navigate(keyword ? `/users?q=${encodeURIComponent(keyword)}` : '/users');
    } else {
      navigate('/documents/moderation');
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      navigate('/login', { replace: true });
    } catch (error) {
      console.error('Đăng xuất thất bại:', error);
    }
  };

  const navItems = [
    { path: '/dashboard', icon: '📊', label: 'Tổng quan (Dashboard)', roles: ['admin'] },
    { path: '/schools', icon: '🏫', label: 'Quản trị miền EDU & Trường', roles: ['admin'] },
    { path: '/users', icon: '👥', label: 'Quản lý người dùng', roles: ['admin'] },
    { path: '/documents/management', icon: '📁', label: 'Kho tài liệu', roles: ['admin'] },
    { path: '/documents/moderation', icon: '🚩', label: 'Kiểm duyệt tài liệu' },
    { path: '/reports', icon: '⚠️', label: 'Xử lý báo cáo vi phạm' },
    { path: '/categories', icon: '🗂️', label: 'Quản lý danh mục', roles: ['admin'] },
    { path: '/feedback', icon: '💬', label: 'Góp ý & Phản hồi', roles: ['admin'] },
    { path: '/audit-logs', icon: '🛡️', label: 'Nhật ký kiểm toán (Audit Log)', roles: ['admin'] },
    { path: '/notifications/broadcast', icon: '📢', label: 'Gửi thông báo hệ thống', roles: ['admin'] },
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

        {/* Footer Sidebar: Current User Profile */}
        <div style={{ padding: '14px 16px', borderTop: '1px solid #F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#0D6EFD', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 'bold', flexShrink: 0 }}>
              {(user.ho_ten || user.email || 'AD').slice(0, 2).toUpperCase()}
            </div>
            <div style={{ overflow: 'hidden' }}>
              <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#0F172A', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                {user.ho_ten || (user.vai_tro === 'admin' ? 'Administrator' : 'Moderator')}
              </div>
              <div style={{ fontSize: '10px', color: '#64748B', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                {user.email}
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
            <form onSubmit={handleQuickSearchSubmit} style={{ margin: 0 }}>
              <input
                type="text"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="🔍 Tìm người dùng (nhấn Enter)..."
                style={{ padding: '6px 12px', fontSize: '12px', width: '220px', borderRadius: '6px', border: '1px solid #CBD5E1', outline: 'none' }}
              />
            </form>

            <div ref={notifRef} style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={handleToggleNotifications}
                title="Thông báo hệ thống"
                style={{
                  position: 'relative',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '18px',
                  padding: '4px 6px'
                }}
              >
                🔔
                {unreadCount > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '-2px',
                      right: '-2px',
                      background: '#EF4444',
                      color: 'white',
                      fontSize: '10px',
                      fontWeight: 'bold',
                      borderRadius: '999px',
                      minWidth: '16px',
                      height: '16px',
                      padding: '0 4px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: '38px',
                    width: '340px',
                    maxHeight: '420px',
                    overflowY: 'auto',
                    background: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    borderRadius: '12px',
                    boxShadow: '0 12px 30px rgba(15, 23, 42, 0.16)',
                    zIndex: 9999
                  }}
                >
                  <div
                    style={{
                      padding: '10px 14px',
                      borderBottom: '1px solid #F1F5F9',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}
                  >
                    <strong style={{ fontSize: '13px', color: '#0F172A' }}>
                      Thông báo ({unreadCount} chưa đọc)
                    </strong>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#0D6EFD',
                          fontSize: '11px',
                          fontWeight: 'bold',
                          cursor: 'pointer'
                        }}
                      >
                        Đọc tất cả
                      </button>
                    )}
                  </div>

                  {notifLoading ? (
                    <div style={{ padding: '18px', textAlign: 'center', fontSize: '12px', color: '#64748B' }}>
                      Đang tải thông báo...
                    </div>
                  ) : notifItems.length === 0 ? (
                    <div style={{ padding: '20px', textAlign: 'center', fontSize: '12px', color: '#94A3B8' }}>
                      Chưa có thông báo nào.
                    </div>
                  ) : (
                    <div>
                      {notifItems.map((item) => {
                        const isUnread = !item.da_doc;
                        return (
                          <div
                            key={item.ma_thong_bao}
                            onClick={() => handleClickNotification(item)}
                            style={{
                              padding: '10px 14px',
                              borderBottom: '1px solid #F1F5F9',
                              background: isUnread ? '#EFF6FF' : '#FFFFFF',
                              cursor: 'pointer'
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                              <strong style={{ fontSize: '12px', color: '#0F172A' }}>{item.tieu_de}</strong>
                              {isUnread && <span style={{ color: '#0D6EFD', fontSize: '10px' }}>●</span>}
                            </div>
                            <div style={{ fontSize: '11px', color: '#475569', marginTop: '3px', lineHeight: 1.4 }}>
                              {item.noi_dung}
                            </div>
                            <div style={{ fontSize: '10px', color: '#94A3B8', marginTop: '4px' }}>
                              {item.ngay_tao ? new Date(item.ngay_tao).toLocaleString('vi-VN') : ''}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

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

        <Route path="/dashboard" element={<ProtectedPage allowedRoles={['admin']}><DashboardPage /></ProtectedPage>} />
        <Route path="/users" element={<ProtectedPage allowedRoles={['admin']}><UsersPage /></ProtectedPage>} />
        <Route path="/schools" element={<ProtectedPage allowedRoles={['admin']}><SchoolsPage /></ProtectedPage>} />
        <Route path="/documents/moderation" element={<ProtectedPage allowedRoles={['admin', 'moderator']}><DocumentModerationPage /></ProtectedPage>} />
        <Route path="/documents/management" element={<ProtectedPage allowedRoles={['admin']}><DocumentManagementPage /></ProtectedPage>} />
        <Route path="/notifications/broadcast" element={<ProtectedPage allowedRoles={['admin']}><BroadcastNotificationPage /></ProtectedPage>} />
        <Route path="/feedback" element={<ProtectedPage allowedRoles={['admin']}><FeedbackPage /></ProtectedPage>} />
        <Route path="/reports" element={<ProtectedPage allowedRoles={['admin', 'moderator']}><ReportsPage /></ProtectedPage>} />
        <Route path="/categories" element={<ProtectedPage allowedRoles={['admin']}><CategoriesPage /></ProtectedPage>} />
        <Route path="/audit-logs" element={<ProtectedPage allowedRoles={['admin']}><AuditLogPage /></ProtectedPage>} />

        {/* Fallback Routes */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
