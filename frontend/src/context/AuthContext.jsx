import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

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
    const loadCurrentUser = async () => {
      const storedToken = localStorage.getItem('careerx_token');
      if (!storedToken) {
        setUser(null);
        setLoading(false);
        return;
      }

      try {
        const response = await api.get('/auth/me');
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
      const response = await api.post('/auth/login', { email, password });
      const { access_token, user: userData } = response.data;
      setToken(access_token);
      setUser(userData);
      localStorage.setItem('careerx_token', access_token);
      localStorage.setItem('careerx_user', JSON.stringify(userData));
      return { success: true, user: userData };
    } catch (err) {
      const detail = err.response?.data?.detail || 'Invalid email or password.';
      throw new Error(detail);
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
      let detail = 'Registration failed. Please check your information.';
      if (err.response?.data?.detail) {
        if (typeof err.response.data.detail === 'string') {
          detail = err.response.data.detail;
        } else if (Array.isArray(err.response.data.detail)) {
          detail = err.response.data.detail.map((e) => e.msg).join(', ');
        }
      }
      throw new Error(detail);
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('careerx_token');
    localStorage.removeItem('careerx_user');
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
      let detail = 'Failed to update profile.';
      if (err.response?.data?.detail) {
        if (typeof err.response.data.detail === 'string') {
          detail = err.response.data.detail;
        } else if (Array.isArray(err.response.data.detail)) {
          detail = err.response.data.detail.map((e) => e.msg).join(', ');
        }
      }
      throw new Error(detail);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        register,
        logout,
        refreshUser,
        updateProfile,
        isAuthenticated: Boolean(token && user),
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
