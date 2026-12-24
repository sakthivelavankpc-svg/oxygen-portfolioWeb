import React, { createContext, useContext, useEffect, useState } from 'react';
import { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface AuthContextValue {
  user: User | null;
  isDemoMode: boolean;
  isSupabaseReady: boolean;
  isPasswordRecovery: boolean;
  loading: boolean;
  displayName: string;
  userEmail: string;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: string | null }>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  sendMagicLink: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (newPassword: string) => Promise<{ error: string | null }>;
  updateEmail: (newEmail: string) => Promise<{ error: string | null }>;
  clearPasswordRecovery: () => void;
  signOut: () => Promise<void>;
  enterDemoMode: () => void;
  exitDemoMode: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const DEMO_FLAG_KEY = 'oxygen_portfolio_demo_mode_v1';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    if (!isSupabaseConfigured) return true;
    return localStorage.getItem(DEMO_FLAG_KEY) === 'true';
  });
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setUser(data.session?.user ?? null);
        if (data.session?.user) {
          setIsDemoMode(false);
          localStorage.removeItem(DEMO_FLAG_KEY);
        }
        setLoading(false);
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      }
      setUser(session?.user ?? null);
      if (session?.user) {
        setIsDemoMode(false);
        localStorage.removeItem(DEMO_FLAG_KEY);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    if (!supabase) return { error: 'Supabase is not configured yet.' };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? error.message : null };
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    if (!supabase) return { error: 'Supabase is not configured yet.' };
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    return { error: error ? error.message : null };
  };

  const resetPassword = async (email: string) => {
    if (!supabase) return { error: 'Supabase is not configured yet.' };
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + window.location.pathname,
    });
    return { error: error ? error.message : null };
  };

  const sendMagicLink = async (email: string) => {
    if (!supabase) return { error: 'Supabase is not configured yet.' };
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: window.location.origin + window.location.pathname,
      },
    });
    return { error: error ? error.message : null };
  };

  const updatePassword = async (newPassword: string) => {
    if (!supabase) return { error: 'Supabase is not configured yet.' };
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (!error) {
      setIsPasswordRecovery(false);
    }
    return { error: error ? error.message : null };
  };

  const updateEmail = async (newEmail: string) => {
    if (!supabase) return { error: 'Supabase is not configured yet.' };
    const { error } = await supabase.auth.updateUser({ email: newEmail });
    return { error: error ? error.message : null };
  };

  const clearPasswordRecovery = () => setIsPasswordRecovery(false);

  const signOut = async () => {
    if (supabase && user) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setIsPasswordRecovery(false);
    setIsDemoMode(false);
    localStorage.removeItem(DEMO_FLAG_KEY);
  };

  const enterDemoMode = () => {
    localStorage.setItem(DEMO_FLAG_KEY, 'true');
    setIsDemoMode(true);
  };

  const exitDemoMode = () => {
    localStorage.removeItem(DEMO_FLAG_KEY);
    setIsDemoMode(false);
  };

  const displayName = user
    ? String(user.user_metadata?.full_name || user.email?.split('@')[0] || 'Investor')
    : 'Demo Investor';

  const userEmail = user?.email || 'Local Demo Mode (Not synced to cloud)';

  return (
    <AuthContext.Provider
      value={{
        user,
        isDemoMode,
        isSupabaseReady: isSupabaseConfigured,
        isPasswordRecovery,
        loading,
        displayName,
        userEmail,
        signIn,
        signUp,
        resetPassword,
        sendMagicLink,
        updatePassword,
        updateEmail,
        clearPasswordRecovery,
        signOut,
        enterDemoMode,
        exitDemoMode,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
