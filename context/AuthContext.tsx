import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, Team } from '../types';
import { api } from '../services/api';
import { supabase } from '../services/supabase';

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<boolean>;
  register: (name: string, email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  createTeam: (name: string, industry: string, size: string) => Promise<boolean>;
  joinTeam: (inviteCode: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  loading: boolean;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    const currentUser = await api.getCurrentUser();
    setUser(currentUser);
  };

  useEffect(() => {
    const initAuth = async () => {
      const currentUser = await api.getCurrentUser();
      setUser(currentUser);
      setLoading(false);
    };

    initAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session?.user) {
        (async () => {
          const profile = await api.getCurrentUser();
          setUser(profile);
        })();
      } else if (event === 'SIGNED_OUT') {
        setUser(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user?.team_id) return;

    const channel = supabase
      .channel(`profile-${user.id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${user.id}` },
        async (payload) => {
          const updated = payload.new as any;
          setUser(prev => prev ? { ...prev, ...updated } : null);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, user?.team_id]);

  const login = async (email: string, password: string) => {
    const result = await api.login(email, password);
    if (result) {
      setUser(result);
      return true;
    }
    return false;
  };

  const register = async (name: string, email: string, password: string) => {
    const result = await api.register(name, email, password);
    if (result.success && result.user) {
      setUser(result.user);
    }
    return result;
  };

  const createTeam = async (name: string, industry: string, size: string) => {
    if (!user) return false;
    const res = await api.createTeam(user.id, { name, industry, size });
    if (res.success && res.user) {
      setUser(res.user);
      return true;
    }
    return false;
  };

  const joinTeam = async (code: string) => {
    if (!user) return { success: false, error: 'No user' };
    const res = await api.joinTeam(user.id, code);
    if (res.success && res.user) {
      setUser(res.user);
      return res;
    }
    return { success: false, error: res.error };
  };

  const logout = async () => {
    await api.logout();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, register, createTeam, joinTeam, logout, loading, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
