import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import api from '../api';

const LIMIT = 20;

export default function UsersPage() {
  const [searchParams] = useSearchParams();
  const initialQuery = (searchParams.get('q') || '').trim();

  const [q, setQ] = useState(initialQuery);
  const [keyword, setKeyword] = useState(initialQuery);

  const [users, setUsers] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(false);
  const [processingId, setProcessingId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const paramQ = (searchParams.get('q') || '').trim();
    setQ(paramQ);
    setKeyword(paramQ);
    setPage(1);
  }, [searchParams]);

  async function loadUsers(pageValue = page, keywordValue = keyword) {
    setLoading(true);
    setError('');

    try {
      const res = await api.get('/admin/users', {
        params: {
          q: keywordValue,
          search: keywordValue,
          page: pageValue,
          limit: LIMIT,
        },
      });

      const data = res.data || {};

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

    setProcessingId(user.ma_nguoi_dung);

    try {
      await api.patch(`/admin/users/${user.ma_nguoi_dung}/status`, {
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
    } finally {
      setProcessingId(null);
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

    setProcessingId(user.ma_nguoi_dung);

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
    } finally {
      setProcessingId(null);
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
        <div className="card" style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
            <colgroup>
              <col style={{ width: '50px' }} />
              <col style={{ width: '220px' }} />
              <col style={{ width: '160px' }} />
              <col style={{ width: '220px' }} />
              <col style={{ width: '80px' }} />
              <col style={{ width: '100px' }} />
              <col style={{ width: '100px' }} />
              <col style={{ width: '100px' }} />
              <col style={{ width: '200px' }} />
            </colgroup>

            <thead>
              <tr>
                <th style={{ textAlign: 'center' }}>ID</th>
                <th style={{ textAlign: 'left' }}>Email</th>
                <th style={{ textAlign: 'left' }}>Họ tên</th>
                <th style={{ textAlign: 'left' }}>Trường</th>
                <th style={{ textAlign: 'center' }}>Khoa</th>
                <th style={{ textAlign: 'center' }}>Vai trò</th>
                <th style={{ textAlign: 'center' }}>Tài khoản</th>
                <th style={{ textAlign: 'center' }}>Xác thực</th>
                <th style={{ textAlign: 'center' }}>Thao tác</th>
              </tr>
            </thead>

            <tbody>
              {users.map((user) => (
                <tr key={user.ma_nguoi_dung}>
                  <td style={{ textAlign: 'center', fontWeight: '500' }}>{user.ma_nguoi_dung}</td>
                  <td style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={user.email}>
                    {user.email}
                  </td>
                  <td style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={user.ho_ten || '-'}>
                    {user.ho_ten || '-'}
                  </td>
                  <td style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={user.ten_truong || '-'}>
                    {user.ten_truong || '-'}
                  </td>
                  <td style={{ textAlign: 'center' }}>{user.ten_khoa || '-'}</td>
                  <td style={{ textAlign: 'center' }}>
                    <span className={`badge role-${user.vai_tro}`}>
                      {user.vai_tro}
                    </span>
                  </td>
                  <td style={{ textAlign: 'center' }}>{user.trang_thai_tai_khoan}</td>
                  <td style={{ textAlign: 'center' }}>{user.trang_thai_xac_thuc}</td>
                  <td className="actions" style={{ textAlign: 'center' }}>
                    {user.vai_tro !== 'admin' ? (
                      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', alignItems: 'center' }}>
                        <button
                          type="button"
                          disabled={processingId !== null}
                          onClick={() => changeStatus(user)}
                          style={{ minWidth: '78px', padding: '5px 10px' }}
                        >
                          {user.trang_thai_tai_khoan === 'locked' ? 'Mở khóa' : 'Khóa'}
                        </button>

                        <button
                          type="button"
                          disabled={processingId !== null}
                          onClick={() => toggleModerator(user)}
                          style={{ minWidth: '88px', padding: '5px 10px' }}
                        >
                          {user.vai_tro === 'moderator' ? 'Thu hồi Mod' : 'Cấp Mod'}
                        </button>
                      </div>
                    ) : (
                      <span style={{ color: '#aaa', fontStyle: 'italic', fontSize: '13px' }}>—</span>
                    )}
                  </td>
                </tr>
              ))}

              {users.length === 0 && (
                <tr>
                  <td colSpan="9" style={{ textAlign: 'center', padding: '24px 0' }}>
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