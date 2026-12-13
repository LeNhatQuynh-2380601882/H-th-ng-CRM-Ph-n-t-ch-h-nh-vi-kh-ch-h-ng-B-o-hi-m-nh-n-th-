import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest, clearStoredAuth, getStoredToken, getStoredUser, setStoredAuth } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [loading, setLoading] = useState(Boolean(getStoredToken()));

  const logout = useCallback(() => {
    clearStoredAuth();
    setUser(null);
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    apiRequest('/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => logout())
      .finally(() => setLoading(false));
  }, [logout]);

  // FR-05: Tự hết phiên sau 30 phút không tương tác
  useEffect(() => {
    if (!user) return undefined;
    let timer;
    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        logout();
        window.location.href = '/login?expired=1';
      }, 30 * 60 * 1000);
    };
    const events = ['mousemove', 'keydown', 'click'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer));
    resetTimer();
    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [user, logout]);

  const login = async (tenDangNhap, matKhau) => {
    const res = await apiRequest('/auth/login', {
      method: 'POST',
      body: { tenDangNhap, matKhau },
    });
    setStoredAuth(res.token, res.user);
    setUser(res.user);
    return res.user;
  };

  const isManager = user && (user.VaiTro === 'Admin' || user.VaiTro === 'QuanLy');
  const isAdmin = user && user.VaiTro === 'Admin';

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, isManager, isAdmin }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
