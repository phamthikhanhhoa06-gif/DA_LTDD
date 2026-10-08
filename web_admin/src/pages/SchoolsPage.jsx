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

  async function loadSchools() {
    setLoading(true);
    setError('');

    try {
      const response = await api.get('/admin/schools');

      // Hỗ trợ backend trả { items: [] } hoặc { schools: [] }
      setSchools(response.data.items || response.data.schools || []);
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

  function normalizeDomain(domain) {
    return domain
      .trim()
      .toLowerCase()
      .replace(/^@/, '')
      .replace(/^https?:\/\//, '');
  }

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
    <section>
      <h1>Quản lý trường học và khoa</h1>

      {error && <p className="error">{error}</p>}

      <form className="card form-grid" onSubmit={saveSchool}>
        <h3>
          {form.ma_truong ? 'Cập nhật trường học' : 'Thêm trường học'}
        </h3>

        <label htmlFor="school-name">Tên trường</label>
        <input
          id="school-name"
          value={form.ten_truong}
          onChange={(event) => {
            setForm({
              ...form,
              ten_truong: event.target.value,
            });
          }}
          placeholder="Ví dụ: Đại học Công Thương TP.HCM"
          required
        />

        <label htmlFor="school-code">Mã trường</label>
        <input
          id="school-code"
          value={form.ma_code}
          onChange={(event) => {
            setForm({
              ...form,
              ma_code: event.target.value,
            });
          }}
          placeholder="Ví dụ: HUIT"
          required
        />

        <label htmlFor="school-domain">Miền email EDU</label>
        <input
          id="school-domain"
          value={form.mien_email_edu}
          onChange={(event) => {
            setForm({
              ...form,
              mien_email_edu: event.target.value,
            });
          }}
          placeholder="Ví dụ: huit.edu.vn"
          required
        />

        <div className="actions">
          <button type="submit">
            {form.ma_truong ? 'Cập nhật trường' : 'Thêm trường'}
          </button>

          {form.ma_truong && (
            <button type="button" onClick={cancelEditSchool}>
              Hủy
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <p>Đang tải danh sách trường...</p>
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
                  <td>{school.ten_truong}</td>
                  <td>{school.ma_code}</td>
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
                    Chưa có dữ liệu trường học
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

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

  async function loadKhoas() {
    setLoading(true);
    setError('');

    try {
      const response = await api.get(
        `/admin/schools/${school.ma_truong}/khoas`,
      );

      setKhoas(response.data.items || response.data.khoas || []);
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
        // Backend phải có PUT /api/admin/schools/khoas/:id
        await api.put(
          `/admin/schools/khoas/${editingKhoa.ma_khoa}`,
          {
            ten_khoa: tenKhoa.trim(),
          },
        );
      } else {
        // Backend phải có POST /api/admin/schools/:id/khoas
        await api.post(
          `/admin/schools/${school.ma_truong}/khoas`,
          {
            ten_khoa: tenKhoa.trim(),
          },
        );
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
      // Backend phải có DELETE /api/admin/schools/khoas/:id
      await api.delete(`/admin/schools/khoas/${khoa.ma_khoa}`);

      await loadKhoas();
    } catch (err) {
      alert(
        err.response?.data?.message ||
          err.message ||
          'Không xóa được khoa. Khoa có thể đang được người dùng sử dụng.',
      );
    }
  }

  return (
    <div className="card" style={{ marginTop: 20 }}>
      <div className="actions">
        <h2 style={{ marginRight: 'auto' }}>
          Khoa thuộc: {school.ten_truong}
        </h2>

        <button type="button" onClick={onClose}>
          Đóng
        </button>
      </div>

      {error && <p className="error">{error}</p>}

      <form className="toolbar" onSubmit={saveKhoa}>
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
              <th>ID</th>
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
                  Chưa có khoa nào
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}
    </div>
  );
}