import { useEffect, useState } from 'react';

import api from '../api';

const emptyForm = {
  ma_truong: null,
  ten_truong: '',
  ma_code: '',
  mien_email_edu: ''
};

export default function SchoolsPage() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(emptyForm);

  const [selectedSchool, setSelectedSchool] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadSchools = async () => {
    setLoading(true);
    setError('');

    try {
      const res = await api.get('/admin/schools');
      setItems(res.data.items);
    } catch (err) {
      setError(err.response?.data?.message || 'Không tải được trường học');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSchools();
  }, []);

  const saveSchool = async e => {
    e.preventDefault();

    try {
      if (form.ma_truong) {
        await api.put(`/admin/schools/${form.ma_truong}`, form);
      } else {
        await api.post('/admin/schools', form);
      }

      setForm(emptyForm);
      await loadSchools();
    } catch (err) {
      alert(err.response?.data?.message || 'Không lưu được trường học');
    }
  };

  const editSchool = school => {
    setForm({
      ma_truong: school.ma_truong,
      ten_truong: school.ten_truong,
      ma_code: school.ma_code,
      mien_email_edu: school.mien_email_edu
    });
  };

  return (
    <div>
      <h1>Quản lý trường học</h1>

      {error && <p className="error">{error}</p>}

      <form className="card form-grid" onSubmit={saveSchool}>
        <h3>{form.ma_truong ? 'Cập nhật trường' : 'Thêm trường'}</h3>

        <label>Tên trường</label>
        <input
          value={form.ten_truong}
          onChange={e =>
            setForm({ ...form, ten_truong: e.target.value })
          }
          required
        />

        <label>Mã trường</label>
        <input
          value={form.ma_code}
          onChange={e =>
            setForm({ ...form, ma_code: e.target.value })
          }
          placeholder="VD: HUIT"
          required
        />

        <label>Miền email EDU</label>
        <input
          value={form.mien_email_edu}
          onChange={e =>
            setForm({ ...form, mien_email_edu: e.target.value })
          }
          placeholder="VD: huit.edu.vn"
          required
        />

        <div className="actions">
          <button>{form.ma_truong ? 'Cập nhật' : 'Thêm mới'}</button>

          {form.ma_truong && (
            <button
              type="button"
              onClick={() => setForm(emptyForm)}
            >
              Hủy
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <p>Đang tải...</p>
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
                <th>Số user</th>
                <th>Thao tác</th>
              </tr>
            </thead>

            <tbody>
              {items.map(school => (
                <tr key={school.ma_truong}>
                  <td>{school.ma_truong}</td>
                  <td>{school.ten_truong}</td>
                  <td>{school.ma_code}</td>
                  <td>{school.mien_email_edu}</td>
                  <td>{school.so_khoa}</td>
                  <td>{school.so_nguoi_dung}</td>
                  <td className="actions">
                    <button onClick={() => editSchool(school)}>
                      Sửa
                    </button>

                    <button onClick={() => setSelectedSchool(school)}>
                      Quản lý khoa
                    </button>
                  </td>
                </tr>
              ))}

              {items.length === 0 && (
                <tr>
                  <td colSpan="7">Không có dữ liệu</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {selectedSchool && (
        <DepartmentsManager school={selectedSchool} />
      )}
    </div>
  );
}

function DepartmentsManager({ school }) {
  const [items, setItems] = useState([]);
  const [tenKhoa, setTenKhoa] = useState('');
  const [editing, setEditing] = useState(null);

  const loadDepartments = async () => {
    const res = await api.get(
      `/admin/schools/${school.ma_truong}/departments`
    );

    setItems(res.data.items);
  };

  useEffect(() => {
    loadDepartments();
    setTenKhoa('');
    setEditing(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [school.ma_truong]);

  const saveDepartment = async e => {
    e.preventDefault();

    try {
      if (editing) {
        await api.put(`/admin/schools/departments/${editing.ma_khoa}`, {
          ten_khoa: tenKhoa
        });
      } else {
        await api.post(`/admin/schools/${school.ma_truong}/departments`, {
          ten_khoa: tenKhoa
        });
      }

      setTenKhoa('');
      setEditing(null);
      await loadDepartments();
    } catch (err) {
      alert(err.response?.data?.message || 'Không lưu được khoa');
    }
  };

  const editDepartment = department => {
    setEditing(department);
    setTenKhoa(department.ten_khoa);
  };

  const deleteDepartment = async department => {
    if (!confirm(`Xóa khoa ${department.ten_khoa}?`)) return;

    try {
      await api.delete(`/admin/schools/departments/${department.ma_khoa}`);
      await loadDepartments();
    } catch (err) {
      alert(err.response?.data?.message || 'Không xóa được khoa');
    }
  };

  return (
    <div className="card">
      <h3>Khoa thuộc trường: {school.ten_truong}</h3>

      <form className="toolbar" onSubmit={saveDepartment}>
        <input
          placeholder="Tên khoa"
          value={tenKhoa}
          onChange={e => setTenKhoa(e.target.value)}
          required
        />

        <button>{editing ? 'Cập nhật khoa' : 'Thêm khoa'}</button>

        {editing && (
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setTenKhoa('');
            }}
          >
            Hủy
          </button>
        )}
      </form>

      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Tên khoa</th>
            <th>Thao tác</th>
          </tr>
        </thead>

        <tbody>
          {items.map(department => (
            <tr key={department.ma_khoa}>
              <td>{department.ma_khoa}</td>
              <td>{department.ten_khoa}</td>
              <td className="actions">
                <button onClick={() => editDepartment(department)}>
                  Sửa
                </button>

                <button onClick={() => deleteDepartment(department)}>
                  Xóa
                </button>
              </td>
            </tr>
          ))}

          {items.length === 0 && (
            <tr>
              <td colSpan="3">Chưa có khoa</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}