import { useCallback, useEffect, useState } from 'react';
import api from '../api';

const STATUS_META = {
  pending: { label: 'Chờ xử lý', bg: '#FEF3C7', color: '#B45309' },
  processing: { label: 'Đang xử lý', bg: '#E0F2FE', color: '#0369A1' },
  resolved: { label: 'Đã giải quyết', bg: '#DCFCE7', color: '#15803D' },
  closed: { label: 'Đã đóng', bg: '#F1F5F9', color: '#475569' }
};

export default function FeedbackPage() {
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, processing: 0, resolved: 0, closed: 0 });
  const [statusFilter, setStatusFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal xử lý góp ý
  const [selectedItem, setSelectedItem] = useState(null);
  const [replyStatus, setReplyStatus] = useState('resolved');
  const [replyText, setReplyText] = useState('');
  const [saving, setSaving] = useState(false);

  // Preview ảnh phóng to
  const [previewImageUrl, setPreviewImageUrl] = useState('');

  const apiBaseOrigin = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api').replace(/\/api\/?$/, '');

  const fetchFeedback = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get('/feedback/admin', {
        params: {
          status: statusFilter || undefined,
          search: searchQuery || undefined
        }
      });
      setItems(res.data?.items || []);
      if (res.data?.stats) {
        setStats(res.data.stats);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải danh sách góp ý');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQuery]);

  useEffect(() => {
    fetchFeedback();
  }, [fetchFeedback]);

  const openHandleModal = (item) => {
    setSelectedItem(item);
    setReplyStatus(item.trang_thai === 'pending' ? 'resolved' : item.trang_thai);
    setReplyText(item.phan_hoi_admin || '');
  };

  const handleSaveReply = async (e) => {
    e.preventDefault();
    if (!selectedItem) return;

    try {
      setSaving(true);
      await api.patch(`/feedback/admin/${selectedItem.ma_gop_y}`, {
        trang_thai: replyStatus,
        phan_hoi_admin: replyText.trim() || null
      });
      setSelectedItem(null);
      await fetchFeedback();
    } catch (err) {
      alert(err.response?.data?.message || 'Lỗi cập nhật góp ý');
    } finally {
      setSaving(false);
    }
  };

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

  const resolveImageUrl = (link) => {
    if (!link) return null;
    if (/^https?:\/\//i.test(link)) return link;
    return `${apiBaseOrigin}${link.startsWith('/') ? '' : '/'}${link}`;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Thống kê nhanh */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px' }}>
        <div className="card" style={{ margin: 0, borderTop: '4px solid #0D6EFD', padding: '16px' }}>
          <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 'bold' }}>TỔNG GÓP Ý</div>
          <div style={{ fontSize: '28px', fontWeight: 'bold', marginTop: '6px' }}>{stats.total || 0}</div>
        </div>
        <div className="card" style={{ margin: 0, borderTop: '4px solid #F59E0B', padding: '16px' }}>
          <div style={{ fontSize: '12px', color: '#B45309', fontWeight: 'bold' }}>CHỜ XỬ LÝ</div>
          <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#B45309', marginTop: '6px' }}>{stats.pending || 0}</div>
        </div>
        <div className="card" style={{ margin: 0, borderTop: '4px solid #0284C7', padding: '16px' }}>
          <div style={{ fontSize: '12px', color: '#0369A1', fontWeight: 'bold' }}>ĐANG XỬ LÝ</div>
          <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#0369A1', marginTop: '6px' }}>{stats.processing || 0}</div>
        </div>
        <div className="card" style={{ margin: 0, borderTop: '4px solid #16A34A', padding: '16px' }}>
          <div style={{ fontSize: '12px', color: '#15803D', fontWeight: 'bold' }}>ĐÃ GIẢI QUYẾT</div>
          <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#15803D', marginTop: '6px' }}>{stats.resolved || 0}</div>
        </div>
      </div>

      {/* Bảng quản lý góp ý */}
      <div className="card" style={{ margin: 0 }}>
        <h2 style={{ marginTop: 0, marginBottom: '6px' }}>💬 Quản lý Góp ý & Phản hồi sinh viên</h2>
        <p style={{ color: '#64748B', fontSize: '13px', marginTop: 0 }}>
          Xem ảnh đính kèm, cập nhật trạng thái và phản hồi trực tiếp tới sinh viên (tự động gửi thông báo in-app và ghi Audit Log).
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSearchQuery(searchInput.trim());
          }}
          style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px', alignItems: 'center' }}
        >
          <input
            type="text"
            placeholder="Tìm theo tiêu đề, nội dung, sinh viên..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            style={{ minWidth: '240px', flex: '1 1 220px' }}
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
          >
            <option value="">-- Tất cả trạng thái --</option>
            <option value="pending">Chờ xử lý</option>
            <option value="processing">Đang xử lý</option>
            <option value="resolved">Đã giải quyết</option>
            <option value="closed">Đã đóng</option>
          </select>
          <button
            type="submit"
            style={{ background: '#0D6EFD', color: 'white', border: 'none', borderRadius: '8px', padding: '9px 16px', fontWeight: 'bold', cursor: 'pointer' }}
          >
            🔍 Lọc
          </button>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('');
              setSearchInput('');
              setSearchQuery('');
            }}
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

        {loading ? (
          <p>Đang tải danh sách góp ý...</p>
        ) : items.length === 0 ? (
          <p style={{ color: '#94A3B8', fontStyle: 'italic' }}>Không có góp ý nào.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: '#F1F5F9', borderBottom: '2px solid #E2E8F0', textAlign: 'left' }}>
                  <th style={{ padding: '10px' }}>Thời gian</th>
                  <th style={{ padding: '10px' }}>Sinh viên</th>
                  <th style={{ padding: '10px' }}>Loại & Nội dung</th>
                  <th style={{ padding: '10px' }}>Ảnh đính kèm</th>
                  <th style={{ padding: '10px' }}>Trạng thái</th>
                  <th style={{ padding: '10px', textAlign: 'center' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const meta = STATUS_META[item.trang_thai] || STATUS_META.pending;
                  const imgUrl = resolveImageUrl(item.link_hinh_anh);
                  return (
                    <tr key={item.ma_gop_y} style={{ borderBottom: '1px solid #F1F5F9', verticalAlign: 'top' }}>
                      <td style={{ padding: '10px', whiteSpace: 'nowrap', color: '#64748B' }}>
                        <div>#{item.ma_gop_y}</div>
                        <div style={{ fontSize: '11px' }}>{formatDate(item.ngay_tao)}</div>
                      </td>
                      <td style={{ padding: '10px' }}>
                        <strong>{item.ho_ten_nguoi_gui || 'Sinh viên'}</strong>
                        <div style={{ fontSize: '11px', color: '#64748B' }}>{item.email_nguoi_gui}</div>
                        {item.ten_truong && (
                          <div style={{ fontSize: '11px', color: '#0369A1' }}>{item.ten_truong}</div>
                        )}
                      </td>
                      <td style={{ padding: '10px', maxWidth: '380px' }}>
                        <span style={{ background: '#EFF6FF', color: '#1D4ED8', padding: '2px 7px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold' }}>
                          {item.loai_van_de}
                        </span>
                        {item.tieu_de && (
                          <div style={{ fontWeight: 'bold', marginTop: '6px', color: '#0F172A' }}>{item.tieu_de}</div>
                        )}
                        <div style={{ color: '#334155', marginTop: '4px', lineHeight: 1.4 }}>{item.mo_ta}</div>
                        {item.phan_hoi_admin && (
                          <div style={{ marginTop: '8px', padding: '8px 10px', background: '#F0F9FF', borderLeft: '3px solid #0284C7', borderRadius: '4px', fontSize: '12px' }}>
                            <strong>Phản hồi ({item.ten_nguoi_phan_hoi || 'Admin'}):</strong> {item.phan_hoi_admin}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '10px' }}>
                        {imgUrl ? (
                          <img
                            src={imgUrl}
                            alt="Đính kèm góp ý"
                            onClick={() => setPreviewImageUrl(imgUrl)}
                            style={{
                              width: '72px',
                              height: '72px',
                              objectFit: 'cover',
                              borderRadius: '8px',
                              border: '1px solid #CBD5E1',
                              cursor: 'zoom-in'
                            }}
                          />
                        ) : (
                          <span style={{ color: '#94A3B8', fontSize: '12px' }}>Không có</span>
                        )}
                      </td>
                      <td style={{ padding: '10px', whiteSpace: 'nowrap' }}>
                        <span
                          style={{
                            background: meta.bg,
                            color: meta.color,
                            padding: '4px 10px',
                            borderRadius: '12px',
                            fontSize: '11px',
                            fontWeight: 'bold'
                          }}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td style={{ padding: '10px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <button
                          type="button"
                          onClick={() => openHandleModal(item)}
                          style={{
                            background: '#0D6EFD',
                            color: 'white',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '6px 12px',
                            fontSize: '12px',
                            fontWeight: 'bold',
                            cursor: 'pointer'
                          }}
                        >
                          Xử lý / Phản hồi
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal xử lý góp ý */}
      {selectedItem && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999
          }}
        >
          <div style={{ background: 'white', borderRadius: '14px', width: '92%', maxWidth: '540px', padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0 }}>Phản hồi góp ý #{selectedItem.ma_gop_y}</h3>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer', color: '#64748B' }}
              >
                ✕
              </button>
            </div>

            <div style={{ background: '#F8FAFC', borderRadius: '8px', padding: '12px', marginBottom: '14px', fontSize: '13px' }}>
              <div><strong>Người gửi:</strong> {selectedItem.ho_ten_nguoi_gui} ({selectedItem.email_nguoi_gui})</div>
              <div style={{ marginTop: '4px' }}><strong>Loại:</strong> {selectedItem.loai_van_de}</div>
              {selectedItem.tieu_de && <div style={{ marginTop: '4px' }}><strong>Tiêu đề:</strong> {selectedItem.tieu_de}</div>}
              <div style={{ marginTop: '4px', color: '#334155' }}>{selectedItem.mo_ta}</div>
            </div>

            <form onSubmit={handleSaveReply} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontWeight: 'bold', fontSize: '13px', marginBottom: '6px' }}>
                  Trạng thái xử lý
                </label>
                <select
                  value={replyStatus}
                  onChange={(e) => setReplyStatus(e.target.value)}
                  style={{ width: '100%', padding: '9px 10px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
                >
                  <option value="pending">Chờ xử lý (pending)</option>
                  <option value="processing">Đang xử lý (processing)</option>
                  <option value="resolved">Đã giải quyết (resolved)</option>
                  <option value="closed">Đã đóng (closed)</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontWeight: 'bold', fontSize: '13px', marginBottom: '6px' }}>
                  Nội dung phản hồi gửi tới sinh viên
                </label>
                <textarea
                  rows={4}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Nhập hướng giải quyết hoặc cảm ơn sinh viên..."
                  style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box', fontFamily: 'inherit' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #CBD5E1', background: 'white', cursor: 'pointer' }}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  style={{ padding: '8px 18px', borderRadius: '8px', border: 'none', background: '#0D6EFD', color: 'white', fontWeight: 'bold', cursor: saving ? 'not-allowed' : 'pointer' }}
                >
                  {saving ? 'Đang lưu...' : 'Lưu & Gửi thông báo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal phóng to ảnh */}
      {previewImageUrl && (
        <div
          onClick={() => setPreviewImageUrl('')}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            cursor: 'zoom-out'
          }}
        >
          <img
            src={previewImageUrl}
            alt="Ảnh phóng to"
            style={{ maxWidth: '90vw', maxHeight: '90vh', borderRadius: '10px', boxShadow: '0 10px 30px rgba(0,0,0,0.4)' }}
          />
        </div>
      )}
    </div>
  );
}
