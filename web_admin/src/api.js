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
    const forceRefresh = Boolean(config._retryWithFreshToken);
    const token = await user.getIdToken(forceRefresh);
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;
    const originalConfig = error.config;

    // UC-D24: Khi token hết hạn (401), thử force-refresh 1 lần trước khi buộc đăng xuất
    if (status === 401 && originalConfig && !originalConfig._retryWithFreshToken) {
      const user = auth.currentUser;
      if (user) {
        try {
          originalConfig._retryWithFreshToken = true;
          const freshToken = await user.getIdToken(true);
          originalConfig.headers.Authorization = `Bearer ${freshToken}`;
          return api(originalConfig);
        } catch (_) {
          // Phiên Firebase không còn hiệu lực -> đăng xuất bên dưới
        }
      }
    }

    if ((status === 401 || status === 423) && !window.location.pathname.startsWith('/login')) {
      await auth.signOut().catch(() => {});
      window.location.replace('/login');
    }

    return Promise.reject(error);
  }
);

export default api;
