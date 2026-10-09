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

      // 2. Lấy thông tin vai trò từ Backend API
      const res = await api.get('/auth/me');

      // 3. Kiểm tra vai trò xem có phải Admin hay không
      if (res.data.user.vai_tro !== 'admin') {
        await signOut(auth);
        setError('Tài khoản này không có quyền truy cập Admin!');
        return;
      }

      // 4. Điều hướng tới Bảng điều khiển (Dashboard)
      navigate('/dashboard');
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
        <h2>Admin Login</h2>

        {error && <p className="error" role="alert">{error}</p>}

        <div className="form-group">
          <label htmlFor="email">Email Admin</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="admin@huit.edu.vn"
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