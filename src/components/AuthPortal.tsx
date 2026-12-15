import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Mail,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { detectClientEnvSecrets } from '../lib/envSecrets.ts';
import { getDeviceLabel, getOrCreateDeviceId } from '../lib/deviceSecurity.ts';
import {
  EXAM_YEARS,
  MEDIUMS,
  SRI_LANKA_DISTRICTS,
  STREAMS,
  type AuthSession,
  type Medium,
  type OtpChannel,
  type StreamId,
  type StudentRecord,
} from '../types/vault.ts';

interface AuthPortalProps {
  onLoginSuccess: (session: AuthSession) => void;
}

const HERO_IMAGE = '/src/assets/images/vault_hero_banner_1797225079048.jpg';

export function AuthPortal({ onLoginSuccess }: AuthPortalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');

  // Returning student login state
  const [loginId, setLoginId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);

  // Single-Device Verification & Telegram Approval State
  const [deviceChallenge, setDeviceChallenge] = useState<{
    studentId: string;
    studentName: string;
    email: string;
    boundDeviceLabel: string;
  } | null>(null);
  const [deviceReason, setDeviceReason] = useState('');
  const [deviceReqLoading, setDeviceReqLoading] = useState(false);
  const [pendingRequestId, setPendingRequestId] = useState<string | null>(null);
  const [pendingRequestStatus, setPendingRequestStatus] = useState<'pending' | 'approved' | 'rejected'>('pending');

  // Registration state
  const [regStep, setRegStep] = useState<'form' | 'otp' | 'complete'>('form');
  const [fullName, setFullName] = useState('');
  const [address, setAddress] = useState('');
  const [nic, setNic] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [district, setDistrict] = useState(SRI_LANKA_DISTRICTS[0]);
  const [examYear, setExamYear] = useState('2027 A/L');
  const [medium, setMedium] = useState<Medium>('Sinhala');
  const [profilePicDataUrl, setProfilePicDataUrl] = useState<string | null>(null);
  const [profilePicName, setProfilePicName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showRegPw, setShowRegPw] = useState(false);
  const [stream, setStream] = useState<StreamId>('science');
  const [subjects, setSubjects] = useState<string[]>(['Combined Maths', 'Physics', 'Chemistry']);
  const [regError, setRegError] = useState('');

  const handleProfilePicPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfilePicName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setProfilePicDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  // OTP state
  const [otpChannel, setOtpChannel] = useState<OtpChannel>('email');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpNote, setOtpNote] = useState('');
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [telegramDeepLink, setTelegramDeepLink] = useState<string | null>(null);
  const [otpExpiresAt, setOtpExpiresAt] = useState<number | null>(null);
  const [otpSecondsLeft, setOtpSecondsLeft] = useState<number>(0);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [regLoading, setRegLoading] = useState(false);

  useEffect(() => {
    if (!otpExpiresAt) {
      setOtpSecondsLeft(0);
      return;
    }
    const tick = () => {
      const secs = Math.max(0, Math.floor((otpExpiresAt - Date.now()) / 1000));
      setOtpSecondsLeft(secs);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [otpExpiresAt]);

  // Completed registration screen
  const [createdSession, setCreatedSession] = useState<{
    student: StudentRecord;
    token: string;
    telegramDetail: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const selectedStreamDef = STREAMS.find((s) => s.id === stream) || STREAMS[0];

  const handleStreamSelect = (nextStream: StreamId) => {
    setStream(nextStream);
    const def = STREAMS.find((s) => s.id === nextStream);
    setSubjects(def ? def.subjects.slice(0, 3) : []);
  };

  const toggleSubject = (subj: string) => {
    setSubjects((prev) => {
      if (prev.includes(subj)) {
        return prev.filter((item) => item !== subj);
      }
      if (prev.length >= 3) return prev;
      return [...prev, subj];
    });
  };

  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (!loginId.trim() || !loginPassword) {
      setLoginError('Please enter both your App Student ID and Password.');
      return;
    }
    setLoginLoading(true);
    try {
      const deviceId = getOrCreateDeviceId();
      const deviceLabel = getDeviceLabel();
      const resp = await fetch('/api/auth/student-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: loginId.trim(),
          password: loginPassword,
          deviceId,
          deviceLabel,
        }),
      });
      const data = (await resp.json()) as {
        code?: string;
        error?: string;
        token?: string;
        student?: StudentRecord;
        studentId?: string;
        studentName?: string;
        email?: string;
        boundDeviceLabel?: string;
      };
      if (resp.status === 409 && data.code === 'DEVICE_VERIFICATION_REQUIRED' && data.studentId) {
        setDeviceChallenge({
          studentId: data.studentId,
          studentName: data.studentName || 'Student',
          email: data.email || '',
          boundDeviceLabel: data.boundDeviceLabel || 'Registered Device',
        });
        setPendingRequestId(null);
        setPendingRequestStatus('pending');
        setDeviceReason('');
        return;
      }
      if (!resp.ok || !data.token || !data.student) {
        setLoginError(data.error || 'Login failed. Please verify your Student ID and Password.');
        return;
      }
      onLoginSuccess({ role: 'student', token: data.token, student: data.student });
    } catch {
      setLoginError('Network error. Please check your connection and try again.');
    } finally {
      setLoginLoading(false);
    }
  };

  useEffect(() => {
    if (!pendingRequestId || pendingRequestStatus !== 'pending') return;
    const interval = window.setInterval(async () => {
      try {
        const resp = await fetch(`/api/auth/device-request-status/${pendingRequestId}`);
        if (!resp.ok) return;
        const data = (await resp.json()) as {
          status?: 'pending' | 'approved' | 'rejected';
          token?: string;
          student?: StudentRecord;
        };
        if (data.status === 'approved' && data.token && data.student) {
          setPendingRequestStatus('approved');
          setDeviceChallenge(null);
          setPendingRequestId(null);
          onLoginSuccess({ role: 'student', token: data.token, student: data.student });
        } else if (data.status === 'rejected') {
          setPendingRequestStatus('rejected');
        }
      } catch {
        // Retry next interval
      }
    }, 3000);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingRequestId, pendingRequestStatus]);

  const handleSubmitDeviceReason = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deviceChallenge || !deviceReason.trim()) return;
    setDeviceReqLoading(true);
    setLoginError('');
    try {
      const resp = await fetch('/api/auth/device-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: deviceChallenge.studentId,
          reason: deviceReason.trim(),
          newDeviceId: getOrCreateDeviceId(),
          newDeviceLabel: getDeviceLabel(),
        }),
      });
      const data = (await resp.json()) as { request?: { id: string }; error?: string };
      if (!resp.ok || !data.request?.id) {
        setLoginError(data.error || 'Could not submit device approval request.');
        return;
      }
      setPendingRequestId(data.request.id);
      setPendingRequestStatus('pending');
    } catch {
      setLoginError('Network error sending device approval request.');
    } finally {
      setDeviceReqLoading(false);
    }
  };

  const validateRegistrationStep = () => {
    setRegError('');
    if (
      !fullName.trim() ||
      !address.trim() ||
      !nic.trim() ||
      !whatsapp.trim() ||
      !mobile.trim() ||
      !email.trim() ||
      !schoolName.trim() ||
      !district.trim() ||
      !examYear.trim() ||
      !medium
    ) {
      setRegError('Please complete all mandatory student registration and profile fields.');
      return false;
    }
    if (password.length < 6) {
      setRegError('Your password must be at least 6 characters long.');
      return false;
    }
    if (password !== confirmPassword) {
      setRegError('Passwords do not match. Please re-enter carefully.');
      return false;
    }
    if (subjects.length !== 3) {
      setRegError('Please select exactly 3 A/L subjects matching your stream.');
      return false;
    }
    return true;
  };

  const clientSecrets = detectClientEnvSecrets();
  const effectiveTelegramUrl =
    telegramDeepLink ||
    (clientSecrets.telegramBotUsername ? `https://t.me/${clientSecrets.telegramBotUsername}` : 'https://t.me/LankaALVaultBot');

  const getOtpDestination = (channel: OtpChannel) => {
    if (channel === 'email') return email.trim();
    const cleaned = whatsapp.trim();
    if (cleaned.startsWith('+')) return cleaned;
    return `+94${cleaned.replace(/^0/, '')}`;
  };

  const handleSendOtp = async (overrideChannel?: OtpChannel) => {
    const channelToUse = overrideChannel || otpChannel;
    if (overrideChannel) setOtpChannel(overrideChannel);
    setRegError('');
    setOtpLoading(true);
    try {
      const destination = getOtpDestination(channelToUse);
      const resp = await fetch('/api/auth/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: channelToUse,
          destination,
          studentName: fullName.trim(),
        }),
      });
      const data = (await resp.json()) as {
        error?: string;
        deliveryNote?: string;
        demoCode?: string;
        expiresAt?: number;
        telegramDeepLink?: string | null;
      };
      if (!resp.ok) {
        setRegError(data.error || 'Failed to send OTP.');
        return;
      }
      setOtpSent(true);
      setOtpVerified(false);
      setOtpNote(data.deliveryNote || 'Verification code sent.');
      setDemoCode(data.demoCode || null);
      setTelegramDeepLink(data.telegramDeepLink || null);
      setOtpExpiresAt(data.expiresAt || Date.now() + 5 * 60 * 1000);
      if (data.demoCode) {
        setOtpCode(data.demoCode);
      }
    } catch {
      setRegError('Could not connect to the verification service.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyAndRegister = async () => {
    setRegError('');
    if (otpCode.trim().length !== 6) {
      setRegError('Please enter the 6-digit verification code.');
      return;
    }
    setRegLoading(true);
    try {
      const destination = getOtpDestination(otpChannel);
      if (!otpVerified) {
        const verResp = await fetch('/api/auth/otp/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ destination, code: otpCode.trim() }),
        });
        const verData = (await verResp.json()) as { error?: string; verified?: boolean };
        if (!verResp.ok || !verData.verified) {
          setRegError(verData.error || 'Verification failed.');
          setRegLoading(false);
          return;
        }
        setOtpVerified(true);
      }

      const regResp = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          address,
          nic,
          whatsapp,
          mobile,
          email,
          schoolName,
          district,
          examYear,
          medium,
          profilePicDataUrl: profilePicDataUrl || undefined,
          password,
          stream,
          subjects,
          verifiedDestination: destination,
          verifiedChannel: otpChannel,
          deviceId: getOrCreateDeviceId(),
          deviceLabel: getDeviceLabel(),
        }),
      });
      const regData = (await regResp.json()) as {
        error?: string;
        student?: StudentRecord;
        token?: string;
        telegramAlert?: { detail: string; status: string };
      };
      if (!regResp.ok || !regData.student || !regData.token) {
        setRegError(regData.error || 'Registration failed.');
        return;
      }

      setCreatedSession({
        student: regData.student,
        token: regData.token,
        telegramDetail: regData.telegramAlert?.detail || 'Owner alert recorded.',
      });
      setRegStep('complete');
    } catch {
      setRegError('Network error completing registration.');
    } finally {
      setRegLoading(false);
    }
  };

  const handleCopyStudentId = async () => {
    if (!createdSession) return;
    await navigator.clipboard?.writeText(createdSession.student.studentId).catch(() => undefined);
    setCopiedId(true);
    window.setTimeout(() => setCopiedId(false), 2000);
  };

  if (deviceChallenge) {
    return (
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-amber-500/40 bg-white dark:bg-[#111827] p-7 shadow-xl space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500 shrink-0">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                {pendingRequestId
                  ? pendingRequestStatus === 'rejected'
                    ? 'Request Rejected'
                    : 'Waiting for Owner Approval...'
                  : 'Device Verification Required'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                1 Email = 1 Device Policy · {deviceChallenge.studentId}
              </p>
            </div>
          </div>

          {!pendingRequestId ? (
            <form onSubmit={handleSubmitDeviceReason} className="space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5 text-xs space-y-1 text-slate-600 dark:text-slate-300">
                <p>Account: <strong>{deviceChallenge.studentName}</strong> ({deviceChallenge.email})</p>
                <p>Currently Bound Device: <strong>{deviceChallenge.boundDeviceLabel}</strong></p>
                <p>New Device: <strong>{getDeviceLabel()}</strong></p>
              </div>

              {loginError && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">
                  {loginError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Reason for changing device
                </label>
                <textarea
                  rows={3}
                  required
                  value={deviceReason}
                  onChange={(e) => setDeviceReason(e.target.value)}
                  placeholder="e.g., Changed my phone, lost old browser session..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={deviceReqLoading || !deviceReason.trim()}
                className="w-full rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-60 py-3 text-sm font-semibold text-white"
              >
                {deviceReqLoading ? 'Sending to Owner Telegram...' : 'Request Owner Approval via Telegram'}
              </button>
              <button
                type="button"
                onClick={() => setDeviceChallenge(null)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Cancel &amp; Return to Login
              </button>
            </form>
          ) : (
            <div className="space-y-4 text-center">
              <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-4 text-xs text-blue-700 dark:text-blue-200 leading-relaxed">
                {pendingRequestStatus === 'rejected'
                  ? 'The Owner rejected this new device login request. Please contact the administrator if this was a mistake.'
                  : 'Your request has been sent to the Owner via Telegram and the Owner Dashboard. Keep this screen open — you will enter automatically as soon as it is approved.'}
              </div>
              <button
                type="button"
                onClick={() => {
                  setPendingRequestId(null);
                  setDeviceChallenge(null);
                }}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Back to Login
              </button>
            </div>
          )}
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100">
      <div className="flex-1 mx-auto w-full max-w-6xl px-4 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Visual Sanctuary Panel */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-900 aspect-[16/10] lg:aspect-[4/3]">
            <img
              src={HERO_IMAGE}
              alt="Lanka A/L Vault secure digital study library"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#090D16] via-[#090D16]/45 to-transparent p-6 flex flex-col justify-end">
              <p className="text-xs font-medium text-emerald-400">
                Sri Lankan G.C.E. Advanced Level
              </p>
              <h1 className="mt-1.5 text-2xl lg:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
                One locked vault for your A/L stream.
              </h1>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                Past papers from 2015 to 2026, official marking schemes, unit-wise quizzes, and AI Guru visual diagrams.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Built-in Security Standards
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Strict stream isolation · Dynamic Student ID & NIC watermarks · Anti-copy & tab-switch blur protection · Verified 6-digit OTP enrollment.
            </p>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 sm:p-8 shadow-sm">
            {/* Segmented Mode Switch */}
            {regStep !== 'complete' && (
              <div className="flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-900 p-1 mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setRegError('');
                  }}
                  className={`flex-1 rounded-lg py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                    mode === 'login'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Returning Student Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setLoginError('');
                    setRegStep('form');
                  }}
                  className={`flex-1 rounded-lg py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                    mode === 'register'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  First-Time Registration
                </button>
              </div>
            )}

            {/* RETURNING STUDENT LOGIN */}
            {mode === 'login' && (
              <form onSubmit={handleStudentLogin} className="space-y-5">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    Student Sign In
                  </h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Enter both your App Student ID and your custom password to unlock your stream.
                  </p>
                </div>

                {loginError && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-red-700 dark:text-red-300">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{loginError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    App Student ID Number
                  </label>
                  <input
                    type="text"
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value.toUpperCase())}
                    placeholder="e.g., LAV-2027-1001"
                    autoComplete="username"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-4 py-3 text-sm font-mono-tabular text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Custom Password
                  </label>
                  <div className="relative">
                    <input
                      type={showLoginPw ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-4 py-3 pr-11 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPw((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      aria-label={showLoginPw ? 'Hide password' : 'Show password'}
                    >
                      {showLoginPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(true)}
                    className="font-medium text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Forgot Student ID?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loginLoading}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60 transition-colors"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>{loginLoading ? 'Verifying credentials...' : 'Unlock My A/L Vault'}</span>
                </button>
              </form>
            )}

            {/* FIRST-TIME REGISTRATION: STEP A */}
            {mode === 'register' && regStep === 'form' && (
              <div className="space-y-5">
                <div>
                  <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                    Step 1 of 2 · Student Enrollment
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                    Create Your Locked Student Account
                  </h2>
                </div>

                {regError && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-red-700 dark:text-red-300">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{regError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Kavindu Madushan Perera"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      School Name *
                    </label>
                    <input
                      type="text"
                      value={schoolName}
                      onChange={(e) => setSchoolName(e.target.value)}
                      placeholder="e.g., Royal College Colombo"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      District (Sri Lanka) *
                    </label>
                    <select
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                    >
                      {SRI_LANKA_DISTRICTS.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      A/L Exam Year *
                    </label>
                    <select
                      value={examYear}
                      onChange={(e) => setExamYear(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm font-mono-tabular text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                    >
                      {EXAM_YEARS.map((y) => (
                        <option key={y} value={`${y} A/L`}>{y} A/L</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Preferred Medium *
                    </label>
                    <select
                      value={medium}
                      onChange={(e) => setMedium(e.target.value as Medium)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                    >
                      {MEDIUMS.map((m) => (
                        <option key={m} value={m}>{m} Medium</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      NIC Number *
                    </label>
                    <input
                      type="text"
                      value={nic}
                      onChange={(e) => setNic(e.target.value)}
                      placeholder="2007XXXXXXXX or 99XXXXXXXV"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm font-mono-tabular text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Home Address *
                    </label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Street, Town"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@example.lk"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      WhatsApp Number *
                    </label>
                    <div className="flex rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 overflow-hidden focus-within:border-blue-500">
                      <span className="inline-flex items-center px-3 text-xs font-mono-tabular font-semibold text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/70">
                        +94
                      </span>
                      <input
                        type="tel"
                        value={whatsapp}
                        onChange={(e) => setWhatsapp(e.target.value)}
                        placeholder="77XXXXXXX"
                        className="w-full bg-transparent px-3 py-2.5 text-sm font-mono-tabular text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Mobile Phone Number *
                    </label>
                    <input
                      type="tel"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="071XXXXXXX"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm font-mono-tabular text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2 flex items-center gap-4 py-1">
                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                      {profilePicDataUrl ? (
                        <img src={profilePicDataUrl} alt="Avatar preview" className="h-full w-full object-cover" />
                      ) : (
                        <span className="text-xs font-bold text-slate-400">Photo</span>
                      )}
                    </div>
                    <div className="flex-1 space-y-1">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Profile Picture (Optional)
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
                        <span>{profilePicName ? 'Change Photo' : 'Upload JPG / PNG Photo'}</span>
                        <input type="file" accept="image/*" onChange={handleProfilePicPick} className="hidden" />
                      </label>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Create App Password *
                    </label>
                    <div className="relative">
                      <input
                        type={showRegPw ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Min. 6 characters"
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 pr-10 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPw((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        aria-label={showRegPw ? 'Hide password' : 'Show password'}
                      >
                        {showRegPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Confirm Password *
                    </label>
                    <input
                      type={showRegPw ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Stream Selection */}
                <div className="pt-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Select Your A/L Stream (Permanently Locked After Registration) *
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {STREAMS.map((st) => {
                      const active = st.id === stream;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => handleStreamSelect(st.id)}
                          className={`text-left rounded-xl border p-3.5 transition-all ${
                            active
                              ? 'border-blue-500 bg-blue-600/10 ring-1 ring-blue-500'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 hover:border-slate-400 dark:hover:border-slate-600'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900 dark:text-white">
                              {st.name}
                            </span>
                            {active && <CheckCircle2 className="h-4 w-4 text-blue-500 shrink-0" />}
                          </div>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {st.sinhalaName}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Exact 3 Subjects Selection */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Select Exactly 3 Subjects *
                    </label>
                    <span className={`text-xs font-mono-tabular font-semibold ${subjects.length === 3 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                      {subjects.length} / 3 selected
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {selectedStreamDef.subjects.map((subj) => {
                      const checked = subjects.includes(subj);
                      const disabled = !checked && subjects.length >= 3;
                      return (
                        <button
                          key={subj}
                          type="button"
                          disabled={disabled}
                          onClick={() => toggleSubject(subj)}
                          className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors ${
                            checked
                              ? 'border-emerald-500 bg-emerald-500/10 text-slate-900 dark:text-white font-medium'
                              : disabled
                              ? 'border-slate-200 dark:border-slate-800/60 bg-slate-100/50 dark:bg-slate-900/30 text-slate-400 cursor-not-allowed'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                          }`}
                        >
                          <span
                            className={`flex h-4 w-4 items-center justify-center rounded border ${
                              checked
                                ? 'border-emerald-500 bg-emerald-500 text-white'
                                : 'border-slate-400 dark:border-slate-600'
                            }`}
                          >
                            {checked && <Check className="h-3 w-3" />}
                          </span>
                          <span>{subj}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (validateRegistrationStep()) {
                      setRegStep('otp');
                      setOtpChannel('email');
                      setOtpCode('');
                      setOtpNote('');
                      setDemoCode(null);
                      void handleSendOtp('email');
                    }
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
                >
                  <span>Register &amp; Send Email OTP</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* FIRST-TIME REGISTRATION: STEP B (3-Tier OTP) */}
            {mode === 'register' && regStep === 'otp' && (
              <div className="space-y-5">
                <button
                  type="button"
                  onClick={() => setRegStep('form')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to details</span>
                </button>

                <div>
                  <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    Step 2 of 2 · Identity Verification
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                    Verify Your Email With a 6-Digit Code
                  </h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    A 6-digit code is sent automatically to your email via EmailJS, or verify via the Owner’s Official Telegram Bot.
                  </p>
                </div>

                {regError && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-red-700 dark:text-red-300">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{regError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    { id: 'email' as OtpChannel, label: 'Email OTP', sub: 'Primary · Sent Automatically', icon: Mail },
                    { id: 'telegram' as OtpChannel, label: 'Telegram Bot', sub: 'Alternative Verification', icon: Send },
                  ].map((ch) => {
                    const Icon = ch.icon;
                    const active = otpChannel === ch.id;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => {
                          setOtpChannel(ch.id);
                          setOtpSent(false);
                          setOtpNote('');
                          setDemoCode(null);
                        }}
                        className={`flex flex-col items-start gap-1 rounded-xl border p-3.5 transition-colors ${
                          active
                            ? 'border-blue-500 bg-blue-600/10 text-slate-900 dark:text-white'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-slate-600 dark:text-slate-400 hover:border-slate-400'
                        }`}
                      >
                        <Icon className={`h-4 w-4 ${active ? 'text-blue-500' : ''}`} />
                        <span className="text-sm font-semibold">{ch.label}</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">{ch.sub}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4">
                  <div className="text-sm space-y-0.5">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">
                        {otpChannel === 'email' ? 'Email: ' : 'Telegram Contact: '}
                      </span>
                      <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                        {getOtpDestination(otpChannel)}
                      </span>
                    </div>
                    {otpSent && (
                      <p className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                        Code expires in:{' '}
                        <span className={otpSecondsLeft > 30 ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-red-500 font-semibold'}>
                          {String(Math.floor(otpSecondsLeft / 60)).padStart(2, '0')}:
                          {String(otpSecondsLeft % 60).padStart(2, '0')}
                        </span>
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleSendOtp(otpChannel)}
                      disabled={otpLoading}
                      className="rounded-lg bg-slate-900 dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-60 whitespace-nowrap"
                    >
                      {otpLoading ? 'Sending...' : otpSent ? 'Resend OTP' : otpChannel === 'email' ? 'Send Email OTP' : 'Generate Telegram OTP'}
                    </button>
                    {effectiveTelegramUrl ? (
                      <a
                        href={effectiveTelegramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          if (otpChannel !== 'telegram') {
                            void handleSendOtp('telegram');
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Verify via Official Telegram Bot</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleSendOtp('telegram')}
                        disabled={otpLoading}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-600/10 px-3.5 py-2 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-600/20 disabled:opacity-60 whitespace-nowrap"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Verify via Official Telegram Bot</span>
                      </button>
                    )}
                  </div>
                </div>

                {otpNote && (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-800 dark:text-emerald-200 space-y-2">
                    <p>{otpNote}</p>
                    {demoCode && (
                      <p className="font-mono-tabular text-xs font-semibold">
                        Demo OTP Preview: {demoCode}
                      </p>
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Enter 6-Digit Verification Code
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-4 py-3 text-center font-mono-tabular text-xl tracking-[0.45em] text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleVerifyAndRegister}
                  disabled={!otpSent || regLoading}
                  className="w-full rounded-xl bg-emerald-600 py-3.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors"
                >
                  {regLoading ? 'Creating Account & Generating ID...' : 'Verify OTP & Generate My Student ID'}
                </button>
              </div>
            )}

            {/* REGISTRATION COMPLETE — SAVE STUDENT ID */}
            {mode === 'register' && regStep === 'complete' && createdSession && (
              <div className="text-center space-y-5 py-4">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-500">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                    Registration Complete — Save Your Student ID
                  </h2>
                  <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                    You will need this unique ID together with your password every time you sign in.
                  </p>
                </div>

                <div className="rounded-2xl border border-blue-500/30 bg-blue-600/8 p-6">
                  <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                    Your App Student ID Number
                  </p>
                  <div className="mt-2 font-mono-tabular text-3xl sm:text-4xl font-bold tracking-wider text-slate-900 dark:text-white">
                    {createdSession.student.studentId}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyStudentId}
                    className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-slate-700"
                  >
                    {copiedId ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedId ? 'Student ID Copied' : 'Copy Student ID'}</span>
                  </button>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4 text-left text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  <p><strong className="text-slate-900 dark:text-white">Locked Stream:</strong> {createdSession.student.stream.toUpperCase()}</p>
                  <p><strong className="text-slate-900 dark:text-white">Locked Subjects:</strong> {createdSession.student.subjects.join(', ')}</p>
                  <p><strong className="text-slate-900 dark:text-white">Telegram Owner Alert:</strong> {createdSession.telegramDetail}</p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onLoginSuccess({
                      role: 'student',
                      token: createdSession.token,
                      student: createdSession.student,
                    })
                  }
                  className="w-full rounded-xl bg-blue-600 py-3.5 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
                >
                  Enter My Locked A/L Vault
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Pure Student Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800/80 py-5 px-4">
        <div className="mx-auto max-w-6xl flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
          <span>Lanka A/L Vault · Stream-Locked G.C.E. A/L Study Platform</span>
        </div>
      </footer>

      {/* Forgot Student ID Modal */}
      {showForgotModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Forgot Your Student ID?
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Check the welcome confirmation screenshot you saved after registering, or contact your administrator with your NIC number to look up your <span className="font-mono-tabular font-semibold">LAV-2027-XXXX</span> ID.
            </p>
            <button
              type="button"
              onClick={() => setShowForgotModal(false)}
              className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-500"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
