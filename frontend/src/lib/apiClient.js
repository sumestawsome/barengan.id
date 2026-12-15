import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'barengan_token';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1',
  headers: {
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => {
    const serverTime = response.data?.server_time;
    if (serverTime) {
      window.dispatchEvent(new CustomEvent('barengan:server-time', { detail: serverTime }));
    }
    return response;
  },
  (error) => {
    const serverTime = error.response?.data?.server_time;
    if (serverTime) {
      window.dispatchEvent(new CustomEvent('barengan:server-time', { detail: serverTime }));
    }

    if (error.response?.status === 401) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      window.dispatchEvent(new CustomEvent('barengan:unauthorized'));
      const isAuthBootstrap = String(error.config?.url || '').includes('/auth/me');
      const pathname = window.location.pathname;
      const isPublicPath =
        pathname === '/' ||
        ['/catalog', '/products', '/faq', '/login', '/register', '/dev/ui'].some((prefix) =>
          pathname.startsWith(prefix)
        );
      if (!isAuthBootstrap && !isPublicPath && pathname !== '/login') {
        window.location.assign('/login');
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;
