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
      await signInWithEmailAndPassword(auth, email, password);

      const res = await api.get('/auth/me');

      if (res.data.user.vai_tro !== 'admin') {
        await signOut(auth);
        setError('Tài khoản này không phải Admin');
        return;
      }

      navigate('/users');
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        'Không đăng nhập được'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <form className="card login-card" onSubmit={login}>
        <h2>Admin Login</h2>

        {error && <p className="error">{error}</p>}

        <label>Email Admin</label>
        <input
          type="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          required
        />

        <label>Mật khẩu</label>
        <input
          type="password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          required
        />

        <button disabled={loading}>
          {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
        </button>
      </form>
    </div>
  );
}