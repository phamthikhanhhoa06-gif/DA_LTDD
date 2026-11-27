import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';

const DONUT_COLORS = ['#0A3A75', '#0284C7', '#38BDF8', '#10B981', '#F59E0B', '#94A3B8'];

export default function DashboardPage() {
  const navigate = useNavigate();

  const [statsData, setStatsData] = useState(null);
  const [usersData, setUsersData] = useState({ items: [], total: 0 });
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exportingCsv, setExportingCsv] = useState(false);
  const didMountFilterRef = useRef(false);

  // Modal soạn thông báo nhanh
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
  const [broadcastForm, setBroadcastForm] = useState({
    tieu_de: '',
    noi_dung: '',
    loai_thong_bao: 'system_broadcast',
    loai_tham_chieu: 'none',
    ma_tham_chieu: '',
    ma_truong: ''
  });
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [broadcastSuccess, setBroadcastSuccess] = useState('');

  const fetchDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const [statsRes, usersRes] = await Promise.all([
        api.get('/admin/stats/dashboard'),
        api.get('/admin/users', { params: { page: 1, limit: 5 } })
      ]);
      setStatsData(statsRes.data);
      setUsersData({
        items: usersRes.data?.items || [],
        total: usersRes.data?.total || 0
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải dữ liệu thống kê Dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchUsersQuick = useCallback(async (q, role, status) => {
    try {
      const res = await api.get('/admin/users', {
        params: {
          q: q || undefined,
          role: role || undefined,
          status: status || undefined,
          page: 1,
          limit: 5
        }
      });
      setUsersData({
        items: res.data?.items || [],
        total: res.data?.total || 0
      });
    } catch (err) {
      console.warn('Lỗi lọc nhanh user:', err);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  useEffect(() => {
    if (!didMountFilterRef.current) {
      didMountFilterRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      fetchUsersQuick(userSearch.trim(), userRoleFilter, userStatusFilter);
    }, 250);
    return () => clearTimeout(timer);
  }, [userSearch, userRoleFilter, userStatusFilter, fetchUsersQuick]);

  const handleToggleUserLock = async (user) => {
    const nextStatus = user.trang_thai_tai_khoan === 'locked' ? 'active' : 'locked';
    const ok = window.confirm(
      nextStatus === 'locked'
        ? `Xác nhận khóa tài khoản ${user.email}?`
        : `Xác nhận mở khóa tài khoản ${user.email}?`
    );
    if (!ok) return;

    try {
      await api.patch(`/admin/users/${user.ma_nguoi_dung}/status`, {
        trang_thai_tai_khoan: nextStatus
      });
      await fetchDashboard();
    } catch (err) {
      alert(err.response?.data?.message || 'Không thể cập nhật trạng thái tài khoản');
    }
  };

  const handleToggleModerator = async (user) => {
    const nextRole = user.vai_tro === 'moderator' ? 'student' : 'moderator';
    const ok = window.confirm(
      nextRole === 'moderator'
        ? `Cấp quyền Moderator cho ${user.email}?`
        : `Thu hồi quyền Moderator của ${user.email}?`
    );
    if (!ok) return;

    try {
      await api.patch(`/admin/users/${user.ma_nguoi_dung}/role`, {
        vai_tro: nextRole
      });
      await fetchDashboard();
    } catch (err) {
      alert(err.response?.data?.message || 'Không thể đổi vai trò người dùng');
    }
  };

  const handleSendBroadcast = async (e) => {
    e.preventDefault();
    if (!broadcastForm.tieu_de.trim() || !broadcastForm.noi_dung.trim()) {
      alert('Vui lòng nhập đầy đủ tiêu đề và nội dung thông báo');
      return;
    }
    const ok = window.confirm('Xác nhận phát thông báo này tới ứng dụng sinh viên?');
    if (!ok) return;

    try {
      setSendingBroadcast(true);
      const res = await api.post('/admin/notifications/broadcast', {
        tieu_de: broadcastForm.tieu_de.trim(),
        noi_dung: broadcastForm.noi_dung.trim(),
        loai_thong_bao: broadcastForm.loai_thong_bao,
        loai_tham_chieu: broadcastForm.loai_tham_chieu,
        ma_tham_chieu:
          broadcastForm.loai_tham_chieu === 'tai_lieu' && broadcastForm.ma_tham_chieu
            ? Number(broadcastForm.ma_tham_chieu)
            : null,
        ma_truong: broadcastForm.ma_truong ? Number(broadcastForm.ma_truong) : null
      });
      setBroadcastSuccess(res.data?.message || 'Đã phát thông báo thành công!');
      fetchDashboard();
      setTimeout(() => {
        setBroadcastSuccess('');
        setShowBroadcastModal(false);
        setBroadcastForm({
          tieu_de: '',
          noi_dung: '',
          loai_thong_bao: 'system_broadcast',
          loai_tham_chieu: 'none',
          ma_tham_chieu: '',
          ma_truong: ''
        });
      }, 1500);
    } catch (err) {
      alert('Lỗi gửi thông báo: ' + (err.response?.data?.message || err.message));
    } finally {
      setSendingBroadcast(false);
    }
  };

  const handleExportAuditCsv = async () => {
    try {
      setExportingCsv(true);
      const res = await api.get('/admin/audit-logs/export', { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `audit_logs_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert('Không thể xuất CSV: ' + (err.response?.data?.message || err.message));
    } finally {
      setExportingCsv(false);
    }
  };

  const formatNumber = (n) => Number(n || 0).toLocaleString('vi-VN');

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  const summary = statsData?.summary || {};
  const topDocuments = statsData?.top_documents || [];
  const topSubjects = statsData?.top_subjects || [];
  const schoolsOverview = statsData?.schools_overview || [];
  const recentAuditLogs = statsData?.recent_audit_logs || [];

  // Tính dữ liệu Donut Chart thật từ schools_overview (+ tài khoản chưa chọn trường nếu có)
  const unassignedUsers = Number(summary.unassigned_users || 0);
  const totalUsersAcrossSchools =
    schoolsOverview.reduce((acc, s) => acc + Number(s.so_nguoi_dung || 0), 0) +
    unassignedUsers;

  const donutSegments = (() => {
    if (totalUsersAcrossSchools <= 0 || (schoolsOverview.length === 0 && unassignedUsers === 0)) {
      return { gradient: '#E2E8F0 0% 100%', items: [] };
    }
    const top = schoolsOverview.slice(0, 5);
    const othersCount = schoolsOverview
      .slice(5)
      .reduce((acc, s) => acc + Number(s.so_nguoi_dung || 0), 0);

    const slices = top
      .filter((s) => Number(s.so_nguoi_dung || 0) > 0)
      .map((s, idx) => ({
        name: s.ten_truong,
        code: s.ma_code,
        count: Number(s.so_nguoi_dung || 0),
        studentCount: Number(s.so_sinh_vien || 0),
        pct: (Number(s.so_nguoi_dung || 0) / totalUsersAcrossSchools) * 100,
        color: DONUT_COLORS[idx % DONUT_COLORS.length]
      }));
    if (othersCount > 0) {
      slices.push({
        name: 'Các trường khác',
        code: 'OTHER',
        count: othersCount,
        studentCount: null,
        pct: (othersCount / totalUsersAcrossSchools) * 100,
        color: '#94A3B8'
      });
    }
    if (unassignedUsers > 0) {
      slices.push({
        name: 'Chưa chọn trường',
        code: 'UNASSIGNED',
        count: unassignedUsers,
        studentCount: null,
        pct: (unassignedUsers / totalUsersAcrossSchools) * 100,
        color: '#CBD5E1'
      });
    }

    let cursor = 0;
    const stops = slices.map((sl) => {
      const start = cursor;
      cursor += sl.pct;
      return `${sl.color} ${start.toFixed(1)}% ${cursor.toFixed(1)}%`;
    });

    return {
      gradient: stops.length > 0 ? `conic-gradient(${stops.join(', ')})` : '#E2E8F0 0% 100%',
      items: slices
    };
  })();

  const getActionBadgeStyle = (action) => {
    const upper = String(action || '').toUpperCase();
    if (upper.includes('APPROVE') || upper.includes('UNLOCK') || upper.includes('GRANT')) {
      return { background: '#DCFCE7', color: '#15803D' };
    }
    if (upper.includes('REJECT') || upper.includes('LOCK') || upper.includes('DELETE') || upper.includes('HIDE')) {
      return { background: '#FEE2E2', color: '#DC2626' };
    }
    if (upper.includes('NOTIF') || upper.includes('SCHOOL') || upper.includes('CREATE')) {
      return { background: '#EFF6FF', color: '#1D4ED8' };
    }
    return { background: '#E0F2FE', color: '#0369A1' };
  };

  if (loading && !statsData) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '48px' }}>
        <p style={{ color: '#64748B', fontWeight: 'bold' }}>Đang tải dữ liệu thống kê hệ thống...</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      {/* TOP BANNER */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0A3A75 0%, #0D47A1 100%)',
          color: 'white',
          borderRadius: '16px',
          padding: '24px 28px',
          boxShadow: '0 8px 24px rgba(10, 58, 117, 0.25)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px'
        }}
      >
        <div style={{ maxWidth: '720px' }}>
          <h2 style={{ margin: '0 0 6px 0', fontSize: '23px', fontWeight: 'bold' }}>
            Quản trị hệ thống & Dashboard Thống kê
          </h2>
          <p style={{ margin: 0, fontSize: '13px', color: '#DBEAFE' }}>
            Tổng quan người dùng, kho tài liệu, lượt tải bảo mật (Signed URL 5 phút), báo cáo vi phạm và nhật ký kiểm toán trực tiếp từ CSDL.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            onClick={fetchDashboard}
            style={{
              background: 'rgba(255,255,255,0.16)',
              color: 'white',
              border: '1px solid rgba(255,255,255,0.3)',
              borderRadius: '8px',
              padding: '10px 14px',
              fontWeight: 'bold',
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            🔄 Làm mới
          </button>
          <button
            onClick={() => setShowBroadcastModal(true)}
            style={{
              background: '#FFFFFF',
              color: '#0A3A75',
              border: 'none',
              borderRadius: '8px',
              padding: '10px 18px',
              fontWeight: 'bold',
              fontSize: '13px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
            }}
          >
            <span>📢</span> Soạn thông báo In-App
          </button>
        </div>
      </div>

      {error && (
        <div style={{ padding: '12px 16px', background: '#FEE2E2', color: '#991B1B', borderRadius: '10px', fontSize: '13px' }}>
          ❌ {error}
        </div>
      )}

      {/* 4 KPI CARDS (UC-D13) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <div className="card" style={{ margin: 0, borderTop: '4px solid #0D6EFD', padding: '18px', cursor: 'pointer' }} onClick={() => navigate('/users')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '12px', fontWeight: 'bold' }}>
            <span>NGƯỜI DÙNG HỆ THỐNG</span>
            <span style={{ fontSize: '18px' }}>👥</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', margin: '8px 0' }}>
            <span style={{ fontSize: '30px', fontWeight: 'bold', color: '#0F172A' }}>{formatNumber(summary.total_users)}</span>
            <span style={{ fontSize: '12px', color: '#64748B' }}>tài khoản</span>
          </div>
          <div style={{ fontSize: '11px', color: '#16A34A', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <span>🏫 {formatNumber(summary.total_schools)} trường</span>
            <span>✅ {formatNumber(summary.verified_users)} đã xác thực</span>
          </div>
        </div>

        <div className="card" style={{ margin: 0, borderTop: '4px solid #0284C7', padding: '18px', cursor: 'pointer' }} onClick={() => navigate('/documents/management')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '12px', fontWeight: 'bold' }}>
            <span>KHO TÀI LIỆU ĐÃ DUYỆT</span>
            <span style={{ fontSize: '18px' }}>📚</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', margin: '8px 0' }}>
            <span style={{ fontSize: '30px', fontWeight: 'bold', color: '#0F172A' }}>{formatNumber(summary.approved_documents)}</span>
            <span style={{ fontSize: '12px', color: '#64748B' }}>/ {formatNumber(summary.total_documents)} tổng</span>
          </div>
          <div style={{ fontSize: '11px', color: '#0284C7', display: 'flex', gap: '10px' }}>
            <span>⏳ {formatNumber(summary.pending_documents)} chờ duyệt</span>
            <span>👁️ {formatNumber(summary.total_views)} lượt xem</span>
          </div>
        </div>

        <div className="card" style={{ margin: 0, borderTop: '4px solid #10B981', padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '12px', fontWeight: 'bold' }}>
            <span>LƯỢT TẢI AN TOÀN (SIGNED URL)</span>
            <span style={{ fontSize: '18px' }}>🔒</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', margin: '8px 0' }}>
            <span style={{ fontSize: '30px', fontWeight: 'bold', color: '#0F172A' }}>{formatNumber(summary.total_downloads)}</span>
            <span style={{ fontSize: '12px', color: '#64748B' }}>lượt tải</span>
          </div>
          <div style={{ fontSize: '11px', color: '#10B981', display: 'flex', gap: '10px' }}>
            <span>⏱️ TTL Token 300s</span>
            <span>🛡️ HMAC-SHA256</span>
          </div>
        </div>

        <div className="card" style={{ margin: 0, borderTop: '4px solid #EF4444', padding: '18px', cursor: 'pointer' }} onClick={() => navigate('/reports')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#EF4444', fontSize: '12px', fontWeight: 'bold' }}>
            <span>BÁO CÁO & GÓP Ý CHỜ XỬ LÝ</span>
            <span style={{ fontSize: '18px' }}>⚠️</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', margin: '8px 0' }}>
            <span style={{ fontSize: '30px', fontWeight: 'bold', color: '#EF4444' }}>{formatNumber(summary.pending_reports)}</span>
            <span style={{ fontSize: '12px', color: '#64748B' }}>báo cáo vi phạm</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11px' }}>
            <span
              onClick={(e) => {
                e.stopPropagation();
                navigate('/feedback');
              }}
              style={{ color: '#0D6EFD', fontWeight: 'bold', textDecoration: 'underline' }}
            >
              💬 {formatNumber(summary.open_feedback ?? summary.pending_feedback)} góp ý chưa xử lý xong
              {Number(summary.processing_feedback || 0) > 0
                ? ` (${formatNumber(summary.processing_feedback)} đang xử lý)`
                : ''}
            </span>
          </div>
        </div>
      </div>

      {/* HÀNG 2: TOP 5 TÀI LIỆU (UC-D14) & TOP 5 MÔN HỌC (UC-D15) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '18px' }}>
        {/* UC-D14: Top 5 tài liệu tải nhiều nhất */}
        <div className="card" style={{ margin: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '16px' }}>🏆 Top 5 Tài liệu nổi bật (Tải nhiều nhất)</h3>
              <p style={{ margin: '4px 0 0 0', fontSize: '11px', color: '#64748B' }}>
                Xếp hạng theo lượt tải thực tế và lượt xem trên hệ thống
              </p>
            </div>
            <button
              onClick={() => navigate('/documents/management')}
              style={{ background: '#F1F5F9', border: '1px solid #CBD5E1', borderRadius: '6px', padding: '5px 10px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer', color: '#0A3A75' }}
            >
              Xem kho →
            </button>
          </div>

          {topDocuments.length === 0 ? (
            <p style={{ color: '#94A3B8', fontStyle: 'italic', fontSize: '13px' }}>Chưa có tài liệu nào được duyệt.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {topDocuments.map((doc, idx) => (
                <div
                  key={doc.ma_tai_lieu}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 12px',
                    background: idx === 0 ? '#EFF6FF' : '#F8FAFC',
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                    <span
                      style={{
                        width: '24px',
                        height: '24px',
                        borderRadius: '50%',
                        background: DONUT_COLORS[idx % DONUT_COLORS.length],
                        color: 'white',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '11px',
                        fontWeight: 'bold',
                        flexShrink: 0
                      }}
                    >
                      {idx + 1}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '13px', fontWeight: '600', color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {doc.tieu_de}
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748B' }}>
                        {doc.ten_mon || 'Chưa gắn môn'} • {doc.ten_tac_gia || 'Sinh viên'} • ⭐ {Number(doc.diem_danh_gia_tb || 0).toFixed(1)}
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#0A3A75' }}>{formatNumber(doc.luot_tai)} tải</div>
                    <div style={{ fontSize: '10px', color: '#64748B' }}>{formatNumber(doc.luot_xem)} xem</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* UC-D15: Top 5 môn học */}
        <div className="card" style={{ margin: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '16px' }}>📈 Top 5 Môn học được quan tâm nhất</h3>
              <p style={{ margin: '4px 0 0 0', fontSize: '11px', color: '#64748B' }}>
                Tổng hợp theo tổng lượt tải và số lượng tài liệu đã duyệt
              </p>
            </div>
            <button
              onClick={() => navigate('/categories')}
              style={{ background: '#F1F5F9', border: '1px solid #CBD5E1', borderRadius: '6px', padding: '5px 10px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer', color: '#0A3A75' }}
            >
              Danh mục →
            </button>
          </div>

          {topSubjects.length === 0 ? (
            <p style={{ color: '#94A3B8', fontStyle: 'italic', fontSize: '13px' }}>Chưa có dữ liệu môn học.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {topSubjects.map((sub, idx) => (
                <div
                  key={sub.ma_mon_hoc}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 12px',
                    background: idx === 0 ? '#EFF6FF' : '#F8FAFC',
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                    <span
                      style={{
                        width: '24px',
                        height: '24px',
                        borderRadius: '50%',
                        background: DONUT_COLORS[idx % DONUT_COLORS.length],
                        color: 'white',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '11px',
                        fontWeight: 'bold',
                        flexShrink: 0
                      }}
                    >
                      {idx + 1}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '13px', fontWeight: '600', color: '#0F172A' }}>
                        {sub.ten_mon} {sub.ma_code_mon ? `(${sub.ma_code_mon})` : ''}
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748B' }}>
                        {sub.ten_truong || 'Trường học'} • {formatNumber(sub.document_count)} tài liệu
                      </div>
                    </div>
                  </div>
                  <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#0A3A75', flexShrink: 0 }}>
                    {formatNumber(sub.total_downloads)} lượt tải
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* HÀNG 3: DANH MỤC TRƯỜNG & ĐỘ PHỦ LIÊN MINH EDU */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.1fr', gap: '18px' }}>
        <div className="card" style={{ margin: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '16px' }}>🏫 Danh mục Trường & Cấu hình Miền EDU</h3>
              <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#64748B' }}>
                Đuôi email định danh sinh viên từng trường đang hoạt động trong CSDL
              </p>
            </div>
            <button
              onClick={() => navigate('/schools')}
              style={{
                background: '#0D6EFD',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                padding: '7px 12px',
                fontSize: '12px',
                fontWeight: 'bold',
                cursor: 'pointer'
              }}
            >
              + Quản lý Trường & Khoa
            </button>
          </div>

          {schoolsOverview.length === 0 ? (
            <p style={{ color: '#94A3B8', fontStyle: 'italic', fontSize: '13px' }}>Chưa có trường học nào.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                <thead>
                  <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#64748B' }}>
                    <th style={{ padding: '8px 10px', textAlign: 'left' }}>TRƯỜNG ĐẠI HỌC</th>
                    <th style={{ padding: '8px 10px', textAlign: 'left' }}>MIỀN EMAIL EDU</th>
                    <th style={{ padding: '8px 10px', textAlign: 'center' }}>SỐ KHOA</th>
                    <th style={{ padding: '8px 10px', textAlign: 'center' }}>TÀI KHOẢN / SV</th>
                  </tr>
                </thead>
                <tbody>
                  {schoolsOverview.slice(0, 6).map((s) => (
                    <tr key={s.ma_truong} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '10px' }}>
                        <strong>{s.ten_truong}</strong>
                        <div style={{ color: '#64748B', fontSize: '11px' }}>Mã: {s.ma_code}</div>
                      </td>
                      <td style={{ padding: '10px' }}>
                        <span style={{ background: '#EFF6FF', color: '#1D4ED8', padding: '3px 8px', borderRadius: '4px', fontFamily: 'monospace' }}>
                          @{s.mien_email_edu}
                        </span>
                      </td>
                      <td style={{ padding: '10px', textAlign: 'center', fontWeight: '600' }}>
                        {formatNumber(s.so_khoa)}
                      </td>
                      <td style={{ padding: '10px', textAlign: 'center' }}>
                        <div style={{ fontWeight: 'bold', color: '#0A3A75' }}>
                          {formatNumber(s.so_nguoi_dung)} TK
                        </div>
                        <div style={{ color: '#64748B', fontSize: '10px' }}>
                          {formatNumber(s.so_sinh_vien)} SV
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Độ phủ Liên minh EDU (Donut chart dữ liệu thật) */}
        <div className="card" style={{ margin: 0 }}>
          <h3 style={{ margin: '0 0 4px 0', fontSize: '16px' }}>Phân bổ tài khoản theo Trường</h3>
          <p style={{ margin: '0 0 16px 0', fontSize: '12px', color: '#64748B' }}>
            Tỉ lệ tài khoản thực tế theo từng trường liên kết ({formatNumber(summary.student_users)} sinh viên)
          </p>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '146px' }}>
            <div
              style={{
                width: '132px',
                height: '132px',
                borderRadius: '50%',
                background: donutSegments.gradient,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(0,0,0,0.08)'
              }}
            >
              <div
                style={{
                  width: '84px',
                  height: '84px',
                  borderRadius: '50%',
                  background: 'white',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <span style={{ fontSize: '20px', fontWeight: 'bold', color: '#0A3A75' }}>
                  {schoolsOverview.length}
                </span>
                <span style={{ fontSize: '9px', color: '#64748B', textAlign: 'center' }}>trường đối tác</span>
              </div>
            </div>
          </div>

          <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '7px', fontSize: '11px' }}>
            {donutSegments.items.length === 0 ? (
              <span style={{ color: '#94A3B8', textAlign: 'center' }}>Chưa có dữ liệu phân bổ</span>
            ) : (
              donutSegments.items.map((sl) => (
                <div key={sl.code} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    <span style={{ color: sl.color }}>●</span> {sl.name}
                  </span>
                  <strong style={{ color: sl.color, flexShrink: 0 }}>
                    {sl.pct.toFixed(1)}% ({sl.count})
                  </strong>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* HÀNG 4: QUẢN TRỊ NGƯỜI DÙNG NHANH */}
      <div className="card" style={{ margin: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '16px' }}>👥 Quản trị Người dùng, Phân quyền & Khóa tài khoản</h3>
            <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#64748B' }}>
              Hiển thị {usersData.items.length} / {formatNumber(usersData.total)} người dùng — mọi thao tác khóa/phân quyền tự động ghi Audit Log
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <input
              type="text"
              placeholder="🔍 Lọc theo tên hoặc Email..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              style={{ fontSize: '12px', padding: '6px 10px', minWidth: '200px' }}
            />
            <select
              value={userRoleFilter}
              onChange={(e) => setUserRoleFilter(e.target.value)}
              style={{ fontSize: '12px', padding: '6px 8px', borderRadius: '6px', border: '1px solid #CBD5E1' }}
            >
              <option value="">Tất cả vai trò</option>
              <option value="student">Sinh viên</option>
              <option value="moderator">Moderator</option>
              <option value="admin">Admin</option>
            </select>
            <select
              value={userStatusFilter}
              onChange={(e) => setUserStatusFilter(e.target.value)}
              style={{ fontSize: '12px', padding: '6px 8px', borderRadius: '6px', border: '1px solid #CBD5E1' }}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="active">Active</option>
              <option value="locked">Locked</option>
            </select>
            <button
              onClick={() => navigate('/users')}
              style={{ background: '#F1F5F9', border: '1px solid #CBD5E1', borderRadius: '6px', padding: '6px 12px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer', color: '#0A3A75' }}
            >
              Xem tất cả →
            </button>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
            <thead>
              <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#64748B' }}>
                <th style={{ padding: '8px 10px', textAlign: 'left' }}>HỌ VÀ TÊN</th>
                <th style={{ padding: '8px 10px', textAlign: 'left' }}>EMAIL EDU</th>
                <th style={{ padding: '8px 10px', textAlign: 'center' }}>VAI TRÒ</th>
                <th style={{ padding: '8px 10px', textAlign: 'center' }}>TRẠNG THÁI</th>
                <th style={{ padding: '8px 10px', textAlign: 'center' }}>THAO TÁC NHANH</th>
              </tr>
            </thead>
            <tbody>
              {usersData.items.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: '16px', textAlign: 'center', color: '#94A3B8' }}>
                    Không tìm thấy người dùng phù hợp.
                  </td>
                </tr>
              ) : (
                usersData.items.map((u) => {
                  const isLocked = u.trang_thai_tai_khoan === 'locked';
                  const isAdmin = u.vai_tro === 'admin';
                  return (
                    <tr
                      key={u.ma_nguoi_dung}
                      style={{
                        borderBottom: '1px solid #F1F5F9',
                        background: isLocked ? '#FEF2F2' : 'transparent'
                      }}
                    >
                      <td style={{ padding: '10px' }}>
                        <strong>{u.ho_ten || 'Chưa cập nhật'}</strong>
                        <div style={{ color: '#64748B', fontSize: '11px' }}>
                          {u.ten_truong || 'Chưa chọn trường'} {u.ten_khoa ? `• ${u.ten_khoa}` : ''}
                        </div>
                      </td>
                      <td style={{ padding: '10px', fontFamily: 'monospace', color: isLocked ? '#DC2626' : '#334155' }}>
                        {u.email}
                      </td>
                      <td style={{ padding: '10px', textAlign: 'center' }}>
                        <span
                          style={{
                            background: u.vai_tro === 'admin' ? '#FEF3C7' : u.vai_tro === 'moderator' ? '#E0F2FE' : '#F1F5F9',
                            color: u.vai_tro === 'admin' ? '#B45309' : u.vai_tro === 'moderator' ? '#0369A1' : '#475569',
                            padding: '3px 8px',
                            borderRadius: '6px',
                            fontWeight: 'bold'
                          }}
                        >
                          {u.vai_tro}
                        </span>
                      </td>
                      <td style={{ padding: '10px', textAlign: 'center' }}>
                        <span
                          style={{
                            color: isLocked ? 'white' : '#15803D',
                            background: isLocked ? '#DC2626' : '#DCFCE7',
                            padding: '3px 8px',
                            borderRadius: '12px',
                            fontWeight: 'bold'
                          }}
                        >
                          {isLocked ? '🔒 Locked' : '● Active'}
                        </span>
                      </td>
                      <td style={{ padding: '10px', textAlign: 'center' }}>
                        {isAdmin ? (
                          <span style={{ color: '#94A3B8', fontSize: '11px' }}>Quản trị viên</span>
                        ) : (
                          <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                            <button
                              onClick={() => handleToggleModerator(u)}
                              style={{
                                background: '#E0F2FE',
                                color: '#0369A1',
                                border: 'none',
                                borderRadius: '4px',
                                padding: '4px 8px',
                                fontSize: '11px',
                                fontWeight: 'bold',
                                cursor: 'pointer'
                              }}
                            >
                              {u.vai_tro === 'moderator' ? 'Thu hồi Mod' : 'Cấp Moderator'}
                            </button>
                            <button
                              onClick={() => handleToggleUserLock(u)}
                              style={{
                                background: isLocked ? '#0A3A75' : '#FEE2E2',
                                color: isLocked ? 'white' : '#DC2626',
                                border: 'none',
                                borderRadius: '4px',
                                padding: '4px 8px',
                                fontSize: '11px',
                                fontWeight: 'bold',
                                cursor: 'pointer'
                              }}
                            >
                              {isLocked ? 'Mở khóa' : 'Khóa'}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* HÀNG 5: NHẬT KÝ KIỂM TOÁN GẦN ĐÂY (NHAT_KY_KIEM_TOAN) */}
      <div className="card" style={{ margin: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '16px' }}>🛡️ Nhật ký Kiểm toán gần đây (NHAT_KY_KIEM_TOAN)</h3>
            <p style={{ margin: '4px 0 0 0', fontSize: '11px', color: '#64748B' }}>
              Tổng số {formatNumber(summary.total_audit_logs)} bản ghi hoạt động quản trị & kiểm duyệt
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={handleExportAuditCsv}
              disabled={exportingCsv}
              style={{
                background: '#F1F5F9',
                color: '#0A3A75',
                border: '1px solid #CBD5E1',
                borderRadius: '6px',
                padding: '6px 12px',
                fontSize: '11px',
                fontWeight: 'bold',
                cursor: exportingCsv ? 'not-allowed' : 'pointer'
              }}
            >
              {exportingCsv ? 'Đang xuất...' : '📥 XUẤT CSV AUDIT'}
            </button>
            <button
              onClick={() => navigate('/audit-logs')}
              style={{
                background: '#0D6EFD',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                padding: '6px 12px',
                fontSize: '11px',
                fontWeight: 'bold',
                cursor: 'pointer'
              }}
            >
              Xem toàn bộ →
            </button>
          </div>
        </div>

        {recentAuditLogs.length === 0 ? (
          <p style={{ color: '#94A3B8', fontStyle: 'italic', fontSize: '13px' }}>Chưa có bản ghi nhật ký kiểm toán.</p>
        ) : (
          <div style={{ overflowX: 'auto', marginTop: '10px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#64748B' }}>
                  <th style={{ padding: '8px', textAlign: 'left' }}>THỜI GIAN</th>
                  <th style={{ padding: '8px', textAlign: 'left' }}>TÀI KHOẢN THAO TÁC</th>
                  <th style={{ padding: '8px', textAlign: 'center' }}>HÀNH ĐỘNG</th>
                  <th style={{ padding: '8px', textAlign: 'left' }}>CHI TIẾT</th>
                </tr>
              </thead>
              <tbody>
                {recentAuditLogs.map((log) => (
                  <tr key={log.ma_nhat_ky} style={{ borderBottom: '1px solid #F1F5F9' }}>
                    <td style={{ padding: '8px', color: '#64748B', whiteSpace: 'nowrap' }}>{formatDate(log.ngay_tao)}</td>
                    <td style={{ padding: '8px' }}>
                      <strong>{log.ho_ten_nguoi_thuc_hien || 'Admin'}</strong>{' '}
                      <span style={{ color: '#64748B', fontSize: '11px' }}>({log.email_nguoi_thuc_hien})</span>
                    </td>
                    <td style={{ padding: '8px', textAlign: 'center' }}>
                      <span
                        style={{
                          ...getActionBadgeStyle(log.hanh_dong),
                          padding: '2px 7px',
                          borderRadius: '4px',
                          fontWeight: 'bold',
                          fontSize: '11px',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {String(log.hanh_dong || '').toUpperCase()}
                      </span>
                    </td>
                    <td style={{ padding: '8px', color: '#334155' }}>
                      {log.chi_tiet || `${log.loai_thuc_the}${log.ma_thuc_the ? ` #${log.ma_thuc_the}` : ''}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL SOẠN THÔNG BÁO IN-APP NHANH */}
      {showBroadcastModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15,23,42,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999
          }}
        >
          <div
            style={{
              background: 'white',
              borderRadius: '16px',
              width: '92%',
              maxWidth: '560px',
              padding: '24px',
              boxShadow: '0 20px 40px rgba(0,0,0,0.2)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '18px' }}>📢 Soạn thông báo In-App nhanh</h3>
              <button
                onClick={() => setShowBroadcastModal(false)}
                style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer', color: '#64748B' }}
              >
                ✕
              </button>
            </div>

            {broadcastSuccess && (
              <div style={{ padding: '10px 14px', background: '#D1E7DD', color: '#0F5132', borderRadius: '8px', marginBottom: '14px', fontSize: '13px' }}>
                ✅ {broadcastSuccess}
              </div>
            )}

            <form onSubmit={handleSendBroadcast} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 'bold', marginBottom: '4px' }}>Tiêu đề thông báo *</label>
                <input
                  type="text"
                  required
                  placeholder="VD: Thông báo bảo trì hệ thống / Sự kiện học thuật..."
                  value={broadcastForm.tieu_de}
                  onChange={(e) => setBroadcastForm({ ...broadcastForm, tieu_de: e.target.value })}
                  style={{ width: '100%', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 'bold', marginBottom: '4px' }}>Nội dung thông báo *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Nhập nội dung thông báo gửi đến app sinh viên..."
                  value={broadcastForm.noi_dung}
                  onChange={(e) => setBroadcastForm({ ...broadcastForm, noi_dung: e.target.value })}
                  style={{ width: '100%', boxSizing: 'border-box', padding: '8px', borderRadius: '6px', border: '1px solid #CBD5E1', fontFamily: 'inherit' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 'bold', marginBottom: '4px' }}>Đối tượng nhận</label>
                <select
                  value={broadcastForm.ma_truong}
                  onChange={(e) => setBroadcastForm({ ...broadcastForm, ma_truong: e.target.value })}
                  style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #CBD5E1' }}
                >
                  <option value="">Tất cả người dùng (Toàn hệ thống)</option>
                  {schoolsOverview.map((s) => (
                    <option key={s.ma_truong} value={s.ma_truong}>
                      Trường: {s.ten_truong} ({s.ma_code})
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 'bold', marginBottom: '4px' }}>Deep-link đến</label>
                  <select
                    value={broadcastForm.loai_tham_chieu}
                    onChange={(e) => setBroadcastForm({ ...broadcastForm, loai_tham_chieu: e.target.value })}
                    style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #CBD5E1' }}
                  >
                    <option value="none">Chỉ xem thông báo</option>
                    <option value="tai_lieu">Chi tiết tài liệu</option>
                  </select>
                </div>

                {broadcastForm.loai_tham_chieu === 'tai_lieu' && (
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 'bold', marginBottom: '4px' }}>Mã tài liệu (ID)</label>
                    <input
                      type="number"
                      min="1"
                      value={broadcastForm.ma_tham_chieu}
                      onChange={(e) => setBroadcastForm({ ...broadcastForm, ma_tham_chieu: e.target.value })}
                      placeholder="VD: 1"
                      style={{ width: '100%', boxSizing: 'border-box' }}
                    />
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => setShowBroadcastModal(false)}
                  style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #CBD5E1', background: 'white', cursor: 'pointer' }}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={sendingBroadcast}
                  style={{ padding: '8px 18px', borderRadius: '8px', border: 'none', background: '#0D6EFD', color: 'white', fontWeight: 'bold', cursor: sendingBroadcast ? 'not-allowed' : 'pointer' }}
                >
                  {sendingBroadcast ? 'Đang gửi...' : '🚀 Gửi thông báo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
