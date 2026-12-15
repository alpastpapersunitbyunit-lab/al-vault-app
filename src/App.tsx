import { useEffect, useRef, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { AuthPortal } from './components/AuthPortal.tsx';
import { StudentWorkspace } from './components/StudentWorkspace.tsx';
import { OwnerPortalApp } from './components/OwnerPortalApp.tsx';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton.tsx';
import { VpnBlockedScreen } from './components/VpnBlockedScreen.tsx';
import { checkVpnOrProxy, type VpnCheckResult } from './lib/deviceSecurity.ts';
import { LanguageSwitcher } from './lib/i18n.tsx';
import type { AuthSession } from './types/vault.ts';

const STUDENT_SESSION_KEY = 'lanka_al_vault_session';
const THEME_KEY = 'lanka_al_vault_theme';

function isOwnerRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  return (
    hash === '#/owner-portal' ||
    hash.startsWith('#/owner-portal/') ||
    params.get('portal') === 'owner'
  );
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'light') return false;
      return true;
    } catch {
      return true;
    }
  });

  const [ownerMode, setOwnerMode] = useState<boolean>(() => isOwnerRoute());
  const [vpnState, setVpnState] = useState<VpnCheckResult>({ blocked: false });
  const [vpnChecking, setVpnChecking] = useState(false);

  const runVpnCheck = async () => {
    setVpnChecking(true);
    try {
      const res = await checkVpnOrProxy();
      setVpnState(res);
    } finally {
      setVpnChecking(false);
    }
  };

  useEffect(() => {
    if (!ownerMode) {
      void runVpnCheck();
    }
  }, [ownerMode]);

  const [session, setSession] = useState<AuthSession | null>(() => {
    try {
      const raw = localStorage.getItem(STUDENT_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AuthSession;
      return parsed.role === 'student' ? parsed : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    const syncRoute = () => setOwnerMode(isOwnerRoute());
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  const handleStudentLogin = (nextSession: AuthSession) => {
    if (nextSession.role !== 'student') return;
    setSession(nextSession);
    try {
      localStorage.setItem(STUDENT_SESSION_KEY, JSON.stringify(nextSession));
    } catch {
      // Ignore storage errors
    }
  };

  const handleStudentLogout = () => {
    setSession(null);
    try {
      localStorage.removeItem(STUDENT_SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const logoTapsRef = useRef<number[]>([]);

  const handleHiddenLogoTap = () => {
    const now = Date.now();
    const recent = logoTapsRef.current.filter((t) => now - t < 3000);
    recent.push(now);
    logoTapsRef.current = recent;
    if (recent.length >= 5) {
      logoTapsRef.current = [];
      window.location.hash = '#/owner-portal';
      setOwnerMode(true);
    }
  };

  const toggleDarkMode = () => setDarkMode((prev) => !prev);

  // Completely standalone Owner Admin App (exempt from Anti-VPN Guard)
  if (ownerMode) {
    return (
      <>
        <OwnerPortalApp darkMode={darkMode} onToggleDarkMode={toggleDarkMode} />
        <OfflineBanner />
      </>
    );
  }

  // Strict Anti-VPN Guard for Students
  if (vpnState.blocked) {
    return (
      <VpnBlockedScreen
        reason={vpnState.reason}
        ip={vpnState.ip}
        country={vpnState.country}
        checking={vpnChecking}
        onRecheck={() => void runVpnCheck()}
      />
    );
  }

  // Pure Student App (zero admin/owner elements anywhere)
  return (
    <>
      {!session && (
        <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100">
          <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#090D16]/90 backdrop-blur-md">
            <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
              <span
                onClick={handleHiddenLogoTap}
                className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 select-none"
              >
                Lanka A/L Vault
              </span>

              <div className="flex items-center gap-2 shrink-0">
                <LanguageSwitcher />
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  aria-label="Toggle dark/light mode"
                >
                  {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>
                <PWAInstallButton />
              </div>
            </div>
          </header>

          <AuthPortal onLoginSuccess={handleStudentLogin} />
        </div>
      )}

      {session?.role === 'student' && (
        <StudentWorkspace
          session={session}
          darkMode={darkMode}
          onToggleDarkMode={toggleDarkMode}
          onLogout={handleStudentLogout}
        />
      )}

      <OfflineBanner />
    </>
  );
}
