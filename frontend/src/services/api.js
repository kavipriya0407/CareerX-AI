
import axios from 'axios';
import { clearGuestSessionStorage } from '../utils/guestStorage';

const DEFAULT_API_URL = import.meta.env.PROD
  ? 'https://careerx-ai-z40b.onrender.com/api'
  : 'http://localhost:8000/api';

const rawEnvUrl = (import.meta.env.VITE_API_URL || '').trim();
const effectiveRawUrl =
  !rawEnvUrl ||
  (import.meta.env.PROD && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(rawEnvUrl))
    ? DEFAULT_API_URL
    : rawEnvUrl;

const normalizedBase = effectiveRawUrl
  .replace(/\/+$/, '')
  .replace(/(\/api)+$/i, '/api');

const API_BASE_URL = normalizedBase.endsWith('/api')
  ? normalizedBase
  : `${normalizedBase}/api`;

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 90000,
});

// Request interceptor to prevent /api/api duplication and attach JWT Authorization header
api.interceptors.request.use(
  (config) => {
    if (typeof config.url === 'string' && /^\/api(\/|$)/i.test(config.url)) {
      config.url = config.url.replace(/^\/api/i, '') || '/';
    }
    const token = localStorage.getItem('careerx_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle token expiry or authorization errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url || '';
    const isCredentialCheck =
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/admin/login') ||
      requestUrl.includes('/auth/change-password');

    if (error.response && error.response.status === 401 && !isCredentialCheck) {
      localStorage.removeItem('careerx_token');
      localStorage.removeItem('careerx_user');
      clearGuestSessionStorage();

      const path = window.location.pathname;
      if (
        !path.includes('/login') &&
        !path.includes('/register') &&
        path !== '/'
      ) {
        window.location.href = '/login?expired=true';
      }
    }

    return Promise.reject(error);
  }
);

export const notifyNotificationsUpdated = () => {
  window.dispatchEvent(new Event('careerx:notifications-updated'));
};

export default api;
