import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { login as loginApi, getMe } from '../api/auth.api.js';
import { hasPermission as checkPermission } from '../utils/permissions.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('techavo_token');
    const storedUser = localStorage.getItem('techavo_user');
    if (token && storedUser) {
      try {
        setUser(JSON.parse(storedUser));
      } catch {
        localStorage.removeItem('techavo_token');
        localStorage.removeItem('techavo_user');
      }
      // Refresh user permissions & profile from backend
      getMe()
        .then((res) => {
          if (res.data) {
            setUser(res.data);
            localStorage.setItem('techavo_user', JSON.stringify(res.data));
          }
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (email, password) => {
    const res = await loginApi({ email, password });
    const { token, user: userData } = res.data;
    localStorage.setItem('techavo_token', token);
    localStorage.setItem('techavo_user', JSON.stringify(userData));
    setUser(userData);
    return userData;
  };

  const logout = () => {
    localStorage.removeItem('techavo_token');
    localStorage.removeItem('techavo_user');
    setUser(null);
  };

  const hasPermission = useCallback((perm) => checkPermission(user, perm), [user]);

  return (
    <AuthContext.Provider value={{ user, login, logout, loading, isAuthenticated: !!user, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
