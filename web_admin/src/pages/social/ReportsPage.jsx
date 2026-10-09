import { useEffect, useMemo, useState } from 'react';
import api from '../../api';
import './social.css';

/*
 * Trang "Xử lý báo cáo vi phạm" — Luồng C (Moderator + Admin)
 * API: GET  /social/admin/reports
 *      POST /social/admin/reports/:id/resolve  { hanh_dong: keep|hide|delete, ghi_chu }
 */

function formatDate(value) {
  if (!value) return '-';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleString('vi-VN');
}

const ACTIONS = {
  keep: { label: 'Giữ nguyên', className: 'button-success', confirm: 'Giữ nguyên nội dung và đóng các báo cáo?' },
  hide: { label: 'Ẩn', className: 'button-warning', confirm: 'Ẩn nội dung này khỏi người dùng?' },
  delete: { label: 'Xóa', className: 'button-danger', confirm: 'Xóa (mềm) nội dung vi phạm này?' },
};

function docStatusPill(report) {
  if (report.loai_doi_tuong !== 'tai_lieu') return null;
  if (report.tai_lieu_da_xoa) return <span className="sc-pill deleted">Đã xóa</span>;
  if (report.trang_thai_tai_lieu === 'hidden') return <span className="sc-pill hidden">Đang ẩn</span>;
  if (report.trang_thai_tai_lieu === 'approved') return <span className="sc-pill approved">Công khai</span>;
  return <span className="sc-pill off">{report.trang_thai_tai_lieu}</span>;
}

