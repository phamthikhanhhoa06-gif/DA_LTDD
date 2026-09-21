import { useEffect, useState } from 'react';

import api from '../api';

export default function UsersPage() {
  const [q, setQ] = useState('');
  const [items, setItems] = useState([]);

  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const limit = 20;

  const loadUsers = async (pageValue = page) => {
    setLoading(true);
    setError('');

    try {
      const res = await api.get('/admin/users', {
        params: {
          q,
          page: pageValue,
          limit
        }
      });

      setItems(res.data.items);
      setTotal(res.data.total);
    } catch (err) {
      setError(err.response?.data?.message || 'Không tải được danh sách user');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const search = e => {
    e.preventDefault();
    setPage(1);
    loadUsers(1);
  };

  const changeStatus = async user => {
    const nextStatus =
      user.trang_thai_tai_khoan === 'locked' ? 'active' : 'locked';

    if (!confirm(`Xác nhận đổi trạng thái thành ${nextStatus}?`)) return;

    try {
      await api.patch(`/admin/users/${user.ma_nguoi_dung}/status`, {
        trang_thai_tai_khoan: nextStatus
      });

      await loadUsers();
    } catch (err) {
      alert(err.response?.data?.message || 'Không cập nhật được trạng thái');
    }
  };

  const toggleModerator = async user => {
    const nextRole =
      user.vai_tro === 'moderator' ? 'student' : 'moderator';

    try {
      await api.patch(`/admin/users/${user.ma_nguoi_dung}/role`, {
        vai_tro: nextRole
      });

      await loadUsers();
    } catch (err) {
      alert(err.response?.data?.message || 'Không cập nhật được quyền');
    }
  };

  const totalPages = Math.max(Math.ceil(total / limit), 1);

  return (
    <div>
      <h1>Quản lý người dùng</h1>

      <form className="toolbar" onSubmit={search}>
        <input
          placeholder="Tìm email hoặc họ tên..."
          value={q}
          onChange={e => setQ(e.target.value)}
        />

        <button>Tìm kiếm</button>
      </form>

      {error && <p className="error">{error}</p>}

      {loading ? (
        <p>Đang tải...</p>
      ) : (
        <div className="card">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Email</th>
                <th>Họ tên</th>
                <th>Trường</th>
                <th>Khoa</th>
                <th>Vai trò</th>
                <th>Tài khoản</th>
                <th>Xác thực</th>
                <th>Thao tác</th>
              </tr>
            </thead>

            <tbody>
              {items.map(user => (
                <tr key={user.ma_nguoi_dung}>
                  <td>{user.ma_nguoi_dung}</td>
                  <td>{user.email}</td>
                  <td>{user.ho_ten}</td>
                  <td>{user.ten_truong}</td>
                  <td>{user.ten_khoa}</td>
                  <td>
                    <span className={`badge role-${user.vai_tro}`}>
                      {user.vai_tro}
                    </span>
                  </td>
                  <td>{user.trang_thai_tai_khoan}</td>
                  <td>{user.trang_thai_xac_thuc}</td>
                  <td className="actions">
                    <button onClick={() => changeStatus(user)}>
                      {user.trang_thai_tai_khoan === 'locked'
                        ? 'Mở khóa'
                        : 'Khóa'}
                    </button>

                    {user.vai_tro !== 'admin' && (
                      <button onClick={() => toggleModerator(user)}>
                        {user.vai_tro === 'moderator'
                          ? 'Thu hồi Mod'
                          : 'Cấp Mod'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}

              {items.length === 0 && (
                <tr>
                  <td colSpan="9">Không có dữ liệu</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <div className="pagination">
        <button
          disabled={page <= 1}
          onClick={() => setPage(prev => prev - 1)}
        >
          Trước
        </button>

        <span>
          Trang {page}/{totalPages}
        </span>

        <button
          disabled={page >= totalPages}
          onClick={() => setPage(prev => prev + 1)}
        >
          Sau
        </button>
      </div>
    </div>
  );
}