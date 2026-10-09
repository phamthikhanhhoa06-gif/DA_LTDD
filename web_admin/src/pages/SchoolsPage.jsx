import { useEffect, useState } from 'react';

import api from '../api';

const emptySchoolForm = {
  ma_truong: null,
  ten_truong: '',
  ma_code: '',
  mien_email_edu: '',
};

export default function SchoolsPage() {
  const [schools, setSchools] = useState([]);
  const [form, setForm] = useState(emptySchoolForm);
  const [selectedSchool, setSelectedSchool] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Chuẩn hóa tên miền EDU (Xóa @, http, https, khoảng trắng)
  function normalizeDomain(domain) {
    if (!domain) return '';
    return domain
      .trim()
      .toLowerCase()
      .replace(/^@/, '')
      .replace(/^https?:\/\//, '');
  }

  async function loadSchools() {
    setLoading(true);
    setError('');

    try {
      const response = await api.get('/admin/schools');
      // Hỗ trợ cả 2 dạng cấu trúc trả về từ Backend: { items: [] } hoặc { schools: [] }
      setSchools(response.data.items || response.data.schools || response.data || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Không tải được danh sách trường học',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSchools();
  }, []);

  async function saveSchool(event) {
    event.preventDefault();

    const data = {
      ten_truong: form.ten_truong.trim(),
      ma_code: form.ma_code.trim().toUpperCase(),
      mien_email_edu: normalizeDomain(form.mien_email_edu),
    };

    try {
      if (form.ma_truong) {
        await api.put(`/admin/schools/${form.ma_truong}`, data);
      } else {
        await api.post('/admin/schools', data);
      }

      setForm(emptySchoolForm);
      await loadSchools();
    } catch (err) {
      alert(
        err.response?.data?.message ||
          err.message ||
          'Không lưu được trường học',
      );
    }
  }

  function editSchool(school) {
    setForm({
      ma_truong: school.ma_truong,
      ten_truong: school.ten_truong || '',
      ma_code: school.ma_code || '',
      mien_email_edu: school.mien_email_edu || '',
    });

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  }

  function cancelEditSchool() {
    setForm(emptySchoolForm);
  }

  return (
    <section className="schools-page">
      <h1>Quản lý trường học và khoa</h1>

      {error && <p className="error">{error}</p>}

      {/* Form thêm/sửa trường học */}
      <form className="card form-grid" onSubmit={saveSchool}>
        <h3>
          {form.ma_truong ? 'Cập nhật trường học' : 'Thêm trường học mới'}
        </h3>

        <div className="form-group">
          <label htmlFor="school-name">Tên trường</label>
          <input
            id="school-name"
            value={form.ten_truong}
            onChange={(event) =>
              setForm({ ...form, ten_truong: event.target.value })
            }
            placeholder="Ví dụ: Đại học Công Thương TP.HCM"
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="school-code">Mã trường</label>
          <input
            id="school-code"
            value={form.ma_code}
            onChange={(event) =>
              setForm({ ...form, ma_code: event.target.value })
            }
            placeholder="Ví dụ: HUIT"
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="school-domain">Miền email EDU</label>
          <input
            id="school-domain"
            value={form.mien_email_edu}
            onChange={(event) =>
              setForm({ ...form, mien_email_edu: event.target.value })
            }
            placeholder="Ví dụ: huit.edu.vn"
            required
          />
        </div>

        <div className="actions">
          <button type="submit">
            {form.ma_truong ? 'Cập nhật trường' : 'Thêm trường'}
          </button>

          {form.ma_truong && (
            <button type="button" className="btn-secondary" onClick={cancelEditSchool}>
              Hủy
            </button>
          )}
        </div>
      </form>

      {/* Bảng danh sách trường học */}
      {loading ? (
        <p>Đang tải danh sách trường học...</p>
      ) : (
        <div className="card">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Tên trường</th>
                <th>Mã</th>
                <th>Miền EDU</th>
                <th>Số khoa</th>
                <th>Số người dùng</th>
                <th>Thao tác</th>
              </tr>
            </thead>

            <tbody>
              {schools.map((school) => (
                <tr key={school.ma_truong}>
                  <td>{school.ma_truong}</td>
                  <td><strong>{school.ten_truong}</strong></td>
                  <td><code>{school.ma_code}</code></td>
                  <td>{school.mien_email_edu}</td>
                  <td>{school.so_khoa ?? 0}</td>
                  <td>{school.so_nguoi_dung ?? 0}</td>
                  <td className="actions">
                    <button
                      type="button"
                      onClick={() => editSchool(school)}
                    >
                      Sửa
                    </button>

                    <button
                      type="button"
                      className="btn-info"
                      onClick={() => setSelectedSchool(school)}
                    >
                      Quản lý khoa
                    </button>
                  </td>
                </tr>
              ))}

              {schools.length === 0 && (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center' }}>
                    Chưa có dữ liệu trường học trong hệ thống
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Manager Quản lý Khoa thuộc Trường */}
      {selectedSchool && (
        <KhoasManager
          school={selectedSchool}
          onClose={() => setSelectedSchool(null)}
        />
      )}
    </section>
  );
}

function KhoasManager({ school, onClose }) {
  const [khoas, setKhoas] = useState([]);
  const [tenKhoa, setTenKhoa] = useState('');
  const [editingKhoa, setEditingKhoa] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Tải danh sách khoa (Hỗ trợ fallback cả endpoint /khoas và /departments)
  async function loadKhoas() {
    setLoading(true);
    setError('');

    try {
      let res;
      try {
        res = await api.get(`/admin/schools/${school.ma_truong}/khoas`);
      } catch {
        res = await api.get(`/admin/schools/${school.ma_truong}/departments`);
      }

      setKhoas(res.data.items || res.data.khoas || res.data.departments || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Không tải được danh sách khoa',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setTenKhoa('');
    setEditingKhoa(null);
    loadKhoas();
  }, [school.ma_truong]);

  async function saveKhoa(event) {
    event.preventDefault();

    if (!tenKhoa.trim()) return;

    try {
      if (editingKhoa) {
        try {
          await api.put(`/admin/schools/khoas/${editingKhoa.ma_khoa}`, {
            ten_khoa: tenKhoa.trim(),
          });
        } catch {
          await api.put(`/admin/schools/departments/${editingKhoa.ma_khoa}`, {
            ten_khoa: tenKhoa.trim(),
          });
        }
      } else {
        try {
          await api.post(`/admin/schools/${school.ma_truong}/khoas`, {
            ten_khoa: tenKhoa.trim(),
          });
        } catch {
          await api.post(`/admin/schools/${school.ma_truong}/departments`, {
            ten_khoa: tenKhoa.trim(),
          });
        }
      }

      setTenKhoa('');
      setEditingKhoa(null);
      await loadKhoas();
    } catch (err) {
      alert(
        err.response?.data?.message ||
          err.message ||
          'Không lưu được khoa',
      );
    }
  }

  function editKhoa(khoa) {
    setEditingKhoa(khoa);
    setTenKhoa(khoa.ten_khoa);
  }

  async function deleteKhoa(khoa) {
    const accepted = window.confirm(
      `Bạn có chắc muốn xóa khoa "${khoa.ten_khoa}" không?`,
    );

    if (!accepted) return;

    try {
      try {
        await api.delete(`/admin/schools/khoas/${khoa.ma_khoa}`);
      } catch {
        await api.delete(`/admin/schools/departments/${khoa.ma_khoa}`);
      }

      await loadKhoas();
    } catch (err) {
      alert(
        err.response?.data?.message ||
          err.message ||
          'Không xóa được khoa. Khoa có thể đang chứa người dùng hoặc dữ liệu môn học.',
      );
    }
  }

  return (
    <div className="card" style={{ marginTop: 24 }}>
      <div className="actions" style={{ display: 'flex', alignItems: 'center' }}>
        <h2 style={{ marginRight: 'auto', margin: 0 }}>
          Danh sách Khoa thuộc: <span style={{ color: '#0d6efd' }}>{school.ten_truong}</span>
        </h2>

        <button type="button" className="btn-secondary" onClick={onClose}>
          Đóng Quản lý Khoa
        </button>
      </div>

      {error && <p className="error">{error}</p>}

      <form className="toolbar" onSubmit={saveKhoa} style={{ marginTop: 16 }}>
        <input
          value={tenKhoa}
          onChange={(event) => setTenKhoa(event.target.value)}
          placeholder="Tên khoa, ví dụ: Khoa Công nghệ thông tin"
          required
        />

        <button type="submit">
          {editingKhoa ? 'Cập nhật khoa' : 'Thêm khoa'}
        </button>

        {editingKhoa && (
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setEditingKhoa(null);
              setTenKhoa('');
            }}
          >
            Hủy
          </button>
        )}
      </form>

      {loading ? (
        <p>Đang tải danh sách khoa...</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>ID Khoa</th>
              <th>Tên khoa</th>
              <th>Thao tác</th>
            </tr>
          </thead>

          <tbody>
            {khoas.map((khoa) => (
              <tr key={khoa.ma_khoa}>
                <td>{khoa.ma_khoa}</td>
                <td>{khoa.ten_khoa}</td>
                <td className="actions">
                  <button
                    type="button"
                    onClick={() => editKhoa(khoa)}
                  >
                    Sửa
                  </button>

                  <button
                    type="button"
                    className="btn-danger"
                    onClick={() => deleteKhoa(khoa)}
                  >
                    Xóa
                  </button>
                </td>
              </tr>
            ))}

            {khoas.length === 0 && (
              <tr>
                <td colSpan="3" style={{ textAlign: 'center' }}>
                  Trường này chưa tạo khoa nào
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}
    </div>
  );
}