export default function ReportsPage() {
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState({});
  const [threshold, setThreshold] = useState(3);
  const [status, setStatus] = useState('pending');
  const [type, setType] = useState('');
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [dialog, setDialog] = useState(null); // { report, action }
  const [note, setNote] = useState('');
  const [processing, setProcessing] = useState(false);

  const fetchReports = async () => {
    const params = {};
    if (status) params.trang_thai = status;
    if (type) params.loai = type;
    const res = await api.get('/social/admin/reports', { params });
    return res.data;
  };

  const applyData = (data) => {
    setItems(data.items || []);
    setStats(data.stats || {});
    setThreshold(data.nguong_an || 3);
  };

  const errorText = (err) => err.response?.data?.message || 'Không tải được danh sách báo cáo.';

  // Dùng cho nút "Làm mới" và sau khi xử lý
  const load = async () => {
    setLoading(true);
    setError('');
    try {
      applyData(await fetchReports());
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetchReports()
      .then((data) => active && applyData(data))
      .catch((err) => active && setError(errorText(err)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, type]);

  const changeStatus = (value) => {
    setLoading(true);
    setError('');
    setStatus(value);
  };

  const changeType = (value) => {
    setLoading(true);
    setError('');
    setType(value);
  };

  const filtered = useMemo(() => {
    const k = keyword.trim().toLowerCase();
    if (!k) return items;
    return items.filter((r) =>
      [r.tieu_de_tai_lieu, r.noi_dung_binh_luan, r.ly_do_chinh, r.ten_nguoi_bao_cao, r.ten_nguoi_vi_pham]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(k))
    );
  }, [items, keyword]);

  const openDialog = (report, action) => {
    setNote('');
    setDialog({ report, action });
  };

  const resolve = async () => {
    if (!dialog) return;
    try {
      setProcessing(true);
      setError('');
      const res = await api.post(`/social/admin/reports/${dialog.report.ma_bao_cao}/resolve`, {
        hanh_dong: dialog.action,
        ghi_chu: note.trim() || undefined,
      });
      setSuccess(`${res.data.message} (${res.data.so_bao_cao_da_dong} báo cáo đã đóng)`);
      setDialog(null);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Xử lý báo cáo thất bại.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="document-admin-page">
      <div className="page-header">
        <div>
          <h1>Xử lý báo cáo vi phạm</h1>
          <p>
            Tài liệu nhận ≥ {threshold} báo cáo từ {threshold} tài khoản khác nhau sẽ tự động bị ẩn.
            Moderator quyết định giữ nguyên, ẩn hoặc xóa nội dung.
          </p>
        </div>
        <button type="button" onClick={load} disabled={loading}>
          {loading ? 'Đang tải...' : 'Làm mới'}
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="document-summary">
        <div className="summary-card">
          <span className="summary-label">Chờ xử lý</span>
          <strong>{stats.cho_xu_ly ?? 0}</strong>
        </div>
        <div className="summary-card">
          <span className="summary-label">Đã xử lý</span>
          <strong>{stats.da_xu_ly ?? 0}</strong>
        </div>
        <div className="summary-card">
          <span className="summary-label">Tài liệu đang bị ẩn</span>
          <strong>{stats.tai_lieu_dang_an ?? 0}</strong>
        </div>
      </div>

      <div className="sc-tabs">
        {[
          ['pending', 'Chờ xử lý'],
          ['resolved', 'Đã xử lý'],
          ['', 'Tất cả'],
        ].map(([value, label]) => (
          <button key={label} type="button" className={status === value ? 'active' : ''} onClick={() => changeStatus(value)}>
            {label}
          </button>
        ))}
      </div>

      <div className="sc-filters">
        <select value={type} onChange={(e) => changeType(e.target.value)}>
          <option value="">Tất cả đối tượng</option>
          <option value="tai_lieu">Tài liệu</option>
          <option value="binh_luan">Bình luận</option>
        </select>
        <input
          placeholder="Tìm theo tiêu đề, lý do, người báo cáo..."
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          style={{ minWidth: 300 }}
        />
        <span className="sc-sub">Hiển thị {filtered.length} báo cáo</span>
      </div>

      <div className="card table-card">
        <div className="table-wrapper">
          {loading ? (
            <p>Đang tải...</p>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">🛡️</div>
              <h3>Không có báo cáo</h3>
              <p>Không có báo cáo vi phạm nào phù hợp bộ lọc.</p>
            </div>
          ) : (
            <table className="sc-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Đối tượng bị báo cáo</th>
                  <th>Lý do</th>
                  <th>Người báo cáo</th>
                  <th>Số báo cáo</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => {
                  const count = r.so_bao_cao_cung_doi_tuong || 0;
                  const pct = Math.min(100, Math.round((count / threshold) * 100));
                  return (
                    <tr key={r.ma_bao_cao}>
                      <td>#{r.ma_bao_cao}</td>
                      <td>
                        {r.loai_doi_tuong === 'tai_lieu' ? (
                          <>
                            <span className="sc-pill doc">Tài liệu #{r.ma_tai_lieu}</span>{' '}
                            {docStatusPill(r)}
                            <div style={{ marginTop: 6, fontWeight: 600 }}>{r.tieu_de_tai_lieu || '-'}</div>
                          </>
                        ) : (
                          <>
                            <span className="sc-pill comment">Bình luận #{r.ma_binh_luan}</span>{' '}
                            {r.binh_luan_da_xoa && <span className="sc-pill deleted">Đã xóa</span>}
                            <div className="sc-quote" style={{ marginTop: 6 }}>
                              {r.noi_dung_binh_luan || '(trống)'}
                            </div>
                            <span className="sc-sub">Trong: {r.tieu_de_tai_lieu || '-'}</span>
                          </>
                        )}
                        <span className="sc-sub">
                          Chủ nội dung: {r.ten_nguoi_vi_pham || '-'} ({r.email_nguoi_vi_pham || '-'})
                          {r.trang_thai_nguoi_vi_pham === 'locked' && ' — đã khóa'}
                        </span>
                      </td>
                      <td>
                        <strong>{r.ly_do_chinh}</strong>
                        {r.mo_ta_chi_tiet && <span className="sc-sub">{r.mo_ta_chi_tiet}</span>}
                      </td>
                      <td>
                        {r.ten_nguoi_bao_cao || '-'}
                        <span className="sc-sub">{r.email_nguoi_bao_cao}</span>
                        <span className="sc-sub">{formatDate(r.ngay_tao)}</span>
                      </td>
                      <td>
                        {r.loai_doi_tuong === 'tai_lieu' ? (
                          <div className="sc-threshold">
                            {count}/{threshold}
                            <div className="bar">
                              <span style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        ) : (
                          <strong>{count}</strong>
                        )}
                      </td>
                      <td>
                        <span className={`sc-pill ${r.trang_thai}`}>
                          {r.trang_thai === 'pending' ? 'Chờ xử lý' : 'Đã xử lý'}
                        </span>
                        {r.trang_thai === 'resolved' && (
                          <span className="sc-sub">
                            {r.ket_qua_xu_ly} — {r.ten_nguoi_xu_ly || '-'}
                            <br />
                            {formatDate(r.ngay_xu_ly)}
                          </span>
                        )}
                      </td>
                      <td>
                        {r.trang_thai === 'pending' ? (
                          <div className="sc-actions">
                            {Object.entries(ACTIONS)
                              .filter(([key]) => !(key === 'hide' && r.loai_doi_tuong === 'binh_luan'))
                              .map(([key, a]) => (
                                <button
                                  key={key}
                                  type="button"
                                  className={a.className}
                                  onClick={() => openDialog(r, key)}
                                >
                                  {a.label}
                                </button>
                              ))}
                          </div>
                        ) : (
                          <span className="sc-sub">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <p className="sc-note">
        Khóa tài khoản người vi phạm thuộc quyền Admin — thực hiện tại trang <strong>Người dùng</strong> dựa trên
        email “Chủ nội dung” ở bảng trên.
      </p>

      {dialog && (
        <div className="sc-dialog-backdrop" onClick={() => !processing && setDialog(null)}>
          <div className="sc-dialog" onClick={(e) => e.stopPropagation()}>
            <h3>{ACTIONS[dialog.action].label} — Báo cáo #{dialog.report.ma_bao_cao}</h3>
            <p>{ACTIONS[dialog.action].confirm}</p>
            <p className="sc-sub">
              Tất cả báo cáo đang chờ trên cùng {dialog.report.loai_doi_tuong === 'tai_lieu' ? 'tài liệu' : 'bình luận'} sẽ
              được đóng cùng lúc.
            </p>
            <textarea
              placeholder="Ghi chú xử lý (không bắt buộc, tối đa 200 ký tự)"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <div className="sc-actions">
              <button type="button" className="button-secondary" disabled={processing} onClick={() => setDialog(null)}>
                Hủy
              </button>
              <button
                type="button"
                className={ACTIONS[dialog.action].className}
                disabled={processing}
                onClick={resolve}
              >
                {processing ? 'Đang xử lý...' : `Xác nhận ${ACTIONS[dialog.action].label.toLowerCase()}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
