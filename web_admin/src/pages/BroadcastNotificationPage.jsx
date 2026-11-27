import { useEffect, useState } from 'react';
import api from '../api';

export default function BroadcastNotificationPage() {
  const [schools, setSchools] = useState([]);
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [form, setForm] = useState({
    tieu_de: '',
    noi_dung: '',
    loai_thong_bao: 'system_broadcast',
    loai_tham_chieu: 'none',
    ma_tham_chieu: '',
    ma_truong: ''
  });
  const [loading, setLoading] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const fetchHistory = () => {
    setLoadingHistory(true);
    api.get('/admin/notifications/broadcast-history?limit=15')
      .then((res) => setHistory(res.data?.items || []))
      .catch(() => setHistory([]))
      .finally(() => setLoadingHistory(false));
  };

  useEffect(() => {
    api.get('/auth/schools')
      .then((res) => setSchools(res.data?.items || []))
      .catch((err) => console.warn('Không thể tải trường:', err));
    fetchHistory();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleRequestSubmit = (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!form.tieu_de.trim() || !form.noi_dung.trim()) {
      setErrorMsg('Vui lòng nhập đầy đủ tiêu đề và nội dung thông báo');
      return;
    }

    if (form.loai_tham_chieu === 'tai_lieu' && (!form.ma_tham_chieu || Number(form.ma_tham_chieu) <= 0)) {
      setErrorMsg('Vui lòng nhập mã tài liệu hợp lệ khi chọn Deep-link đến tài liệu');
      return;
    }

    // UC9.3 bước 4: Xác nhận qua popup trước khi phát thông báo
    setShowConfirmModal(true);
  };

  const handleConfirmSend = async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      setSuccessMsg('');
      setShowConfirmModal(false);

      const payload = {
        tieu_de: form.tieu_de.trim(),
        noi_dung: form.noi_dung.trim(),
        loai_thong_bao: form.loai_thong_bao,
        loai_tham_chieu: form.loai_tham_chieu,
        ma_tham_chieu:
          form.loai_tham_chieu === 'tai_lieu' && form.ma_tham_chieu
            ? Number(form.ma_tham_chieu)
            : null,
        ma_truong: form.ma_truong ? Number(form.ma_truong) : null
      };

      const res = await api.post('/admin/notifications/broadcast', payload);
      setSuccessMsg(res.data?.message || 'Gửi thông báo thành công!');
      setForm({
        tieu_de: '',
        noi_dung: '',
        loai_thong_bao: 'system_broadcast',
        loai_tham_chieu: 'none',
        ma_tham_chieu: '',
        ma_truong: ''
      });
      fetchHistory();
    } catch (err) {
      console.error(err);
      setErrorMsg(err.response?.data?.message || 'Có lỗi xảy ra khi phát thông báo');
    } finally {
      setLoading(false);
    }
  };

  const selectedSchoolObj = schools.find((s) => String(s.ma_truong) === String(form.ma_truong));
  const targetLabel = selectedSchoolObj
    ? `Trường: ${selectedSchoolObj.ten_truong} (${selectedSchoolObj.ma_code})`
    : 'Tất cả người dùng đang hoạt động (Toàn hệ thống)';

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

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="card" style={{ margin: 0 }}>
        <h2 style={{ marginTop: 0 }}>📢 Gửi thông báo hệ thống (In-app Broadcast)</h2>
        <p style={{ color: '#64748B', fontSize: '13px' }}>
          Soạn và phát thông báo chung (bảo trì, cập nhật quy chế, sự kiện...) đến toàn bộ người dùng
          hoặc theo từng trường học. Hành động sẽ được tự động ghi nhận vào Nhật ký kiểm toán.
        </p>

        {successMsg && (
          <div style={{ padding: '12px 16px', background: '#D1E7DD', color: '#0F5132', borderRadius: '8px', marginBottom: '16px' }}>
            ✅ {successMsg}
          </div>
        )}

        {errorMsg && (
          <div style={{ padding: '12px 16px', background: '#F8D7DA', color: '#842029', borderRadius: '8px', marginBottom: '16px' }}>
            ❌ {errorMsg}
          </div>
        )}

        <form onSubmit={handleRequestSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '6px' }}>
              Tiêu đề thông báo <span style={{ color: 'red' }}>*</span>
            </label>
            <input
              type="text"
              name="tieu_de"
              value={form.tieu_de}
              onChange={handleChange}
              placeholder="VD: Thông báo bảo trì hệ thống / Khởi động tuần lễ ôn thi..."
              style={{ width: '100%', boxSizing: 'border-box' }}
              required
            />
          </div>

          <div>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '6px' }}>
              Nội dung chi tiết <span style={{ color: 'red' }}>*</span>
            </label>
            <textarea
              name="noi_dung"
              value={form.noi_dung}
              onChange={handleChange}
              rows={4}
              placeholder="Nhập nội dung chi tiết muốn gửi tới sinh viên..."
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '8px',
                border: '1px solid #CBD5E1',
                boxSizing: 'border-box',
                fontFamily: 'inherit'
              }}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '6px' }}>
                Loại thông báo
              </label>
              <select
                name="loai_thong_bao"
                value={form.loai_thong_bao}
                onChange={handleChange}
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
              >
                <option value="system_broadcast">Thông báo toàn hệ thống (system_broadcast)</option>
                <option value="admin_announcement">Thông báo chung từ Admin (admin_announcement)</option>
                <option value="system">Thông báo bảo trì / kỹ thuật (system)</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '6px' }}>
                Đối tượng nhận
              </label>
              <select
                name="ma_truong"
                value={form.ma_truong}
                onChange={handleChange}
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
              >
                <option value="">Tất cả người dùng (Toàn hệ thống)</option>
                {schools.map((s) => (
                  <option key={s.ma_truong} value={s.ma_truong}>
                    Trường: {s.ten_truong} ({s.ma_code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '6px' }}>
                Điều hướng Deep-link (Tùy chọn)
              </label>
              <select
                name="loai_tham_chieu"
                value={form.loai_tham_chieu}
                onChange={handleChange}
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
              >
                <option value="none">Chỉ xem nội dung thông báo (System)</option>
                <option value="tai_lieu">Mở chi tiết tài liệu (Deep-link Document)</option>
              </select>
            </div>

            {form.loai_tham_chieu === 'tai_lieu' && (
              <div>
                <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '6px' }}>
                  Mã tài liệu (Document ID) <span style={{ color: 'red' }}>*</span>
                </label>
                <input
                  type="number"
                  min="1"
                  name="ma_tham_chieu"
                  value={form.ma_tham_chieu}
                  onChange={handleChange}
                  placeholder="VD: 1, 2, 3..."
                  style={{ width: '100%', boxSizing: 'border-box' }}
                />
              </div>
            )}
          </div>

          <div style={{ marginTop: '8px' }}>
            <button
              type="submit"
              disabled={loading}
              style={{
                background: '#0D6EFD',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                padding: '12px 24px',
                fontSize: '15px',
                fontWeight: 'bold',
                cursor: loading ? 'not-allowed' : 'pointer'
              }}
            >
              {loading ? 'Đang gửi thông báo...' : '🚀 Gửi thông báo'}
            </button>
          </div>
        </form>
      </div>

      {/* Lịch sử phát thông báo gần đây */}
      <div className="card" style={{ margin: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <h3 style={{ margin: 0, fontSize: '16px' }}>🕒 Lịch sử thông báo đã phát gần đây</h3>
          <button
            type="button"
            onClick={fetchHistory}
            style={{ background: '#F1F5F9', border: '1px solid #CBD5E1', borderRadius: '6px', padding: '5px 10px', fontSize: '12px', cursor: 'pointer' }}
          >
            🔄 Làm mới
          </button>
        </div>

        {loadingHistory ? (
          <p style={{ color: '#64748B', fontSize: '13px' }}>Đang tải lịch sử...</p>
        ) : history.length === 0 ? (
          <p style={{ color: '#94A3B8', fontStyle: 'italic', fontSize: '13px' }}>Chưa có đợt phát thông báo nào được ghi nhận.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569' }}>
                  <th style={{ padding: '8px 10px', textAlign: 'left' }}>Thời gian</th>
                  <th style={{ padding: '8px 10px', textAlign: 'left' }}>Quản trị viên</th>
                  <th style={{ padding: '8px 10px', textAlign: 'left' }}>Chi tiết phát sóng</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item) => (
                  <tr key={item.ma_nhat_ky} style={{ borderBottom: '1px solid #F1F5F9' }}>
                    <td style={{ padding: '10px', whiteSpace: 'nowrap', color: '#64748B' }}>
                      {formatDate(item.ngay_tao)}
                    </td>
                    <td style={{ padding: '10px', whiteSpace: 'nowrap' }}>
                      <strong>{item.ho_ten_admin || 'Admin'}</strong>
                      <div style={{ fontSize: '11px', color: '#64748B' }}>{item.email_admin}</div>
                    </td>
                    <td style={{ padding: '10px', color: '#1E293B' }}>{item.chi_tiet}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Popup xác nhận gửi thông báo (UC9.3 bước 4) */}
      {showConfirmModal && (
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
          <div
            style={{
              background: 'white',
              borderRadius: '14px',
              width: '92%',
              maxWidth: '500px',
              padding: '24px',
              boxShadow: '0 20px 40px rgba(0,0,0,0.2)'
            }}
          >
            <h3 style={{ margin: '0 0 10px 0', fontSize: '18px' }}>Xác nhận gửi thông báo?</h3>
            <p style={{ margin: '0 0 14px 0', color: '#475569', fontSize: '13px', lineHeight: 1.5 }}>
              Thông báo này sẽ được phát ngay lập tức vào hộp thư thông báo trên ứng dụng di động của sinh viên và không thể thu hồi.
            </p>
            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '12px', fontSize: '13px', marginBottom: '18px' }}>
              <div><strong>Tiêu đề:</strong> {form.tieu_de}</div>
              <div style={{ marginTop: '6px' }}><strong>Đối tượng nhận:</strong> {targetLabel}</div>
              <div style={{ marginTop: '6px', color: '#334155' }}><strong>Nội dung:</strong> {form.noi_dung}</div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #CBD5E1', background: 'white', cursor: 'pointer' }}
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmSend}
                disabled={loading}
                style={{ padding: '8px 18px', borderRadius: '8px', border: 'none', background: '#0D6EFD', color: 'white', fontWeight: 'bold', cursor: 'pointer' }}
              >
                Xác nhận gửi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
