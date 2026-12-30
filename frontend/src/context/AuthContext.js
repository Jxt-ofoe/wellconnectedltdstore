'use client';

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const router = useRouter();

  const refreshSession = useCallback(async () => {
    try {
      const data = await apiFetch('/admin/me');
      setUser(data?.user || null);
    } catch {
      setUser(null);
    } finally {
      setIsLoaded(true);
    }
  }, []);

  useEffect(() => {
    // Purge legacy localStorage admin credentials if present
    try {
      localStorage.removeItem('admin_token');
      localStorage.removeItem('admin_user');
    } catch {
      // Ignore storage access restrictions
    }
    refreshSession();
  }, [refreshSession]);

  const login = (userData) => {
    setUser(userData);
    setIsLoaded(true);
  };

  const logout = async () => {
    try {
      await apiFetch('/admin/logout', { method: 'POST' });
    } catch {
      // Ignore network error during logout cleanup
    }
    setUser(null);
    router.push('/admin/login');
  };

  const isAuthenticated = !!user && user.role === 'admin';

  return (
    <AuthContext.Provider value={{ user, isAuthenticated, isLoaded, login, logout, refreshSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
