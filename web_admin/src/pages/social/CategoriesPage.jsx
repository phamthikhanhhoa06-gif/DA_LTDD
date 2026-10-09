import { useEffect, useMemo, useRef, useState } from 'react';
import api from '../../api';
import './social.css';

/*
 * Trang "Quản lý danh mục: Môn học & Loại tài liệu" — Luồng C (chỉ Admin)
 * API: /social/admin/subjects   (GET, POST, PUT /:id, DELETE /:id)
 *      /social/admin/doc-types  (GET, POST, PUT /:id, DELETE /:id)
 *      /social/categories       (lấy danh sách trường cho dropdown)
 */

const EMPTY_SUBJECT = { ma_truong: '', ma_code_mon: '', ten_mon: '' };
const EMPTY_TYPE = { ten_loai: '', mo_ta: '', dang_su_dung: true };

function SubjectsTab({ schools, onMessage }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY_SUBJECT);
  const [editingId, setEditingId] = useState(null);
  const [schoolFilter, setSchoolFilter] = useState('');
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      setLoading(true);
      const res = await api.get('/social/admin/subjects');
      setItems(res.data.items || []);
    } catch (err) {
      onMessage('error', err.response?.data?.message || 'Không tải được danh sách môn học.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    api
      .get('/social/admin/subjects')
      .then((res) => active && setItems(res.data.items || []))
      .catch((err) => active && onMessage('error', err.response?.data?.message || 'Không tải được danh sách môn học.'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const k = keyword.trim().toLowerCase();
    return items.filter(
      (m) =>
        (!schoolFilter || String(m.ma_truong) === schoolFilter) &&
        (!k || `${m.ten_mon} ${m.ma_code_mon || ''}`.toLowerCase().includes(k))
    );
  }, [items, schoolFilter, keyword]);

  const submit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const body = { ...form, ma_truong: Number(form.ma_truong) };
      if (editingId) {
        await api.put(`/social/admin/subjects/${editingId}`, body);
        onMessage('success', 'Đã cập nhật môn học.');
      } else {
        await api.post('/social/admin/subjects', body);
        onMessage('success', 'Đã thêm môn học.');
      }
      setForm(EMPTY_SUBJECT);
      setEditingId(null);
      await load();
    } catch (err) {
      onMessage('error', err.response?.data?.message || 'Lưu môn học thất bại.');
    } finally {
      setSaving(false);
    }
  };

  const edit = (m) => {
    setEditingId(m.ma_mon_hoc);
    setForm({ ma_truong: String(m.ma_truong), ma_code_mon: m.ma_code_mon || '', ten_mon: m.ten_mon });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const remove = async (m) => {
    if (!window.confirm(`Xóa môn "${m.ten_mon}"?`)) return;
    try {
      await api.delete(`/social/admin/subjects/${m.ma_mon_hoc}`);
      onMessage('success', 'Đã xóa môn học.');
      await load();
    } catch (err) {
      onMessage('error', err.response?.data?.message || 'Xóa môn học thất bại.');
    }
  };

  return (
    <>
      <form className="card sc-form" onSubmit={submit}>
        <label>
          Trường *
          <select
            required
            value={form.ma_truong}
            onChange={(e) => setForm({ ...form, ma_truong: e.target.value })}
          >
            <option value="">-- Chọn trường --</option>
            {schools.map((s) => (
              <option key={s.ma_muc} value={s.ma_muc}>
                {s.ten_muc}
              </option>
            ))}
          </select>
        </label>
        <label>
          Mã môn
          <input
            placeholder="VD: LTDD"
            maxLength={50}
            value={form.ma_code_mon}
            onChange={(e) => setForm({ ...form, ma_code_mon: e.target.value })}
          />
        </label>
        <label>
          Tên môn học *
          <input
            required
            maxLength={255}
            placeholder="VD: Lập trình ứng dụng di động"
            value={form.ten_mon}
            onChange={(e) => setForm({ ...form, ten_mon: e.target.value })}
          />
        </label>
        <div className="sc-actions">
          <button type="submit" disabled={saving}>
            {saving ? 'Đang lưu...' : editingId ? 'Cập nhật' : '+ Thêm môn học'}
          </button>
          {editingId && (
            <button
              type="button"
              className="button-secondary"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_SUBJECT);
              }}
            >
              Hủy sửa
            </button>
          )}
        </div>
      </form>

      <div className="sc-filters">
        <select value={schoolFilter} onChange={(e) => setSchoolFilter(e.target.value)}>
          <option value="">Tất cả trường</option>
          {schools.map((s) => (
            <option key={s.ma_muc} value={s.ma_muc}>
              {s.ten_muc}
            </option>
          ))}
        </select>
        <input placeholder="Tìm tên / mã môn..." value={keyword} onChange={(e) => setKeyword(e.target.value)} />
        <span className="sc-sub">{filtered.length} môn học</span>
      </div>

      <div className="card table-card">
        <div className="table-wrapper">
          {loading ? (
            <p>Đang tải...</p>
          ) : (
            <table className="sc-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Mã môn</th>
                  <th>Tên môn học</th>
                  <th>Trường</th>
                  <th>Số tài liệu</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6}>Chưa có môn học.</td>
                  </tr>
                )}
                {filtered.map((m) => (
                  <tr key={m.ma_mon_hoc}>
                    <td>#{m.ma_mon_hoc}</td>
                    <td>{m.ma_code_mon || '-'}</td>
                    <td>
                      <strong>{m.ten_mon}</strong>
                    </td>
                    <td>{m.ten_truong}</td>
                    <td>{m.so_tai_lieu}</td>
                    <td>
                      <div className="sc-actions">
                        <button type="button" onClick={() => edit(m)}>
                          Sửa
                        </button>
                        <button
                          type="button"
                          className="button-danger"
                          disabled={m.so_tai_lieu > 0}
                          title={m.so_tai_lieu > 0 ? 'Đang có tài liệu thuộc môn này' : ''}
                          onClick={() => remove(m)}
                        >
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}

function DocTypesTab({ onMessage }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY_TYPE);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      setLoading(true);
      const res = await api.get('/social/admin/doc-types');
      setItems(res.data.items || []);
    } catch (err) {
      onMessage('error', err.response?.data?.message || 'Không tải được loại tài liệu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    api
      .get('/social/admin/doc-types')
      .then((res) => active && setItems(res.data.items || []))
      .catch((err) => active && onMessage('error', err.response?.data?.message || 'Không tải được loại tài liệu.'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      if (editingId) {
        await api.put(`/social/admin/doc-types/${editingId}`, form);
        onMessage('success', 'Đã cập nhật loại tài liệu.');
      } else {
        await api.post('/social/admin/doc-types', form);
        onMessage('success', 'Đã thêm loại tài liệu.');
      }
      setForm(EMPTY_TYPE);
      setEditingId(null);
      await load();
    } catch (err) {
      onMessage('error', err.response?.data?.message || 'Lưu loại tài liệu thất bại.');
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (t) => {
    try {
      await api.put(`/social/admin/doc-types/${t.ma_loai}`, {
        ten_loai: t.ten_loai,
        mo_ta: t.mo_ta,
        dang_su_dung: !t.dang_su_dung,
      });
      onMessage('success', t.dang_su_dung ? 'Đã ngừng sử dụng.' : 'Đã bật lại.');
      await load();
    } catch (err) {
      onMessage('error', err.response?.data?.message || 'Cập nhật thất bại.');
    }
  };

  const remove = async (t) => {
    if (!window.confirm(`Xóa loại "${t.ten_loai}"?`)) return;
    try {
      const res = await api.delete(`/social/admin/doc-types/${t.ma_loai}`);
      onMessage('success', res.data.message);
      await load();
    } catch (err) {
      onMessage('error', err.response?.data?.message || 'Xóa thất bại.');
    }
  };

  return (
    <>
      <form className="card sc-form" onSubmit={submit}>
        <label>
          Tên loại *
          <input
            required
            maxLength={100}
            placeholder="VD: Đề thi & Lời giải"
            value={form.ten_loai}
            onChange={(e) => setForm({ ...form, ten_loai: e.target.value })}
          />
        </label>
        <label>
          Mô tả
          <input
            maxLength={500}
            value={form.mo_ta || ''}
            onChange={(e) => setForm({ ...form, mo_ta: e.target.value })}
          />
        </label>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            type="checkbox"
            checked={form.dang_su_dung}
            onChange={(e) => setForm({ ...form, dang_su_dung: e.target.checked })}
          />
          Đang sử dụng
        </label>
        <div className="sc-actions">
          <button type="submit" disabled={saving}>
            {saving ? 'Đang lưu...' : editingId ? 'Cập nhật' : '+ Thêm loại'}
          </button>
          {editingId && (
            <button
              type="button"
              className="button-secondary"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_TYPE);
              }}
            >
              Hủy sửa
            </button>
          )}
        </div>
      </form>

      <div className="card table-card">
        <div className="table-wrapper">
          {loading ? (
            <p>Đang tải...</p>
          ) : (
            <table className="sc-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Tên loại</th>
                  <th>Mô tả</th>
                  <th>Số tài liệu</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 && (
                  <tr>
                    <td colSpan={6}>Chưa có loại tài liệu.</td>
                  </tr>
                )}
                {items.map((t) => (
                  <tr key={t.ma_loai}>
                    <td>#{t.ma_loai}</td>
                    <td>
                      <strong>{t.ten_loai}</strong>
                    </td>
                    <td>{t.mo_ta || '-'}</td>
                    <td>{t.so_tai_lieu}</td>
                    <td>
                      <span className={`sc-pill ${t.dang_su_dung ? 'approved' : 'off'}`}>
                        {t.dang_su_dung ? 'Đang dùng' : 'Ngừng dùng'}
                      </span>
                    </td>
                    <td>
                      <div className="sc-actions">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(t.ma_loai);
                            setForm({ ten_loai: t.ten_loai, mo_ta: t.mo_ta || '', dang_su_dung: !!t.dang_su_dung });
                          }}
                        >
                          Sửa
                        </button>
                        <button type="button" className="button-warning" onClick={() => toggle(t)}>
                          {t.dang_su_dung ? 'Ngừng' : 'Bật lại'}
                        </button>
                        <button type="button" className="button-danger" onClick={() => remove(t)}>
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}

export default function CategoriesPage() {
  const [tab, setTab] = useState('subjects');
  const [schools, setSchools] = useState([]);
  const [message, setMessage] = useState(null); // { type, text }
  const timerRef = useRef(null);

  useEffect(() => {
    api
      .get('/social/categories')
      .then((res) => setSchools(res.data.truong || []))
      .catch(() => setSchools([]));
  }, []);

  const onMessage = (type, text) => {
    setMessage({ type, text });
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setMessage(null), 4000);
  };

  return (
    <div className="document-admin-page">
      <div className="page-header">
        <div>
          <h1>Quản lý danh mục</h1>
          <p>Môn học và Loại tài liệu dùng cho bộ lọc tìm kiếm trên ứng dụng và form đăng tải tài liệu.</p>
        </div>
      </div>

      {message && <div className={`alert alert-${message.type}`}>{message.text}</div>}

      <div className="sc-tabs">
        <button type="button" className={tab === 'subjects' ? 'active' : ''} onClick={() => setTab('subjects')}>
          Môn học
        </button>
        <button type="button" className={tab === 'types' ? 'active' : ''} onClick={() => setTab('types')}>
          Loại tài liệu
        </button>
      </div>

      {tab === 'subjects' ? (
        <SubjectsTab schools={schools} onMessage={onMessage} />
      ) : (
        <DocTypesTab onMessage={onMessage} />
      )}
    </div>
  );
}
