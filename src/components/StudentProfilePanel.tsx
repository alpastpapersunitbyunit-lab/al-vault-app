import React, { useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { STREAMS, type StudentRecord, type TaqStudentStats } from '../types/vault.ts';

interface StudentProfilePanelProps {
  token: string;
  student: StudentRecord;
  stats: TaqStudentStats | null;
}

export function StudentProfilePanel({ token, student, stats }: StudentProfilePanelProps) {
  const [copiedId, setCopiedId] = useState(false);
  const [profilePic, setProfilePic] = useState<string | undefined>(student.profilePicDataUrl);
  const [uploadingPic, setUploadingPic] = useState(false);

  // Password update form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [pwStatus, setPwStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [savingPw, setSavingPw] = useState(false);

  const streamDef = STREAMS.find((s) => s.id === student.stream) || STREAMS[0];

  const handleCopyId = async () => {
    await navigator.clipboard?.writeText(student.studentId).catch(() => undefined);
    setCopiedId(true);
    window.setTimeout(() => setCopiedId(false), 2000);
  };

  const handleAvatarPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        const dataUrl = reader.result;
        setProfilePic(dataUrl);
        setUploadingPic(true);
        try {
          await fetch('/api/student/update-profile', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ profilePicDataUrl: dataUrl }),
          });
        } finally {
          setUploadingPic(false);
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwStatus(null);
    if (!currentPassword || !newPassword) {
      setPwStatus({ type: 'err', text: 'Please fill in all password fields.' });
      return;
    }
    if (newPassword.length < 6) {
      setPwStatus({ type: 'err', text: 'New password must be at least 6 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwStatus({ type: 'err', text: 'New passwords do not match.' });
      return;
    }
    setSavingPw(true);
    try {
      const resp = await fetch('/api/student/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await resp.json()) as { error?: string; message?: string };
      if (!resp.ok) {
        setPwStatus({ type: 'err', text: data.error || 'Could not update password.' });
        return;
      }
      setPwStatus({ type: 'ok', text: data.message || 'Password updated successfully.' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch {
      setPwStatus({ type: 'err', text: 'Network error updating password.' });
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400">
          <UserCheck className="h-3.5 w-3.5" />
          <span>Verified Student Profile</span>
        </div>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          My Profile
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Identity fields are locked for security. You may update your profile photo or App Password anytime below.
        </p>
      </div>

      {/* Avatar & Info Header Card */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
        <div className="flex items-center gap-4">
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-blue-500/50 bg-blue-600/10 flex items-center justify-center text-lg font-bold text-blue-600 dark:text-blue-400">
            {profilePic ? (
              <img src={profilePic} alt="Student avatar" className="h-full w-full object-cover" />
            ) : (
              student.fullName.charAt(0).toUpperCase()
            )}
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">{student.fullName}</h2>
            <p className="text-xs text-slate-500">{student.schoolName || 'School not specified'} · {student.examYear || '2027 A/L'}</p>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline">
              <span>{uploadingPic ? 'Updating photo...' : 'Change Profile Picture'}</span>
              <input type="file" accept="image/*" onChange={handleAvatarPick} className="hidden" />
            </label>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleCopyId()}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-800 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-slate-700 whitespace-nowrap"
        >
          {copiedId ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
          <span>{copiedId ? 'Copied ID' : student.studentId}</span>
        </button>
      </div>

      {/* Personal TAQ Progress Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
          <p className="text-xs text-slate-500">Questions Attempted</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
            {stats?.totalAttempted ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
          <p className="text-xs text-slate-500">Correct Answers</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {stats?.totalCorrect ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
          <p className="text-xs text-slate-500">Accuracy Rate</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-blue-600 dark:text-blue-400">
            {stats?.accuracy ?? 0}%
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
          <p className="text-xs text-slate-500">Current Rank</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-amber-500">
            #{stats?.rank ?? '—'}
          </p>
        </div>
      </div>

      {/* Registered Details Card (Read-Only) */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Registered Identity &amp; Stream Details
          </h2>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
            <Lock className="h-3 w-3" />
            <span>Read-Only</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-[11px] font-medium text-slate-400">Full Name</p>
            <p className="mt-0.5 font-semibold text-slate-900 dark:text-white">{student.fullName}</p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-400">NIC Number</p>
            <p className="mt-0.5 font-mono-tabular font-semibold text-slate-900 dark:text-white">
              {student.nic}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-400">School Name</p>
            <p className="mt-0.5 font-semibold text-slate-900 dark:text-white">{student.schoolName || '—'}</p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-400">District &amp; Exam Year</p>
            <p className="mt-0.5 font-medium text-slate-900 dark:text-white">{student.district || '—'} · {student.examYear || '—'}</p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-[11px] font-medium text-slate-400">Home Address</p>
            <p className="mt-0.5 font-medium text-slate-800 dark:text-slate-200">{student.address}</p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-400">WhatsApp Number</p>
            <p className="mt-0.5 font-mono-tabular text-slate-800 dark:text-slate-200">
              {student.whatsapp}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-400">Mobile Number</p>
            <p className="mt-0.5 font-mono-tabular text-slate-800 dark:text-slate-200">
              {student.mobile}
            </p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-[11px] font-medium text-slate-400">Email Address</p>
            <p className="mt-0.5 text-slate-800 dark:text-slate-200">{student.email}</p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-400">Registered A/L Stream &amp; Medium</p>
            <p className="mt-0.5 font-semibold text-emerald-600 dark:text-emerald-400">
              {streamDef.name} ({student.medium || 'Sinhala'})
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-400">3 Selected Subjects</p>
            <p className="mt-0.5 font-medium text-slate-900 dark:text-white">
              {student.subjects.join(', ')}
            </p>
          </div>
        </div>
      </div>

      {/* Update App Password Form */}
      <form
        onSubmit={handleChangePassword}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Update App Password
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Keep your account secure with a strong custom password (min. 6 characters).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowPw((v) => !v)}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            aria-label={showPw ? 'Hide passwords' : 'Show passwords'}
          >
            {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        {pwStatus && (
          <div
            className={`rounded-xl border p-3 text-xs font-medium ${
              pwStatus.type === 'ok'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300'
            }`}
          >
            {pwStatus.text}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type={showPw ? 'text' : 'password'}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current Password"
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
          />
          <input
            type={showPw ? 'text' : 'password'}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New Password"
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
          />
          <input
            type={showPw ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm New Password"
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
          />
        </div>

        <button
          type="submit"
          disabled={savingPw}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
        >
          <ShieldCheck className="h-4 w-4" />
          <span>{savingPw ? 'Updating...' : 'Update Password'}</span>
        </button>
      </form>
    </div>
  );
}
