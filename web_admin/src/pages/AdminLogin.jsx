import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  signInWithEmailAndPassword,
  signOut
} from 'firebase/auth';

import { auth } from '../firebase';
import api from '../api';

export default function AdminLogin() {
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const login = async e => {
    e.preventDefault();

    setLoading(true);
    setError('');

    try {
      // 1. Xác thực thông tin đăng nhập với Firebase Auth
      await signInWithEmailAndPassword(auth, email.trim(), password);

      // 2. Lấy thông tin vai trò & trạng thái tài khoản từ Backend API
      const res = await api.get('/auth/me');
      const user = res.data.user;

      // 3. Kiểm tra vai trò (Admin/Moderator) và trạng thái hoạt động
      if (
        !['admin', 'moderator'].includes(user.vai_tro) ||
        user.trang_thai_tai_khoan !== 'active'
      ) {
        await signOut(auth);
        setError('Tài khoản không có quyền vào khu vực quản trị!');
        return;
      }

      // 4. Điều hướng tới trang phù hợp với từng vai trò
      navigate(
        user.vai_tro === 'admin'
          ? '/dashboard'
          : '/documents/moderation',
        { replace: true }
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        'Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin!'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <form className="card login-card" onSubmit={login}>
        <h2>Quản trị hệ thống</h2>

        {error && <p className="error" role="alert">{error}</p>}

        <div className="form-group">
          <label htmlFor="email">Email Admin / Moderator</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="nguoiquanti@huit.edu.vn"
            disabled={loading}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="password">Mật khẩu</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="••••••••"
            disabled={loading}
            required
          />
        </div>

        <button type="submit" disabled={loading}>
          {loading ? 'Đang xác thực...' : 'Đăng nhập'}
        </button>
      </form>
    </div>
  );
}