import { useEffect, useState } from 'react';
import api from '../api';

export default function AuditLogPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({
    action: '',
    entity: '',
    search: '',
    page: 1,
    limit: 25
  });
  const [pagination, setPagination] = useState({ total: 0, total_pages: 1 });

  const fetchLogs = async () => {
    try {
      setLoading(true);
      setError('');
      const params = {
        action: filters.action || undefined,
        entity: filters.entity || undefined,
        search: filters.search || undefined,
        page: filters.page,
        limit: filters.limit
      };

      const res = await api.get('/admin/audit-logs', { params });
      setLogs(res.data?.items || []);
      setPagination({
        total: res.data?.total || 0,
        total_pages: res.data?.total_pages || 1
      });
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || 'Không thể tải nhật ký kiểm toán');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [filters.page, filters.action, filters.entity]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setFilters(prev => ({ ...prev, page: 1 }));
    fetchLogs();
  };

  // Format ngày giờ Việt Nam
  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  // Badge màu sắc cho các hành động
  const getActionBadge = (action) => {
    let bg = '#6c757d';
    if (action.includes('APPROVE')) bg = '#198754';
    else if (action.includes('REJECT') || action.includes('LOCK') || action.includes('DELETE')) bg = '#dc3545';
    else if (action.includes('SEND_GLOBAL') || action.includes('NOTIF')) bg = '#0d6efd';
    else if (action.includes('RESOLVE')) bg = '#0dcaf0';

    return (
      <span style={{
        background: bg,
        color: 'white',
        padding: '3px 8px',
        borderRadius: '6px',
        fontSize: '11px',
        fontWeight: 'bold',
        display: 'inline-block'
      }}>
        {action}
      </span>
    );
  };

  return (
    <div>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>🛡️ Nhật ký kiểm toán hệ thống (Audit Logs)</h2>
        <p style={{ color: '#666' }}>
          Ghi nhận toàn bộ thao tác quan trọng của Quản trị viên và Kiểm duyệt viên: duyệt bài, từ chối, khóa user, phát thông báo...
        </p>

        {/* Bộ lọc */}
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '16px', alignItems: 'center' }}>
          <input
            type="text"
            placeholder="Tìm theo chi tiết, tên hoặc email..."
            value={filters.search}
            onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
            style={{ minWidth: '260px' }}
          />

          <select
            value={filters.action}
            onChange={(e) => setFilters(prev => ({ ...prev, action: e.target.value, page: 1 }))}
            style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #ccc' }}
          >
            <option value="">-- Tất cả hành động --</option>
            <option value="APPROVE_DOCUMENT">Duyệt tài liệu (APPROVE)</option>
            <option value="REJECT_DOCUMENT">Từ chối tài liệu (REJECT)</option>
            <option value="LOCK_USER">Khóa tài khoản (LOCK_USER)</option>
            <option value="UNLOCK_USER">Mở khóa tài khoản (UNLOCK_USER)</option>
            <option value="SEND_GLOBAL_NOTIFICATION">Phát thông báo hệ thống</option>
            <option value="RESOLVE_FEEDBACK">Xử lý phản hồi / góp ý</option>
          </select>

          <select
            value={filters.entity}
            onChange={(e) => setFilters(prev => ({ ...prev, entity: e.target.value, page: 1 }))}
            style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #ccc' }}
          >
            <option value="">-- Tất cả thực thể --</option>
            <option value="tai_lieu">Tài liệu</option>
            <option value="nguoi_dung">Người dùng</option>
            <option value="thong_bao">Thông báo</option>
            <option value="gop_y">Góp ý / Phản hồi</option>
          </select>

          <button type="submit" style={{ background: '#0d6efd', color: 'white', border: 'none', borderRadius: '8px', padding: '9px 16px', cursor: 'pointer', fontWeight: 'bold' }}>
            🔍 Tìm kiếm
          </button>

          <button
            type="button"
            onClick={() => {
              setFilters({ action: '', entity: '', search: '', page: 1, limit: 25 });
            }}
            style={{ background: '#6c757d', color: 'white', border: 'none', borderRadius: '8px', padding: '9px 14px', cursor: 'pointer' }}
          >
            Đặt lại
          </button>
        </form>

        {error && (
          <div style={{ padding: '10px 14px', background: '#f8d7da', color: '#842029', borderRadius: '8px', marginBottom: '14px' }}>
            {error}
          </div>
        )}

        {/* Bảng danh sách log */}
        {loading ? (
          <p>Đang tải nhật ký kiểm toán...</p>
        ) : logs.length === 0 ? (
          <p style={{ color: '#888', fontStyle: 'italic' }}>Không tìm thấy bản ghi nhật ký nào.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: '#f1f3f5', borderBottom: '2px solid #dee2e6' }}>
                  <th style={{ padding: '10px' }}>Thời gian</th>
                  <th style={{ padding: '10px' }}>Người thực hiện</th>
                  <th style={{ padding: '10px' }}>Hành động</th>
                  <th style={{ padding: '10px' }}>Thực thể</th>
                  <th style={{ padding: '10px' }}>Chi tiết thao tác</th>
                  <th style={{ padding: '10px' }}>IP</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.ma_nhat_ky} style={{ borderBottom: '1px solid #eee' }}>
                    <td style={{ padding: '10px', whiteSpace: 'nowrap', color: '#555' }}>
                      {formatDate(log.ngay_tao)}
                    </td>
                    <td style={{ padding: '10px' }}>
                      <strong>{log.ho_ten_nguoi_thuc_hien || 'Admin'}</strong>
                      <div style={{ fontSize: '11px', color: '#777' }}>{log.email_nguoi_thuc_hien}</div>
                    </td>
                    <td style={{ padding: '10px' }}>
                      {getActionBadge(log.hanh_dong)}
                    </td>
                    <td style={{ padding: '10px', whiteSpace: 'nowrap' }}>
                      <span style={{ textTransform: 'capitalize' }}>{log.loai_thuc_the}</span>
                      {log.ma_thuc_the && <span style={{ color: '#0d6efd', fontWeight: 'bold' }}> #{log.ma_thuc_the}</span>}
                    </td>
                    <td style={{ padding: '10px', maxWidth: '350px' }}>
                      {log.chi_tiet || '—'}
                    </td>
                    <td style={{ padding: '10px', color: '#777', fontSize: '12px' }}>
                      {log.ip_address || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Phân trang */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px', fontSize: '13px' }}>
              <span>Tổng số: <strong>{pagination.total}</strong> bản ghi (Trang {filters.page} / {pagination.total_pages})</span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  disabled={filters.page <= 1}
                  onClick={() => setFilters(prev => ({ ...prev, page: prev.page - 1 }))}
                  style={{ padding: '6px 12px', borderRadius: '6px', border: '1px solid #ccc', cursor: filters.page <= 1 ? 'not-allowed' : 'pointer' }}
                >
                  ◀ Trước
                </button>
                <button
                  disabled={filters.page >= pagination.total_pages}
                  onClick={() => setFilters(prev => ({ ...prev, page: prev.page + 1 }))}
                  style={{ padding: '6px 12px', borderRadius: '6px', border: '1px solid #ccc', cursor: filters.page >= pagination.total_pages ? 'not-allowed' : 'pointer' }}
                >
                  Sau ▶
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}