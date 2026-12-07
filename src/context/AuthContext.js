// Optional sign-in for site users. The site stays fully open; signing in only
// lets the admin see who uses it (admin panel → Foydalanuvchilar).
import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ADMIN_API_URL } from '../config';

const TOKEN_KEY = 'edunav_user_token';
const AuthContext = createContext(null);

async function call(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(`${ADMIN_API_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw { code: 'network' };
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw { code: data.error || 'error', status: res.status, field: data.field };
  return data;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);

  // Restore a remembered session; the server counts it as that day's visit.
  useEffect(() => {
    if (!ADMIN_API_URL) return;
    let alive = true;
    (async () => {
      const saved = await AsyncStorage.getItem(TOKEN_KEY).catch(() => null);
      if (!saved) return;
      try {
        const { user: u } = await call('/auth/me', { token: saved });
        if (alive) {
          setToken(saved);
          setUser(u);
        }
      } catch (e) {
        // Expired, blocked or deleted: forget it. Offline: keep it for next time.
        if (e.status === 401 || e.status === 403) AsyncStorage.removeItem(TOKEN_KEY).catch(() => {});
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const finish = useCallback(async ({ token: t, user: u }) => {
    await AsyncStorage.setItem(TOKEN_KEY, t).catch(() => {});
    setToken(t);
    setUser(u);
  }, []);

  const login = useCallback(
    async (username, password) => finish(await call('/auth/login', { method: 'POST', body: { username, password } })),
    [finish]
  );

  const register = useCallback(
    async (fields) => finish(await call('/auth/register', { method: 'POST', body: fields })),
    [finish]
  );

  const logout = useCallback(async () => {
    await AsyncStorage.removeItem(TOKEN_KEY).catch(() => {});
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ enabled: !!ADMIN_API_URL, user, token, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext) || { enabled: false, user: null };
}
