
import axios from 'axios';
import { clearGuestSessionStorage } from '../utils/guestStorage';

const rawApiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:8000/api')
  .trim()
  .replace(/\/+$/, '');
const API_BASE_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl}/api`;

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 60000,
});

// Request interceptor to attach JWT Authorization header
api.interceptors.request.use(
  (config) => {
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
