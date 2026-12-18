import axios from 'axios';

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5050/api/v1';
export const TOKEN_KEY = 'sahayog_token';

const api = axios.create({ baseURL: API_URL, timeout: 30000 });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res.data,
  (err) => {
    if (err.response?.status === 401 && localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event('auth:logout'));
    }
    const data = err.response?.data;
    const message = data?.details?.[0]?.message || data?.message || (err.code === 'ERR_NETWORK' ? 'Network error — check your connection' : err.message);
    return Promise.reject(Object.assign(new Error(message), { status: err.response?.status, data }));
  }
);

export default api;
