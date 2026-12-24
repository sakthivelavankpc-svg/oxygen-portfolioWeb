import React, { useState } from 'react';
import { Lock, Mail, User, ShieldCheck, ArrowRight, Sparkles, Wand2, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const AuthScreen: React.FC = () => {
  const {
    signIn,
    signUp,
    resetPassword,
    sendMagicLink,
    updatePassword,
    clearPasswordRecovery,
    enterDemoMode,
    isSupabaseReady,
    isPasswordRecovery,
  } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup' | 'reset' | 'magic'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match. Please re-enter.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await updatePassword(newPassword);
      if (res.error) setError(res.error);
      else setInfo('Password updated! Opening your Oxygen Portfolio...');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const res = await signIn(email.trim(), password);
        if (res.error) setError(res.error);
      } else if (mode === 'signup') {
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          return;
        }
        const res = await signUp(email.trim(), password, fullName.trim());
        if (res.error) {
          setError(res.error);
        } else {
          setInfo(
            'Account created! If email confirmation is enabled in Supabase, please check your inbox and then sign in.'
          );
          setMode('login');
        }
      } else if (mode === 'magic') {
        const res = await sendMagicLink(email.trim());
        if (res.error) setError(res.error);
        else {
          setInfo(
            '1-Click Sign-In link sent! Open your email inbox and click the link to sign in without typing a password.'
          );
        }
      } else {
        const res = await resetPassword(email.trim());
        if (res.error) setError(res.error);
        else {
          setInfo(
            'Password reset link sent! Open your email inbox and click the link to set a new password.'
          );
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Dedicated "Set New Password" screen when user clicks the Email Reset Link
  if (isPasswordRecovery) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-blue-50 via-white to-slate-100 p-4">
        <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
          <div className="oxygen-hero-card px-6 py-7 text-white">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 text-xl font-extrabold backdrop-blur-sm">
                <KeyRound className="h-6 w-6 text-yellow-300" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">Set New Password</h1>
                <p className="text-xs text-blue-100">Oxygen Portfolio Account Recovery</p>
              </div>
            </div>
          </div>

          <form onSubmit={handleRecoverySubmit} className="space-y-4 p-6">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                New Password (min 6 characters)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </div>
            )}
            {info && (
              <div className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                {info}
              </div>
            )}

            <button type="submit" disabled={submitting} className="btn-orange w-full py-3">
              {submitting ? 'Updating...' : 'Save New Password & Continue'}
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={clearPasswordRecovery}
              className="w-full text-center text-xs font-medium text-slate-500 hover:underline"
            >
              Skip for now &amp; open dashboard
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-blue-50 via-white to-slate-100 p-4">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
        <div className="oxygen-hero-card px-6 py-7 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 text-xl font-extrabold backdrop-blur-sm">
              O<span className="text-orange-400">₂</span>
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Oxygen Portfolio</h1>
              <p className="text-xs text-blue-100">
                Personal Portfolio, Bank Accounts &amp; Oxygen Reserve
              </p>
            </div>
          </div>
        </div>

        <div className="p-6">
          {!isSupabaseReady && (
            <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
              <strong>Supabase Cloud Not Connected Yet:</strong> You can explore the full
              application right now in <strong>Local Demo Mode</strong>, or connect your free
              Supabase project in GitHub Secrets to enable secure multi-device cloud sync.
            </div>
          )}

          {isSupabaseReady && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex rounded-xl bg-slate-100 p-1 text-sm font-medium">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                    setInfo(null);
                  }}
                  className={`flex-1 rounded-lg py-2 transition ${
                    mode === 'login' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                    setInfo(null);
                  }}
                  className={`flex-1 rounded-lg py-2 transition ${
                    mode === 'signup' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Create Account
                </button>
              </div>

              {mode === 'signup' && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your name"
                      className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              {(mode === 'login' || mode === 'signup') && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {error && (
                <div className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}
              {info && (
                <div className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                  {info}
                </div>
              )}

              <button type="submit" disabled={submitting} className="btn-orange w-full py-3">
                {submitting
                  ? 'Please wait...'
                  : mode === 'login'
                    ? 'Sign In Securely'
                    : mode === 'signup'
                      ? 'Create Free Account'
                      : mode === 'magic'
                        ? 'Send 1-Click Email Login Link'
                        : 'Send Password Reset Link'}
                <ArrowRight className="h-4 w-4" />
              </button>

              {mode === 'login' && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setError(null);
                      setInfo(null);
                    }}
                    className="font-medium text-blue-700 hover:underline"
                  >
                    Forgot password? Reset via Email
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('magic');
                      setError(null);
                      setInfo(null);
                    }}
                    className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    Sign in via Email Link
                  </button>
                </div>
              )}

              {(mode === 'reset' || mode === 'magic') && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                    setInfo(null);
                  }}
                  className="w-full text-center text-xs font-medium text-blue-700 hover:underline"
                >
                  Back to Password Sign In
                </button>
              )}
            </form>
          )}

          <div className="mt-5 border-t border-slate-100 pt-5">
            <button type="button" onClick={enterDemoMode} className="btn-blue w-full py-2.5">
              <Sparkles className="h-4 w-4" />
              Open Interactive Demo Mode (No Login Required)
            </button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Protected by Supabase Row Level Security (RLS)
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
