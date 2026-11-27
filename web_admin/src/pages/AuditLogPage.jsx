import { useCallback, useEffect, useState } from 'react';
import api from '../api';

const INITIAL_FILTERS = {
  action: '',
  entity: '',
  search: '',
  fromDate: '',
  toDate: '',
  page: 1,
  limit: 25
};

export default function AuditLogPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [searchInput, setSearchInput] = useState('');
  const [pagination, setPagination] = useState({ total: 0, total_pages: 1 });

  const fetchLogs = useCallback(async (activeFilters) => {
    try {
      setLoading(true);
      setError('');
      const params = {
        action: activeFilters.action || undefined,
        entity: activeFilters.entity || undefined,
        search: activeFilters.search || undefined,
        fromDate: activeFilters.fromDate || undefined,
        toDate: activeFilters.toDate || undefined,
        page: activeFilters.page,
        limit: activeFilters.limit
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
  }, []);

  useEffect(() => {
    fetchLogs(filters);
  }, [filters, fetchLogs]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setFilters((prev) => ({
      ...prev,
      search: searchInput.trim(),
      page: 1
    }));
  };

  const handleReset = () => {
    setSearchInput('');
    setFilters(INITIAL_FILTERS);
  };

  const handleExportCsv = async () => {
    try {
      setExporting(true);
      const params = {
        action: filters.action || undefined,
        entity: filters.entity || undefined,
        search: filters.search || undefined,
        fromDate: filters.fromDate || undefined,
        toDate: filters.toDate || undefined
      };
      const res = await api.get('/admin/audit-logs/export', {
        params,
        responseType: 'blob'
      });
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
      setExporting(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  const getActionBadge = (action) => {
    const upper = String(action || '').toUpperCase();
    let bg = '#64748B';
    if (upper.includes('APPROVE') || upper.includes('UNLOCK') || upper.includes('RESTORE') || upper.includes('GRANT')) {
      bg = '#16A34A';
    } else if (upper.includes('REJECT') || upper.includes('LOCK') || upper.includes('DELETE') || upper.includes('REVOKE') || upper.includes('HIDE')) {
      bg = '#DC2626';
    } else if (upper.includes('SEND_GLOBAL') || upper.includes('NOTIF') || upper.includes('CREATE')) {
      bg = '#0D6EFD';
    } else if (upper.includes('RESOLVE') || upper.includes('UPDATE')) {
      bg = '#0284C7';
    }

    return (
      <span
        style={{
          background: bg,
          color: 'white',
          padding: '3px 8px',
          borderRadius: '6px',
          fontSize: '11px',
          fontWeight: 'bold',
          display: 'inline-block',
          whiteSpace: 'nowrap'
        }}
      >
        {upper}
      </span>
    );
  };

  return (
    <div>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
          <div>
            <h2 style={{ marginTop: 0, marginBottom: '4px' }}>🛡️ Nhật ký kiểm toán hệ thống (Audit Logs)</h2>
            <p style={{ color: '#64748B', margin: 0, fontSize: '13px' }}>
              Ghi nhận toàn bộ thao tác quan trọng của Quản trị viên và Kiểm duyệt viên: duyệt/từ chối bài, ẩn/xóa tài liệu, xử lý báo cáo, khóa user, cấu hình trường/khoa, phát thông báo...
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting}
            style={{
              background: '#0F172A',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              padding: '9px 14px',
              fontSize: '13px',
              fontWeight: 'bold',
              cursor: exporting ? 'not-allowed' : 'pointer'
            }}
          >
            {exporting ? 'Đang xuất...' : '📥 Xuất CSV'}
          </button>
        </div>

        {/* Bộ lọc & tìm kiếm (UC-D19) */}
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px', alignItems: 'center' }}>
          <input
            type="text"
            placeholder="Tìm theo chi tiết, hành động, tên hoặc email..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            style={{ minWidth: '240px', flex: '1 1 220px' }}
          />

          <select
            value={filters.action}
            onChange={(e) => setFilters((prev) => ({ ...prev, action: e.target.value, page: 1 }))}
            style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
          >
            <option value="">-- Tất cả hành động --</option>
            <option value="APPROVE_DOCUMENT">Duyệt tài liệu (APPROVE_DOCUMENT)</option>
            <option value="REJECT_DOCUMENT">Từ chối tài liệu (REJECT_DOCUMENT)</option>
            <option value="HIDE_DOCUMENT">Ẩn tài liệu (HIDE_DOCUMENT)</option>
            <option value="AUTO_HIDE_DOCUMENT">Tự động ẩn tài liệu (AUTO_HIDE_DOCUMENT)</option>
            <option value="DELETE_DOCUMENT">Xóa tài liệu (DELETE_DOCUMENT)</option>
            <option value="RESTORE_DOCUMENT">Khôi phục tài liệu (RESTORE_DOCUMENT)</option>
            <option value="LOCK_USER">Khóa tài khoản (LOCK_USER)</option>
            <option value="UNLOCK_USER">Mở khóa tài khoản (UNLOCK_USER)</option>
            <option value="GRANT_MODERATOR">Cấp quyền Moderator (GRANT_MODERATOR)</option>
            <option value="REVOKE_MODERATOR">Thu hồi Moderator (REVOKE_MODERATOR)</option>
            <option value="RESOLVE_REPORT_KEEP">Xử lý báo cáo: Giữ nguyên</option>
            <option value="RESOLVE_REPORT_HIDE">Xử lý báo cáo: Ẩn nội dung</option>
            <option value="RESOLVE_REPORT_DELETE">Xử lý báo cáo: Xóa nội dung</option>
            <option value="SEND_GLOBAL_NOTIFICATION">Phát thông báo hệ thống</option>
            <option value="RESOLVE_FEEDBACK">Xử lý phản hồi / góp ý</option>
            <option value="CREATE_SCHOOL">Thêm trường học</option>
            <option value="UPDATE_SCHOOL">Cập nhật trường học</option>
            <option value="CREATE_DEPARTMENT">Thêm khoa</option>
            <option value="UPDATE_DEPARTMENT">Cập nhật khoa</option>
            <option value="DELETE_DEPARTMENT">Xóa khoa</option>
          </select>

          <select
            value={filters.entity}
            onChange={(e) => setFilters((prev) => ({ ...prev, entity: e.target.value, page: 1 }))}
            style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
          >
            <option value="">-- Tất cả thực thể --</option>
            <option value="tai_lieu">Tài liệu</option>
            <option value="binh_luan">Bình luận</option>
            <option value="nguoi_dung">Người dùng</option>
            <option value="truong_hoc">Trường học</option>
            <option value="khoa">Khoa</option>
            <option value="mon_hoc">Môn học</option>
            <option value="loai_tai_lieu">Loại tài liệu</option>
            <option value="thong_bao">Thông báo</option>
            <option value="gop_y">Góp ý / Phản hồi</option>
          </select>

          <input
            type="date"
            title="Từ ngày"
            value={filters.fromDate}
            onChange={(e) => setFilters((prev) => ({ ...prev, fromDate: e.target.value, page: 1 }))}
            style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
          />
          <input
            type="date"
            title="Đến ngày"
            value={filters.toDate}
            onChange={(e) => setFilters((prev) => ({ ...prev, toDate: e.target.value, page: 1 }))}
            style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
          />

          <button
            type="submit"
            style={{ background: '#0D6EFD', color: 'white', border: 'none', borderRadius: '8px', padding: '9px 16px', cursor: 'pointer', fontWeight: 'bold' }}
          >
            🔍 Tìm kiếm
          </button>

          <button
            type="button"
            onClick={handleReset}
            style={{ background: '#64748B', color: 'white', border: 'none', borderRadius: '8px', padding: '9px 14px', cursor: 'pointer' }}
          >
            Đặt lại
          </button>
        </form>

        {error && (
          <div style={{ padding: '10px 14px', background: '#F8D7DA', color: '#842029', borderRadius: '8px', marginBottom: '14px' }}>
            {error}
          </div>
        )}

        {/* Bảng danh sách log */}
        {loading ? (
          <p>Đang tải nhật ký kiểm toán...</p>
        ) : logs.length === 0 ? (
          <p style={{ color: '#888', fontStyle: 'italic' }}>Không tìm thấy bản ghi nhật ký nào phù hợp.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: '#F1F5F9', borderBottom: '2px solid #E2E8F0' }}>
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
                  <tr key={log.ma_nhat_ky} style={{ borderBottom: '1px solid #F1F5F9' }}>
                    <td style={{ padding: '10px', whiteSpace: 'nowrap', color: '#475569' }}>
                      {formatDate(log.ngay_tao)}
                    </td>
                    <td style={{ padding: '10px' }}>
                      <strong>{log.ho_ten_nguoi_thuc_hien || 'Admin'}</strong>
                      <span style={{ marginLeft: '6px', fontSize: '10px', background: '#E2E8F0', color: '#334155', padding: '1px 5px', borderRadius: '4px' }}>
                        {log.vai_tro_nguoi_thuc_hien}
                      </span>
                      <div style={{ fontSize: '11px', color: '#64748B' }}>{log.email_nguoi_thuc_hien}</div>
                    </td>
                    <td style={{ padding: '10px' }}>
                      {getActionBadge(log.hanh_dong)}
                    </td>
                    <td style={{ padding: '10px', whiteSpace: 'nowrap' }}>
                      <span>{log.loai_thuc_the}</span>
                      {log.ma_thuc_the != null && (
                        <span style={{ color: '#0D6EFD', fontWeight: 'bold' }}> #{log.ma_thuc_the}</span>
                      )}
                    </td>
                    <td style={{ padding: '10px', maxWidth: '380px', color: '#1E293B' }}>
                      {log.chi_tiet || '—'}
                    </td>
                    <td style={{ padding: '10px', color: '#64748B', fontSize: '12px', fontFamily: 'monospace' }}>
                      {log.ip_address || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Phân trang */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px', fontSize: '13px' }}>
              <span>
                Tổng số: <strong>{pagination.total}</strong> bản ghi (Trang {filters.page} / {pagination.total_pages})
              </span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  disabled={filters.page <= 1}
                  onClick={() => setFilters((prev) => ({ ...prev, page: prev.page - 1 }))}
                  style={{ padding: '6px 12px', borderRadius: '6px', border: '1px solid #CBD5E1', cursor: filters.page <= 1 ? 'not-allowed' : 'pointer' }}
                >
                  ◀ Trước
                </button>
                <button
                  disabled={filters.page >= pagination.total_pages}
                  onClick={() => setFilters((prev) => ({ ...prev, page: prev.page + 1 }))}
                  style={{ padding: '6px 12px', borderRadius: '6px', border: '1px solid #CBD5E1', cursor: filters.page >= pagination.total_pages ? 'not-allowed' : 'pointer' }}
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
