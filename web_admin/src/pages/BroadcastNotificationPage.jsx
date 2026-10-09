import { useEffect, useState } from 'react';
import api from '../api';

export default function BroadcastNotificationPage() {
  const [schools, setSchools] = useState([]);
  const [form, setForm] = useState({
    tieu_de: '',
    noi_dung: '',
    loai_thong_bao: 'admin_announcement',
    loai_tham_chieu: 'none',
    ma_tham_chieu: '',
    ma_truong: ''
  });
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    // Tải danh sách trường để admin có thể chọn phát theo trường hoặc toàn bộ
    api.get('/auth/schools')
      .then(res => setSchools(res.data?.items || []))
      .catch(err => console.warn('Không thể tải trường:', err));
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!form.tieu_de.trim() || !form.noi_dung.trim()) {
      setErrorMsg('Vui lòng nhập đầy đủ tiêu đề và nội dung thông báo');
      return;
    }

    try {
      setLoading(true);
      setErrorMsg('');
      setSuccessMsg('');

      const payload = {
        tieu_de: form.tieu_de.trim(),
        noi_dung: form.noi_dung.trim(),
        loai_thong_bao: form.loai_thong_bao,
        loai_tham_chieu: form.loai_tham_chieu,
        ma_tham_chieu: form.ma_tham_chieu ? Number(form.ma_tham_chieu) : null,
        ma_truong: form.ma_truong ? Number(form.ma_truong) : null
      };

      const res = await api.post('/notifications/admin/broadcast', payload);
      setSuccessMsg(res.data?.message || 'Đã phát thông báo in-app thành công!');
      setForm({
        tieu_de: '',
        noi_dung: '',
        loai_thong_bao: 'admin_announcement',
        loai_tham_chieu: 'none',
        ma_tham_chieu: '',
        ma_truong: ''
      });
    } catch (err) {
      console.error(err);
      setErrorMsg(err.response?.data?.message || 'Có lỗi xảy ra khi phát thông báo');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto' }}>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>📢 Gửi thông báo hệ thống (In-app Broadcast)</h2>
        <p style={{ color: '#666' }}>
          Tạo và phát thông báo in-app trực tiếp đến người dùng ứng dụng di động.
          Thông báo sẽ hiển thị trên chuông thông báo và tab Thông báo của app Flutter.
        </p>

        {successMsg && (
          <div style={{ padding: '12px 16px', background: '#d1e7dd', color: '#0f5132', borderRadius: '8px', marginBottom: '16px' }}>
            ✅ {successMsg}
          </div>
        )}

        {errorMsg && (
          <div style={{ padding: '12px 16px', background: '#f8d7da', color: '#842029', borderRadius: '8px', marginBottom: '16px' }}>
            ❌ {errorMsg}
          </div>
        )}

        <form onSubmit={handleSend} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '6px' }}>
              Tiêu đề thông báo <span style={{ color: 'red' }}>*</span>
            </label>
            <input
              type="text"
              name="tieu_de"
              value={form.tieu_de}
              onChange={handleChange}
              placeholder="VD: Thông báo bảo trì hệ thống / Khởi động tuần lễ thi cử..."
              style={{ width: '100%', boxSizing: 'border-box' }}
              required
            />
          </div>

          <div>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '6px' }}>
              Nội dung thông báo <span style={{ color: 'red' }}>*</span>
            </label>
            <textarea
              name="noi_dung"
              value={form.noi_dung}
              onChange={handleChange}
              rows={4}
              placeholder="Nhập nội dung chi tiết muốn gửi tới sinh viên..."
              style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #ccc', boxSizing: 'border-box', fontFamily: 'inherit' }}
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
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #ccc' }}
              >
                <option value="admin_announcement">Thông báo chung từ Admin</option>
                <option value="system">Thông báo hệ thống</option>
                <option value="approved">Thông báo chúc mừng/sự kiện</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '6px' }}>
                Gửi tới đối tượng
              </label>
              <select
                name="ma_truong"
                value={form.ma_truong}
                onChange={handleChange}
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #ccc' }}
              >
                <option value="">Tất cả người dùng (Toàn hệ thống)</option>
                {schools.map(s => (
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
                Hỗ trợ Deep-link đến
              </label>
              <select
                name="loai_tham_chieu"
                value={form.loai_tham_chieu}
                onChange={handleChange}
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #ccc' }}
              >
                <option value="none">Không có liên kết sâu (None)</option>
                <option value="tai_lieu">Chi tiết tài liệu (Deep-link Document)</option>
              </select>
            </div>

            {form.loai_tham_chieu === 'tai_lieu' && (
              <div>
                <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '6px' }}>
                  Mã tài liệu (Document ID)
                </label>
                <input
                  type="number"
                  name="ma_tham_chieu"
                  value={form.ma_tham_chieu}
                  onChange={handleChange}
                  placeholder="VD: 1, 2, 3..."
                  style={{ width: '100%', boxSizing: 'border-box' }}
                />
              </div>
            )}
          </div>

          <div style={{ marginTop: '12px' }}>
            <button
              type="submit"
              disabled={loading}
              style={{
                background: '#0d6efd',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                padding: '12px 24px',
                fontSize: '15px',
                fontWeight: 'bold',
                cursor: loading ? 'not-allowed' : 'pointer'
              }}
            >
              {loading ? 'Đang phát thông báo...' : '🚀 Phát thông báo ngay'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}