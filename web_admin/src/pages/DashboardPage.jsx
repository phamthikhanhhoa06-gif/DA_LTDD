import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';

export default function DashboardPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
  const [broadcastForm, setBroadcastForm] = useState({
    tieu_de: '',
    noi_dung: '',
    loai_thong_bao: 'admin_announcement',
    loai_tham_chieu: 'tai_lieu',
    ma_tham_chieu: '1'
  });
  const [broadcastSuccess, setBroadcastSuccess] = useState('');

  const handleSendBroadcast = async (e) => {
    e.preventDefault();
    try {
      await api.post('/notifications/admin/broadcast', {
        tieu_de: broadcastForm.tieu_de,
        noi_dung: broadcastForm.noi_dung,
        loai_thong_bao: broadcastForm.loai_thong_bao,
        loai_tham_chieu: broadcastForm.loai_tham_chieu,
        ma_tham_chieu: broadcastForm.ma_tham_chieu ? Number(broadcastForm.ma_tham_chieu) : null
      });
      setBroadcastSuccess('Đã phát thông báo thành công đến toàn thể sinh viên!');
      setTimeout(() => {
        setBroadcastSuccess('');
        setShowBroadcastModal(false);
      }, 1500);
    } catch (err) {
      alert('Lỗi gửi thông báo: ' + (err.response?.data?.message || err.message));
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      {/* =======================================================================
          TOP BANNER: QUY TRÌNH 10: QUẢN TRỊ HỆ THỐNG (SYSTEM MANAGEMENT - WEB ADMIN)
          ======================================================================= */}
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
        <div style={{ maxWidth: '780px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            <span
              style={{
                background: 'rgba(255, 255, 255, 0.15)',
                color: '#BAE6FD',
                padding: '4px 10px',
                borderRadius: '6px',
                fontSize: '11px',
                fontWeight: 'bold',
                letterSpacing: '0.5px'
              }}
            >
            </span>
          </div>
          <h2 style={{ margin: '0 0 8px 0', fontSize: '24px', fontWeight: 'bold' }}>
          Quản trị hệ thống (System Management - Web Admin)
          </h2>
          
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '10px' }}>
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
            <span>📢</span> Soạn thông báo In-App toàn trường
          </button>
          <span style={{ fontSize: '11px', color: '#93C5FD', fontWeight: '500' }}>
            🛡️ Security Level: Root
          </span>
        </div>
      </div>

      {/* =======================================================================
          4 CARDS SỐ LIỆU THỐNG KÊ LỚN THEO ĐÚNG WIREFRAME
          ======================================================================= */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '16px' }}>
        {/* Card 1: Người dùng */}
        <div className="card" style={{ margin: 0, borderTop: '4px solid #0D6EFD', padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '12px', fontWeight: 'bold' }}>
            <span>NGƯỜI DÙNG SINH VIÊN</span>
            <span style={{ fontSize: '18px' }}>👥</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', margin: '8px 0' }}>
            <span style={{ fontSize: '32px', fontWeight: 'bold', color: '#0F172A' }}>14,820</span>
            <span style={{ fontSize: '12px', color: '#64748B' }}>sinh viên</span>
          </div>
          <div style={{ fontSize: '11px', color: '#16A34A', display: 'flex', gap: '8px' }}>
            <span>🏫 12 trường liên kết</span>
            <span style={{ fontWeight: 'bold' }}>+18.2% tuần</span>
          </div>
        </div>

        {/* Card 2: Tài liệu */}
        <div className="card" style={{ margin: 0, borderTop: '4px solid #0284C7', padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '12px', fontWeight: 'bold' }}>
            <span>KHO TÀI LIỆU ĐÃ DUYỆT</span>
            <span style={{ fontSize: '18px' }}>📚</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', margin: '8px 0' }}>
            <span style={{ fontSize: '32px', fontWeight: 'bold', color: '#0F172A' }}>4,250</span>
            <span style={{ fontSize: '12px', color: '#64748B' }}>tài liệu</span>
          </div>
          <div style={{ fontSize: '11px', color: '#0284C7' }}>
            <span>✅ 98.4% đạt chuẩn kiểm định</span>
          </div>
        </div>

        {/* Card 3: Lượt tải an toàn (Signed URL) */}
        <div className="card" style={{ margin: 0, borderTop: '4px solid #10B981', padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '12px', fontWeight: 'bold' }}>
            <span>LƯỢT TẢI AN TOÀN (SIGNED URL)</span>
            <span style={{ fontSize: '18px' }}>🔒</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', margin: '8px 0' }}>
            <span style={{ fontSize: '32px', fontWeight: 'bold', color: '#0F172A' }}>185,420</span>
            <span style={{ fontSize: '12px', color: '#64748B' }}>lượt</span>
          </div>
          <div style={{ fontSize: '11px', color: '#10B981', display: 'flex', gap: '10px' }}>
            <span>⏱️ TTL Token 300s</span>
            <span>🛡️ 100% secure</span>
          </div>
        </div>

        {/* Card 4: Báo cáo vi phạm */}
        <div className="card" style={{ margin: 0, borderTop: '4px solid #EF4444', padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#EF4444', fontSize: '12px', fontWeight: 'bold' }}>
            <span>BÁO CÁO VI PHẠM CHỜ DUYỆT</span>
            <span style={{ fontSize: '18px' }}>⚠️</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', margin: '8px 0' }}>
            <span style={{ fontSize: '32px', fontWeight: 'bold', color: '#EF4444' }}>03</span>
            <span style={{ fontSize: '12px', color: '#64748B' }}>tài liệu</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '11px', color: '#EF4444', fontWeight: 'bold' }}>Cần Admin can thiệp ngay</span>
            <span style={{ background: '#FEE2E2', color: '#DC2626', fontSize: '10px', padding: '1px 6px', borderRadius: '4px', fontWeight: 'bold' }}>
              PRIORITY
            </span>
          </div>
        </div>
      </div>

      {/* =======================================================================
          HÀNG 2: PHÂN HỆ 1 (DANH MỤC TRƯỜNG & MIỀN EDU) + ĐỘ PHỦ LIÊN MINH
          ======================================================================= */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.1fr', gap: '18px' }}>
        {/* Phân hệ 1 */}
        <div className="card" style={{ margin: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>🏫</span> Phân hệ 1: Danh mục Trường & Cấu hình Miền EDU
              </h3>
              <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#64748B' }}>
                Các đuôi email bắt buộc định danh sinh viên từng trường học đối tác.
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
              + Thêm trường & Đuôi miền EDU mới
            </button>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
            <thead>
              <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#64748B' }}>
                <th style={{ padding: '8px 10px', textAlign: 'left' }}>TRƯỜNG ĐẠI HỌC</th>
                <th style={{ padding: '8px 10px', textAlign: 'left' }}>CẤU TRÚC ĐUÔI MIỀN EDU</th>
                <th style={{ padding: '8px 10px', textAlign: 'center' }}>MÃ SV / CÚ PHÁP</th>
                <th style={{ padding: '8px 10px', textAlign: 'center' }}>TRẠNG THÁI</th>
                <th style={{ padding: '8px 10px', textAlign: 'center' }}>TÙY CHỌN</th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                <td style={{ padding: '10px' }}>
                  <strong>Trường ĐH Bách Khoa - ĐHQG HCM</strong>
                  <div style={{ color: '#94A3B8', fontSize: '11px' }}>Thành viên ĐHQG-HCM • Cơ sở Q.10</div>
                </td>
                <td style={{ padding: '10px' }}>
                  <span style={{ background: '#EFF6FF', color: '#1D4ED8', padding: '3px 8px', borderRadius: '4px', fontFamily: 'monospace' }}>
                    @hcmut.edu.vn
                  </span>
                </td>
                <td style={{ padding: '10px', textAlign: 'center', color: '#64748B' }}>
                  HCMUT - [ID]<br />21,140 SV kích hoạt
                </td>
                <td style={{ padding: '10px', textAlign: 'center' }}>
                  <span style={{ color: '#0284C7', background: '#E0F2FE', padding: '3px 8px', borderRadius: '12px', fontWeight: 'bold', fontSize: '11px' }}>
                    ● Hoạt động
                  </span>
                </td>
                <td style={{ padding: '10px', textAlign: 'center' }}>
                  <span style={{ cursor: 'pointer', color: '#0D6EFD', fontWeight: 'bold' }}>✏️ On</span>
                </td>
              </tr>

              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                <td style={{ padding: '10px' }}>
                  <strong>Trường ĐH Khoa học Tự nhiên</strong>
                  <div style={{ color: '#94A3B8', fontSize: '11px' }}>Thành viên ĐHQG-HCM • Nguyễn Văn Cừ & Thủ Đức</div>
                </td>
                <td style={{ padding: '10px' }}>
                  <span style={{ background: '#EFF6FF', color: '#1D4ED8', padding: '3px 8px', borderRadius: '4px', fontFamily: 'monospace' }}>
                    @hcmus.edu.vn
                  </span>
                </td>
                <td style={{ padding: '10px', textAlign: 'center', color: '#64748B' }}>
                  HCMUS - [ID]<br />4,890 SV kích hoạt
                </td>
                <td style={{ padding: '10px', textAlign: 'center' }}>
                  <span style={{ color: '#0284C7', background: '#E0F2FE', padding: '3px 8px', borderRadius: '12px', fontWeight: 'bold', fontSize: '11px' }}>
                    ● Hoạt động
                  </span>
                </td>
                <td style={{ padding: '10px', textAlign: 'center' }}>
                  <span style={{ cursor: 'pointer', color: '#0D6EFD', fontWeight: 'bold' }}>✏️ On</span>
                </td>
              </tr>

              <tr>
                <td style={{ padding: '10px' }}>
                  <strong>Trường ĐH Quốc Tế</strong>
                  <div style={{ color: '#94A3B8', fontSize: '11px' }}>Thành viên ĐHQG • Khu Đô thị ĐHQG</div>
                </td>
                <td style={{ padding: '10px' }}>
                  <span style={{ background: '#EFF6FF', color: '#1D4ED8', padding: '3px 8px', borderRadius: '4px', fontFamily: 'monospace' }}>
                    @student.hcmiu.edu.vn
                  </span>
                </td>
                <td style={{ padding: '10px', textAlign: 'center', color: '#64748B' }}>
                  HCMIU - [ID]<br />3,190 SV kích hoạt
                </td>
                <td style={{ padding: '10px', textAlign: 'center' }}>
                  <span style={{ color: '#0284C7', background: '#E0F2FE', padding: '3px 8px', borderRadius: '12px', fontWeight: 'bold', fontSize: '11px' }}>
                    ● Hoạt động
                  </span>
                </td>
                <td style={{ padding: '10px', textAlign: 'center' }}>
                  <span style={{ cursor: 'pointer', color: '#0D6EFD', fontWeight: 'bold' }}>✏️ On</span>
                </td>
              </tr>
            </tbody>
          </table>

          <div style={{ marginTop: '12px', padding: '8px 12px', background: '#EFF6FF', borderRadius: '6px', fontSize: '11px', color: '#1E40AF', display: 'flex', justifyContent: 'space-between' }}>
            <span>ℹ️ Chính sách kiểm tra: Domain được tự động xác minh & DNS MX Record hàng tuần</span>
            <span style={{ fontWeight: 'bold' }}>Cập nhật: 08:30:21</span>
          </div>
        </div>

        {/* Độ phủ Liên minh EDU (Donut chart) */}
        <div className="card" style={{ margin: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h3 style={{ margin: 0, fontSize: '16px' }}>Độ phủ Liên minh EDU</h3>
            <span style={{ background: '#0A3A75', color: 'white', padding: '2px 8px', borderRadius: '4px', fontSize: '10px', fontWeight: 'bold' }}>
              Q2/2026
            </span>
          </div>
          <p style={{ margin: '0 0 16px 0', fontSize: '12px', color: '#64748B' }}>
            Tỉ lệ kích hoạt sinh viên theo cụm đại học thành viên
          </p>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '150px' }}>
            <div
              style={{
                width: '130px',
                height: '130px',
                borderRadius: '50%',
                background: 'conic-gradient(#0A3A75 0% 45.4%, #0284C7 45.4% 73.4%, #38BDF8 73.4% 100%)',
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
                <span style={{ fontSize: '20px', fontWeight: 'bold', color: '#0A3A75' }}>12</span>
                <span style={{ fontSize: '9px', color: '#64748B', textAlign: 'center' }}>trường đối tác</span>
              </div>
            </div>
          </div>

          <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '11px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span><span style={{ color: '#0A3A75' }}>●</span> ĐH Bách Khoa</span>
              <strong style={{ color: '#0A3A75' }}>45.4%</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span><span style={{ color: '#0284C7' }}>●</span> ĐH Khoa học Tự nhiên</span>
              <strong style={{ color: '#0284C7' }}>28.0%</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span><span style={{ color: '#38BDF8' }}>●</span> ĐH Quốc Tế & Khác</span>
              <strong style={{ color: '#38BDF8' }}>26.6%</strong>
            </div>
          </div>
        </div>
      </div>

      {/* =======================================================================
          HÀNG 3: PHÂN HỆ 2: QUẢN TRỊ NGƯỜI DÙNG, PHÂN QUYỀN & KHÓA TÀI KHOẢN
          ======================================================================= */}
      <div className="card" style={{ margin: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>👥</span> Phân hệ 2: Quản trị Người dùng, Phân quyền & Khóa tài khoản
            </h3>
            <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#64748B' }}>
              Kiểm soát định danh, nâng cấp quyền kiểm duyệt viên (Moderator) và bảo vệ an toàn nội dung sinh viên.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <input
              type="text"
              placeholder="🔍 Lọc theo tên, MSSV, Email..."
              style={{ fontSize: '12px', padding: '6px 10px', minWidth: '220px' }}
            />
            <select style={{ fontSize: '12px', padding: '6px 8px', borderRadius: '6px', border: '1px solid #ccc' }}>
              <option>Tất cả vai trò</option>
              <option>Sinh viên</option>
              <option>Moderator</option>
            </select>
            <select style={{ fontSize: '12px', padding: '6px 8px', borderRadius: '6px', border: '1px solid #ccc' }}>
              <option>Tất cả trạng thái</option>
              <option>Active</option>
              <option>Locked</option>
            </select>
          </div>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
          <thead>
            <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#64748B' }}>
              <th style={{ padding: '8px 10px', textAlign: 'left' }}>HỌ VÀ TÊN SINH VIÊN</th>
              <th style={{ padding: '8px 10px', textAlign: 'left' }}>EMAIL ĐỊNH DANH EDU</th>
              <th style={{ padding: '8px 10px', textAlign: 'center' }}>VAI TRÒ HIỆN TẠI</th>
              <th style={{ padding: '8px 10px', textAlign: 'center' }}>TRẠNG THÁI</th>
              <th style={{ padding: '8px 10px', textAlign: 'center' }}>TÀI LIỆU ĐÃ TẢI</th>
              <th style={{ padding: '8px 10px', textAlign: 'center' }}>THAO TÁC QUẢN TRỊ HÀNH VI</th>
            </tr>
          </thead>
          <tbody>
            <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
              <td style={{ padding: '10px' }}>
                <strong>Nguyễn Văn An</strong>
                <div style={{ color: '#0284C7', fontSize: '11px' }}>BK041 • 2013042 • Khoa KHMT</div>
              </td>
              <td style={{ padding: '10px', color: '#475569', fontFamily: 'monospace' }}>
                an.nguyenbk2001@my.hcmut.edu.vn
              </td>
              <td style={{ padding: '10px', textAlign: 'center' }}>
                <span style={{ background: '#E0F2FE', color: '#0369A1', padding: '3px 8px', borderRadius: '6px', fontWeight: 'bold' }}>
                  🛡️ Moderator
                </span>
              </td>
              <td style={{ padding: '10px', textAlign: 'center' }}>
                <span style={{ color: '#0284C7', background: '#F0F9FF', padding: '3px 8px', borderRadius: '12px', fontWeight: 'bold' }}>
                  ● Active
                </span>
              </td>
              <td style={{ padding: '10px', textAlign: 'center', fontWeight: 'bold' }}>
                48 tài liệu
              </td>
              <td style={{ padding: '10px', textAlign: 'center' }}>
                <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                  <button style={{ background: '#E2E8F0', border: 'none', borderRadius: '4px', padding: '4px 8px', fontSize: '11px' }}>
                    Đang là Mod
                  </button>
                  <button style={{ background: '#FEE2E2', color: '#DC2626', border: 'none', borderRadius: '4px', padding: '4px 8px', fontSize: '11px', fontWeight: 'bold' }}>
                    Khóa (Lock)
                  </button>
                </div>
              </td>
            </tr>

            <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
              <td style={{ padding: '10px' }}>
                <strong>Trần Thị Mai Linh</strong>
                <div style={{ color: '#0284C7', fontSize: '11px' }}>KHTN • 2112045 • Khoa CNTT</div>
              </td>
              <td style={{ padding: '10px', color: '#475569', fontFamily: 'monospace' }}>
                linh.tran@fit.hcmus.edu.vn
              </td>
              <td style={{ padding: '10px', textAlign: 'center' }}>
                <span style={{ background: '#F1F5F9', color: '#475569', padding: '3px 8px', borderRadius: '6px', fontWeight: 'bold' }}>
                  🎓 Sinh viên
                </span>
              </td>
              <td style={{ padding: '10px', textAlign: 'center' }}>
                <span style={{ color: '#0284C7', background: '#F0F9FF', padding: '3px 8px', borderRadius: '12px', fontWeight: 'bold' }}>
                  ● Active
                </span>
              </td>
              <td style={{ padding: '10px', textAlign: 'center', fontWeight: 'bold' }}>
                15 tài liệu
              </td>
              <td style={{ padding: '10px', textAlign: 'center' }}>
                <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                  <button style={{ background: '#E0F2FE', color: '#0369A1', border: 'none', borderRadius: '4px', padding: '4px 8px', fontSize: '11px', fontWeight: 'bold' }}>
                    Nâng cấp lên Moderator
                  </button>
                  <button style={{ background: '#FEE2E2', color: '#DC2626', border: 'none', borderRadius: '4px', padding: '4px 8px', fontSize: '11px', fontWeight: 'bold' }}>
                    Khóa (Lock)
                  </button>
                </div>
              </td>
            </tr>

            <tr style={{ borderBottom: '1px solid #F1F5F9', background: '#FEF2F2' }}>
              <td style={{ padding: '10px' }}>
                <strong style={{ color: '#DC2626' }}>Lê Quốc Dũng</strong>
                <div style={{ color: '#DC2626', fontSize: '11px' }}>Vi phạm ĐIỀU 4B • Tài khoản bị treo</div>
              </td>
              <td style={{ padding: '10px', color: '#DC2626', fontFamily: 'monospace' }}>
                dung.le@student.hcmiu.edu.vn
              </td>
              <td style={{ padding: '10px', textAlign: 'center' }}>
                <span style={{ background: '#F1F5F9', color: '#64748B', padding: '3px 8px', borderRadius: '6px' }}>
                  Sinh viên
                </span>
              </td>
              <td style={{ padding: '10px', textAlign: 'center' }}>
                <span style={{ color: 'white', background: '#DC2626', padding: '3px 8px', borderRadius: '12px', fontWeight: 'bold' }}>
                  🔒 Locked
                </span>
              </td>
              <td style={{ padding: '10px', textAlign: 'center', color: '#DC2626', fontWeight: 'bold' }}>
                3 (đã gỡ bài)
              </td>
              <td style={{ padding: '10px', textAlign: 'center' }}>
                <button style={{ background: '#0A3A75', color: 'white', border: 'none', borderRadius: '4px', padding: '4px 12px', fontSize: '11px', fontWeight: 'bold' }}>
                  Mở khóa tài khoản
                </button>
              </td>
            </tr>

            <tr>
              <td style={{ padding: '10px' }}>
                <strong>Phạm Hoàng Hải</strong>
                <div style={{ color: '#0284C7', fontSize: '11px' }}>KHTN • 2212019 • Khoa Điện - Điện tử</div>
              </td>
              <td style={{ padding: '10px', color: '#475569', fontFamily: 'monospace' }}>
                hai.pham@sv.hcmut.edu.vn
              </td>
              <td style={{ padding: '10px', textAlign: 'center' }}>
                <span style={{ background: '#F1F5F9', color: '#475569', padding: '3px 8px', borderRadius: '6px', fontWeight: 'bold' }}>
                  🎓 Sinh viên
                </span>
              </td>
              <td style={{ padding: '10px', textAlign: 'center' }}>
                <span style={{ color: '#0284C7', background: '#F0F9FF', padding: '3px 8px', borderRadius: '12px', fontWeight: 'bold' }}>
                  ● Active
                </span>
              </td>
              <td style={{ padding: '10px', textAlign: 'center', fontWeight: 'bold' }}>
                22 tài liệu
              </td>
              <td style={{ padding: '10px', textAlign: 'center' }}>
                <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                  <button style={{ background: '#E0F2FE', color: '#0369A1', border: 'none', borderRadius: '4px', padding: '4px 8px', fontSize: '11px', fontWeight: 'bold' }}>
                    Nâng cấp lên Moderator
                  </button>
                  <button style={{ background: '#FEE2E2', color: '#DC2626', border: 'none', borderRadius: '4px', padding: '4px 8px', fontSize: '11px', fontWeight: 'bold' }}>
                    Khóa (Lock)
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: '#64748B' }}>
          <span>Hiển thị 1 - 4 trong tổng số 14,820 người dùng</span>
          <div style={{ display: 'flex', gap: '4px' }}>
            <span style={{ padding: '3px 8px', background: '#0A3A75', color: 'white', borderRadius: '4px', fontWeight: 'bold' }}>1</span>
            <span style={{ padding: '3px 8px', border: '1px solid #ccc', borderRadius: '4px', cursor: 'pointer' }}>2</span>
            <span style={{ padding: '3px 8px', border: '1px solid #ccc', borderRadius: '4px', cursor: 'pointer' }}>3</span>
            <span>...</span>
            <span style={{ padding: '3px 8px', border: '1px solid #ccc', borderRadius: '4px', cursor: 'pointer' }}>371</span>
          </div>
        </div>
      </div>

      {/* =======================================================================
          HÀNG 4: TOP 5 MÔN HỌC QUAN TÂM NHẤT & NHẬT KÝ KIỂM TOÁN (NHAT_KY_KIEM_TOAN)
          ======================================================================= */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: '18px' }}>
        {/* Cột trái: Top 5 Môn học */}
        <div className="card" style={{ margin: 0 }}>
          <h3 style={{ margin: '0 0 4px 0', fontSize: '16px' }}>📈 Top 5 Môn học được quan tâm nhất</h3>
          <p style={{ margin: '0 0 14px 0', fontSize: '11px', color: '#64748B' }}>
            Dựa trên lượt tải an toàn (Signed URL) & tìm kiếm học phần
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {[
              { rank: 1, name: 'Giải tích 2 (Calculus II)', count: '54,320 lượt', color: '#0A3A75' },
              { rank: 2, name: 'Cấu trúc Dữ liệu & Giải thuật', count: '42,680 lượt', color: '#0284C7' },
              { rank: 3, name: 'Mạng máy tính (Computer Networks)', count: '33,120 lượt', color: '#0D6EFD' },
              { rank: 4, name: 'Lập trình C++ Nâng cao', count: '28,490 lượt', color: '#64748B' },
              { rank: 5, name: 'Xác suất Thống kê Ứng dụng', count: '24,560 lượt', color: '#94A3B8' }
            ].map((sub) => (
              <div
                key={sub.rank}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '9px 12px',
                  background: sub.rank === 1 ? '#EFF6FF' : '#F8FAFC',
                  borderRadius: '8px',
                  border: '1px solid #E2E8F0'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span
                    style={{
                      width: '22px',
                      height: '22px',
                      borderRadius: '50%',
                      background: sub.color,
                      color: 'white',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '11px',
                      fontWeight: 'bold'
                    }}
                  >
                    {sub.rank}
                  </span>
                  <span style={{ fontSize: '13px', fontWeight: '600', color: '#1E293B' }}>{sub.name}</span>
                </div>
                <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#0A3A75' }}>{sub.count}</span>
              </div>
            ))}
          </div>

          <div style={{ marginTop: '14px', padding: '8px 12px', background: '#F1F5F9', borderRadius: '6px', fontSize: '11px', color: '#64748B' }}>
            📊 Dữ liệu được làm mới theo thời gian thực từ Cloudflare R2 Access logs
          </div>
        </div>

        {/* Cột phải: Nhật ký Kiểm toán (NHAT_KY_KIEM_TOAN) */}
        <div className="card" style={{ margin: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>🛡️</span> Nhật ký Kiểm toán (NHAT_KY_KIEM_TOAN)
            </h3>
            <button
              onClick={() => navigate('/audit-logs')}
              style={{
                background: '#F1F5F9',
                color: '#0A3A75',
                border: '1px solid #CBD5E1',
                borderRadius: '6px',
                padding: '4px 10px',
                fontSize: '11px',
                fontWeight: 'bold',
                cursor: 'pointer'
              }}
            >
              📥 XUẤT TỆP AUDIT
            </button>
          </div>
          <p style={{ margin: '0 0 12px 0', fontSize: '11px', color: '#64748B' }}>
            Ghi nhận lại toàn bộ mọi thay đổi trọng yếu trên cơ sở dữ liệu hệ thống.
          </p>

          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
            <thead>
              <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#64748B' }}>
                <th style={{ padding: '6px 8px', textAlign: 'left' }}>TIMESTAMP</th>
                <th style={{ padding: '6px 8px', textAlign: 'left' }}>TÀI KHOẢN THAO TÁC</th>
                <th style={{ padding: '6px 8px', textAlign: 'center' }}>HÀNH ĐỘNG</th>
                <th style={{ padding: '6px 8px', textAlign: 'left' }}>THỰC THỂ DỮ LIỆU / CHI TIẾT</th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                <td style={{ padding: '8px', color: '#64748B', whiteSpace: 'nowrap' }}>2026-05-18 10:42:15</td>
                <td style={{ padding: '8px' }}>
                  <strong>ADM_01</strong> <span style={{ color: '#64748B' }}>(Super Admin)</span>
                </td>
                <td style={{ padding: '8px', textAlign: 'center' }}>
                  <span style={{ background: '#FEE2E2', color: '#DC2626', padding: '2px 6px', borderRadius: '4px', fontWeight: 'bold' }}>
                    Khóa người dùng
                  </span>
                </td>
                <td style={{ padding: '8px', color: '#334155' }}>
                  ID: USR_9812 (Vi phạm tiêu chuẩn điều 4b)
                </td>
              </tr>

              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                <td style={{ padding: '8px', color: '#64748B', whiteSpace: 'nowrap' }}>2026-05-18 09:15:03</td>
                <td style={{ padding: '8px' }}>
                  <strong>MOD_BK04</strong> <span style={{ color: '#64748B' }}>(Nguyễn Văn An)</span>
                </td>
                <td style={{ padding: '8px', textAlign: 'center' }}>
                  <span style={{ background: '#E0F2FE', color: '#0369A1', padding: '2px 6px', borderRadius: '4px', fontWeight: 'bold' }}>
                    Duyệt tài liệu
                  </span>
                </td>
                <td style={{ padding: '8px', color: '#334155' }}>
                  DOC_2421 (Đề cương môn Giải tích 2 - HK242)
                </td>
              </tr>

              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                <td style={{ padding: '8px', color: '#64748B', whiteSpace: 'nowrap' }}>2026-05-17 18:32:49</td>
                <td style={{ padding: '8px' }}>
                  <strong>ADM_03</strong> <span style={{ color: '#64748B' }}>(Super Admin)</span>
                </td>
                <td style={{ padding: '8px', textAlign: 'center' }}>
                  <span style={{ background: '#EFF6FF', color: '#1E40AF', padding: '2px 6px', borderRadius: '4px', fontWeight: 'bold' }}>
                    Cấu hình miền
                  </span>
                </td>
                <td style={{ padding: '8px', color: '#334155' }}>
                  DOMAIN_ADD: @student.hcmiu.edu.vn
                </td>
              </tr>

              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                <td style={{ padding: '8px', color: '#64748B', whiteSpace: 'nowrap' }}>2026-05-17 14:05:11</td>
                <td style={{ padding: '8px' }}>
                  <strong>MOD_TN02</strong> <span style={{ color: '#64748B' }}>(Lê Huy)</span>
                </td>
                <td style={{ padding: '8px', textAlign: 'center' }}>
                  <span style={{ background: '#E0F2FE', color: '#0369A1', padding: '2px 6px', borderRadius: '4px', fontWeight: 'bold' }}>
                    Duyệt tài liệu
                  </span>
                </td>
                <td style={{ padding: '8px', color: '#334155' }}>
                  DOC_2420 (Giáo trình Cấu trúc dữ liệu nâng cao)
                </td>
              </tr>

              <tr>
                <td style={{ padding: '8px', color: '#64748B', whiteSpace: 'nowrap' }}>2026-05-17 08:20:19</td>
                <td style={{ padding: '8px' }}>
                  <strong>ADM_ROOT</strong> <span style={{ color: '#64748B' }}>(Hệ thống)</span>
                </td>
                <td style={{ padding: '8px', textAlign: 'center' }}>
                  <span style={{ background: '#FEF3C7', color: '#D97706', padding: '2px 6px', borderRadius: '4px', fontWeight: 'bold' }}>
                    Signed URL
                  </span>
                </td>
                <td style={{ padding: '8px', color: '#334155' }}>
                  SECURITY: Token secret rotation 90 days
                </td>
              </tr>
            </tbody>
          </table>

          <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: '#64748B' }}>
            <span>🔒 Chuỗi băm SHA-256 đối soát: #9fae3e12...b135</span>
            <span
              onClick={() => navigate('/audit-logs')}
              style={{ color: '#0D6EFD', fontWeight: 'bold', cursor: 'pointer' }}
            >
              Xem toàn bộ 1,420 bản ghi →
            </span>
          </div>
        </div>
      </div>

      {/* =======================================================================
          MODAL SOẠN THÔNG BÁO IN-APP TOÀN TRƯỜNG THEO NÚT TRÊN BANNER
          ======================================================================= */}
      {showBroadcastModal && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.5)',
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
              width: '90%',
              maxWidth: '560px',
              padding: '24px',
              boxShadow: '0 20px 40px rgba(0,0,0,0.2)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '18px' }}>📢 Soạn thông báo In-App toàn trường</h3>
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
                  placeholder="VD: Cập nhật tài liệu ôn tập mới / Thông báo bảo trì..."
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
                  style={{ width: '100%', boxSizing: 'border-box', padding: '8px', borderRadius: '6px', border: '1px solid #ccc' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 'bold', marginBottom: '4px' }}>Deep-link đến</label>
                  <select
                    value={broadcastForm.loai_tham_chieu}
                    onChange={(e) => setBroadcastForm({ ...broadcastForm, loai_tham_chieu: e.target.value })}
                    style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #ccc' }}
                  >
                    <option value="tai_lieu">Chi tiết tài liệu (Mã ID)</option>
                    <option value="none">Không liên kết sâu (None)</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 'bold', marginBottom: '4px' }}>Mã tài liệu (Document ID)</label>
                  <input
                    type="number"
                    value={broadcastForm.ma_tham_chieu}
                    onChange={(e) => setBroadcastForm({ ...broadcastForm, ma_tham_chieu: e.target.value })}
                    style={{ width: '100%', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button
                  type="button"
                  onClick={() => setShowBroadcastModal(false)}
                  style={{ padding: '8px 16px', background: '#E2E8F0', border: 'none', borderRadius: '6px', cursor: 'pointer' }}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  style={{ padding: '8px 18px', background: '#0D6EFD', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}
                >
                  🚀 Phát thông báo ngay
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}