import { useEffect, useState } from 'react';

import api from '../api';

const LIMIT = 20;

export default function UsersPage() {
  const [q, setQ] = useState('');
  const [keyword, setKeyword] = useState('');

  const [users, setUsers] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function loadUsers(pageValue = page, keywordValue = keyword) {
    setLoading(true);
    setError('');

    try {
      const res = await api.get('/admin/users', {
        params: {
          q: keywordValue,
          search: keywordValue, // để tương thích nếu backend dùng search
          page: pageValue,
          limit: LIMIT,
        },
      });

      const data = res.data || {};

      // Tương thích cả 2 kiểu backend:
      // { items: [...], total: 10 }
      // hoặc { users: [...] }
      const list = data.items || data.users || [];
      const count = data.total ?? list.length;

      setUsers(list);
      setTotal(count);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Không tải được danh sách người dùng',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers(page, keyword);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, keyword]);

  function handleSearch(event) {
    event.preventDefault();

    setKeyword(q.trim());
    setPage(1);
  }

  async function changeStatus(user) {
    const isLocked = user.trang_thai_tai_khoan === 'locked';

    const nextStatus = isLocked ? 'active' : 'locked';
    const action = isLocked ? 'unlock' : 'lock';

    if (
      !window.confirm(
        `Xác nhận ${isLocked ? 'mở khóa' : 'khóa'} tài khoản ${user.email}?`,
      )
    ) {
      return;
    }

    try {
      await api.patch(`/admin/users/${user.ma_nguoi_dung}/status`, {
        // gửi cả 2 field để tương thích với backend bạn đang dùng
        action,
        trang_thai_tai_khoan: nextStatus,
      });

      await loadUsers(page, keyword);
    } catch (err) {
      alert(
        err.response?.data?.message ||
          err.message ||
          'Không cập nhật được trạng thái',
      );
    }
  }

  async function toggleModerator(user) {
    const nextRole = user.vai_tro === 'moderator' ? 'student' : 'moderator';

    if (
      !window.confirm(
        `Xác nhận đổi quyền ${user.email} thành ${nextRole}?`,
      )
    ) {
      return;
    }

    try {
      await api.patch(`/admin/users/${user.ma_nguoi_dung}/role`, {
        vai_tro: nextRole,
      });

      await loadUsers(page, keyword);
    } catch (err) {
      alert(
        err.response?.data?.message ||
          err.message ||
          'Không cập nhật được vai trò',
      );
    }
  }

  const totalPages = Math.max(Math.ceil(total / LIMIT), 1);

  return (
    <section>
      <h1>Quản lý người dùng</h1>

      <form className="toolbar" onSubmit={handleSearch}>
        <input
          placeholder="Tìm email hoặc họ tên..."
          value={q}
          onChange={(event) => setQ(event.target.value)}
        />

        <button type="submit">Tìm kiếm</button>

        {keyword && (
          <button
            type="button"
            onClick={() => {
              setQ('');
              setKeyword('');
              setPage(1);
            }}
          >
            Xóa lọc
          </button>
        )}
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
              {users.map((user) => (
                <tr key={user.ma_nguoi_dung}>
                  <td>{user.ma_nguoi_dung}</td>
                  <td>{user.email}</td>
                  <td>{user.ho_ten || '-'}</td>
                  <td>{user.ten_truong || '-'}</td>
                  <td>{user.ten_khoa || '-'}</td>
                  <td>
                    <span className={`badge role-${user.vai_tro}`}>
                      {user.vai_tro}
                    </span>
                  </td>
                  <td>{user.trang_thai_tai_khoan}</td>
                  <td>{user.trang_thai_xac_thuc}</td>
                  <td className="actions">
                    <button
                      type="button"
                      onClick={() => changeStatus(user)}
                    >
                      {user.trang_thai_tai_khoan === 'locked'
                        ? 'Mở khóa'
                        : 'Khóa'}
                    </button>

                    {user.vai_tro !== 'admin' && (
                      <button
                        type="button"
                        onClick={() => toggleModerator(user)}
                      >
                        {user.vai_tro === 'moderator'
                          ? 'Thu hồi Mod'
                          : 'Cấp Mod'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}

              {users.length === 0 && (
                <tr>
                  <td colSpan="9" style={{ textAlign: 'center' }}>
                    Không có dữ liệu
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <div className="pagination">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => setPage((prev) => prev - 1)}
        >
          Trước
        </button>

        <span>
          Trang {page}/{totalPages}
        </span>

        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => setPage((prev) => prev + 1)}
        >
          Sau
        </button>
      </div>
    </section>
  );
}