import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';
import {
  clearGuestSessionStorage,
  purgeStaleGuestStorage,
} from '../utils/guestStorage';

const AuthContext = createContext(null);

const extractApiErrorMessage = (err, fallbackMessage) => {
  const detail = err?.response?.data?.detail;
  if (typeof detail === 'string' && detail.trim()) {
    return detail;
  }
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item) => {
        const field = Array.isArray(item.loc)
          ? item.loc.filter((part) => part !== 'body').join('.')
          : '';
        return field ? `${field}: ${item.msg}` : item.msg;
      })
      .join(', ');
  }
  if (err?.code === 'ECONNABORTED') {
    return `Request timed out while waiting for the CareerX API (${api.defaults.baseURL}). If the server was waking up from sleep, please try again.`;
  }
  if (!err?.response) {
    return `Unable to reach the CareerX API (${api.defaults.baseURL}). Check that the backend server is running and CORS allows this origin.`;
  }
  return fallbackMessage;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('careerx_user');
    try {
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState(() => localStorage.getItem('careerx_token') || null);
  const [loading, setLoading] = useState(true);

  // Synchronize localStorage with token state
  useEffect(() => {
    if (token) {
      localStorage.setItem('careerx_token', token);
    } else {
      localStorage.removeItem('careerx_token');
    }
  }, [token]);

  // Synchronize localStorage with user state
  useEffect(() => {
    if (user) {
      localStorage.setItem('careerx_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('careerx_user');
    }
  }, [user]);

  // Verify and restore authenticated student on application mount or refresh
  useEffect(() => {
    purgeStaleGuestStorage();
    const loadCurrentUser = async () => {
      const storedToken = localStorage.getItem('careerx_token');
      if (!storedToken) {
        setUser(null);
        setLoading(false);
        return;
      }

      try {
        const response = await api.get('/auth/me', { timeout: 15000 });
        setUser(response.data);
      } catch (err) {
        // If 401 or token expired, clean up session
        setToken(null);
        setUser(null);
        localStorage.removeItem('careerx_token');
        localStorage.removeItem('careerx_user');
      } finally {
        setLoading(false);
      }
    };

    loadCurrentUser();
  }, []);

  const login = async (email, password) => {
    setLoading(true);
    try {
      const response = await api.post('/auth/login', {
        email: email.trim().toLowerCase(),
        password,
      });
      const { access_token, user: userData } = response.data;
      clearGuestSessionStorage();
      setToken(access_token);
      setUser(userData);
      localStorage.setItem('careerx_token', access_token);
      localStorage.setItem('careerx_user', JSON.stringify(userData));
      return { success: true, user: userData };
    } catch (err) {
      throw new Error(extractApiErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setLoading(false);
    }
  };

  const adminLogin = async (email, password) => {
    setLoading(true);
    try {
      const response = await api.post('/auth/admin/login', {
        email: email.trim().toLowerCase(),
        password,
      });
      const { access_token, user: userData } = response.data;
      clearGuestSessionStorage();
      setToken(access_token);
      setUser(userData);
      localStorage.setItem('careerx_token', access_token);
      localStorage.setItem('careerx_user', JSON.stringify(userData));
      return { success: true, user: userData };
    } catch (err) {
      throw new Error(extractApiErrorMessage(err, 'Administrator authentication failed.'));
    } finally {
      setLoading(false);
    }
  };

  const register = async (userData) => {
    setLoading(true);
    try {
      const response = await api.post('/auth/register', userData);
      return { success: true, user: response.data };
    } catch (err) {
      throw new Error(extractApiErrorMessage(err, 'Registration failed. Please check your information.'));
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('careerx_token');
    localStorage.removeItem('careerx_user');
    clearGuestSessionStorage();
  };

  const refreshUser = async () => {
    const response = await api.get('/auth/me');
    setUser(response.data);
    localStorage.setItem('careerx_user', JSON.stringify(response.data));
    return response.data;
  };

  const updateProfile = async (updatedFields) => {
    try {
      const response = await api.put('/auth/me', updatedFields);
      setUser(response.data);
      localStorage.setItem('careerx_user', JSON.stringify(response.data));
      return { success: true, user: response.data };
    } catch (err) {
      throw new Error(extractApiErrorMessage(err, 'Failed to update profile.'));
    }
  };

  const isAuthenticated = Boolean(token && user);
  const role = isAuthenticated ? (user?.role || 'STUDENT').toUpperCase() : 'GUEST';

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        role,
        isAdmin: role === 'ADMIN',
        login,
        adminLogin,
        register,
        logout,
        refreshUser,
        updateProfile,
        isAuthenticated,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
