import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  api, clearSession, loadSession, saveSession, saveUser, setUnauthorizedHandler, User,
} from '@/lib/api';
import { disablePush, enablePush } from '@/lib/push';

type AuthState = {
  user: User | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (v: { name: string; email: string; phone: string; password: string }) => Promise<User>;
  logout: () => Promise<void>;
  updateProfile: (fields: Partial<User>) => Promise<User>;
};

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  const logout = useCallback(async () => {
    await disablePush();
    await clearSession();
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
    });

    (async () => {
      const session = await loadSession();
      if (session.token && session.user) {
        setUser(session.user);
        // Fresh data from the server (a blocked user is logged out on 401/403)
        try {
          const { data } = await api<User>('/auth/me');
          await saveUser(data);
          setUser(data);
        } catch (e: any) {
          if (e?.status === 403) await logout();
        }
      }
      setReady(true);
    })();

    return () => setUnauthorizedHandler(null);
  }, [logout]);

  // Register this phone for notifications whenever someone is logged in
  useEffect(() => {
    if (user?.id) enablePush();
  }, [user?.id]);

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await api<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: { email: email.trim().toLowerCase(), password },
    });
    await saveSession(data.token, data.user);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(
    async (v: { name: string; email: string; phone: string; password: string }) => {
      const { data } = await api<{ token: string; user: User }>('/auth/register', {
        method: 'POST',
        body: { ...v, name: v.name.trim(), email: v.email.trim().toLowerCase() },
      });
      await saveSession(data.token, data.user);
      setUser(data.user);
      return data.user;
    },
    [],
  );

  const updateProfile = useCallback(async (fields: Partial<User>) => {
    const { data } = await api<User>('/auth/me', { method: 'PUT', body: fields });
    await saveUser(data);
    setUser(data);
    return data;
  }, []);

  return (
    <Ctx.Provider value={{ user, ready, login, register, logout, updateProfile }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth must be used inside AuthProvider');
  return v;
}
