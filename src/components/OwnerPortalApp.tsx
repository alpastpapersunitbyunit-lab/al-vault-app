import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Lock, Moon, ShieldCheck, Sun } from 'lucide-react';
import { OwnerDashboard } from './OwnerDashboard.tsx';
import { StudentWorkspace } from './StudentWorkspace.tsx';
import { LanguageSwitcher, useLanguage } from '../lib/i18n.tsx';
import type { AuthSession } from '../types/vault.ts';

const OWNER_SESSION_KEY = 'lanka_al_vault_owner_session';

interface OwnerPortalAppProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export function OwnerPortalApp({ darkMode, onToggleDarkMode }: OwnerPortalAppProps) {
  const { t } = useLanguage();
  const [ownerSession, setOwnerSession] = useState<AuthSession | null>(() => {
    try {
      const raw = localStorage.getItem(OWNER_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AuthSession;
      return parsed.role === 'owner' && parsed.token ? parsed : null;
    } catch {
      return null;
    }
  });
  const [previewSession, setPreviewSession] = useState<AuthSession | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleOwnerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const resp = await fetch('/api/auth/owner-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = (await resp.json()) as {
        error?: string;
        token?: string;
        ownerUsername?: string;
      };
      if (!resp.ok || !data.token) {
        setError(data.error || 'Access denied. Invalid Owner credentials.');
        return;
      }
      const next: AuthSession = {
        role: 'owner',
        token: data.token,
        ownerUsername: data.ownerUsername || username.trim(),
      };
      setOwnerSession(next);
      try {
        localStorage.setItem(OWNER_SESSION_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      setUsername('');
      setPassword('');
    } catch {
      setError('Network error authenticating Owner Control Center.');
    } finally {
      setLoading(false);
    }
  };

  const handleOwnerLogout = () => {
    setPreviewSession(null);
    setOwnerSession(null);
    try {
      localStorage.removeItem(OWNER_SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const handlePreviewStudentApp = async () => {
    if (!ownerSession || previewLoading) return;
    setPreviewLoading(true);
    try {
      const resp = await fetch('/api/owner/preview-student-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerSession.token}`,
        },
      });
      const data = (await resp.json()) as {
        token?: string;
        student?: AuthSession['student'];
        previewFromOwner?: boolean;
      };
      if (resp.ok && data.token && data.student) {
        setPreviewSession({
          role: 'student',
          token: data.token,
          student: data.student,
          previewFromOwner: true,
        });
      }
    } catch {
      // Leave owner dashboard intact if network fails
    } finally {
      setPreviewLoading(false);
    }
  };

  if (ownerSession && previewSession) {
    return (
      <div className="min-h-screen flex flex-col">
        <div className="sticky top-0 z-[60] flex items-center justify-between gap-2 bg-amber-500 text-slate-950 px-3 sm:px-6 py-2 shadow-md border-b border-amber-400">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span className="text-[11px] sm:text-xs font-bold truncate">
              Admin / Owner Preview · All Streams Unlocked
            </span>
          </div>
          <button
            type="button"
            onClick={() => setPreviewSession(null)}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-950 hover:bg-slate-800 text-amber-300 font-bold text-[11px] px-3 py-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{t('backToOwner')}</span>
          </button>
        </div>
        <div className="flex-1 min-w-0">
          <StudentWorkspace
            session={previewSession}
            darkMode={darkMode}
            onToggleDarkMode={onToggleDarkMode}
            onLogout={() => setPreviewSession(null)}
          />
        </div>
      </div>
    );
  }

  if (ownerSession) {
    return (
      <OwnerDashboard
        session={ownerSession}
        darkMode={darkMode}
        onToggleDarkMode={onToggleDarkMode}
        onLogout={handleOwnerLogout}
        onPreviewStudentApp={handlePreviewStudentApp}
        previewLoading={previewLoading}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#0E1421]/90 backdrop-blur-md">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="h-5 w-5 text-amber-500 shrink-0" />
            <span className="font-display text-sm sm:text-base font-bold tracking-tight truncate">
              Lanka A/L Vault — Owner Control Center
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <LanguageSwitcher />
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-7 sm:p-8 shadow-xl space-y-6">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500 shrink-0">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                Administrator Sign In
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Private Owner Control Center · Authorized Access Only
              </p>
            </div>
          </div>

          <form onSubmit={handleOwnerLogin} className="space-y-4">
            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Owner Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter owner username"
                autoComplete="username"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Owner Password
              </label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter owner password"
                  autoComplete="current-password"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 pr-10 text-sm text-slate-900 dark:text-white focus:border-amber-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-amber-600 py-3 text-sm font-semibold text-white hover:bg-amber-500 disabled:opacity-60 transition-colors"
            >
              {loading ? 'Authenticating...' : 'Enter Owner Control Center'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
