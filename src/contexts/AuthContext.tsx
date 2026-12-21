import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from '../services/api';

export interface AuthCompany {
  id: string;
  razaoSocial: string;
  nomeFantasia?: string | null;
  cnpjCpf: string;
  email?: string;
  telefone?: string | null;
  cidade?: string | null;
  estado?: string | null;
  accountType: 'PRE_PAID' | 'POST_PAID' | 'TRIAL';
  creditsBalance: number;
  creditLimit: number;
  billingDueDate: number;
  trialExpiresAt?: string | null;
  isUnlimited: boolean;
  allowedProducts: string[];
  customPrices?: Record<string, number> | null;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  isSuperAdmin: boolean;
  companyId: string;
  company: AuthCompany;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string, portal?: 'ADMIN' | 'ASSOCIADO') => Promise<AuthUser>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  login: async () => {
    throw new Error('AuthProvider não inicializado.');
  },
  logout: () => {},
  refreshUser: async () => {},
});

function normalizeUser(raw: any): AuthUser | null {
  if (!raw) return null;
  const isSuperAdmin = Boolean(raw.isSuperAdmin || raw.role === 'SUPER_ADMIN');
  return { ...raw, isSuperAdmin };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('anavel_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/api/auth/me');
      if (data?.success && data.user) {
        const normalized = normalizeUser(data.user);
        setUser(normalized);
        localStorage.setItem('anavel_user', JSON.stringify(normalized));
      } else {
        setUser(null);
      }
    } catch {
      localStorage.removeItem('anavel_token');
      localStorage.removeItem('anavel_user');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string, portal?: 'ADMIN' | 'ASSOCIADO'): Promise<AuthUser> => {
    const { data } = await api.post('/api/auth/login', {
      email,
      password,
      ...(portal ? { portal } : {}),
    });
    if (!data?.success || !data.token) {
      throw new Error(data?.message || 'Não foi possível entrar.');
    }
    const normalized = normalizeUser(data.user);
    if (!normalized) {
      throw new Error('Dados do usuário inválidos.');
    }
    localStorage.setItem('anavel_token', data.token);
    localStorage.setItem('anavel_user', JSON.stringify(normalized));
    setUser(normalized);
    return normalized;
  };

  const logout = () => {
    localStorage.removeItem('anavel_token');
    localStorage.removeItem('anavel_user');
    setUser(null);
    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
