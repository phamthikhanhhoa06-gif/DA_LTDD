import axios from 'axios';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './firebase';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api',
  timeout: 15000,
});

// Khi F5 trang, auth.currentUser tạm thời là null cho tới khi Firebase
// khôi phục phiên xong. Hàm này chờ lần phát sự kiện đầu tiên.
function waitForUser() {
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribe();
      resolve(user);
    });
  });
}

api.interceptors.request.use(async (config) => {
  const user = auth.currentUser ?? (await waitForUser());

  if (user) {
    // Không truyền true: Firebase tự refresh khi token gần hết hạn
    const token = await user.getIdToken();
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;

    if (status === 401 && !window.location.pathname.startsWith('/login')) {
      await auth.signOut();
      window.location.replace('/login');
    }

    return Promise.reject(error);
  }
);

export default api;