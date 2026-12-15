import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  FileText,
  Home,
  Layers,
  Lock,
  LogOut,
  Moon,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Trophy,
  User,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { ExamCountdown } from './ExamCountdown.tsx';
import { SecurePaperViewer } from './SecurePaperViewer.tsx';
import { AiGuruPanel } from './AiGuruPanel.tsx';
import { TaqPracticePanel } from './TaqPracticePanel.tsx';
import { LeaderboardPanel } from './LeaderboardPanel.tsx';
import { StudentProfilePanel } from './StudentProfilePanel.tsx';
import { UnitWisePastPapersPanel } from './UnitWisePastPapersPanel.tsx';
import { ShortNotesPanel } from './ShortNotesPanel.tsx';
import { BiologyResourceBooksPanel } from './BiologyResourceBooksPanel.tsx';
import { FullPapersLibraryPanel } from './FullPapersLibraryPanel.tsx';
import { LanguageSwitcher, useLanguage } from '../lib/i18n.tsx';
import { useContentProtection } from '../hooks/useContentProtection.ts';
import {
  EXAM_YEARS,
  MEDIUMS,
  STREAMS,
  type AiTutorResponse,
  type AuthSession,
  type PaperCategory,
  type PaperRecord,
  type QuestionRecord,
  type StudentRecord,
  type TaqStudentStats,
} from '../types/vault.ts';

type WorkspaceTab = 'home' | 'papers' | 'taq' | 'notes' | 'resources' | 'leaderboard' | 'ai' | 'profile';

interface StudentWorkspaceProps {
  session: AuthSession;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onLogout: () => void;
}

const NATURE_WALLPAPERS = [
  'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1920&q=80',
  'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1920&q=80',
  'https://images.unsplash.com/photo-1511497584788-87676110230f?auto=format&fit=crop&w=1920&q=80',
  'https://images.unsplash.com/photo-1434725039720-aaad6dd32dfe?auto=format&fit=crop&w=1920&q=80',
  'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1920&q=80',
  'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1920&q=80',
  'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1920&q=80',
  'https://images.unsplash.com/photo-1426604966848-d7adacbd02bff?auto=format&fit=crop&w=1920&q=80',
];

export function StudentWorkspace({
  session,
  darkMode,
  onToggleDarkMode,
  onLogout,
}: StudentWorkspaceProps) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<WorkspaceTab>('home');
  const [student, setStudent] = useState<StudentRecord | undefined>(session.student);
  const [papers, setPapers] = useState<PaperRecord[]>([]);
  const [questions, setQuestions] = useState<QuestionRecord[]>([]);
  const [taqStats, setTaqStats] = useState<TaqStudentStats | null>(null);
  const [answeredMap, setAnsweredMap] = useState<
    Record<string, { selectedOptionIndex: number; isCorrect: boolean }>
  >({});
  const [syllabusUnits, setSyllabusUnits] = useState<Record<string, string[]>>({});
  const [unitLocks, setUnitLocks] = useState<Record<string, boolean>>({});
  const [examTargetDate, setExamTargetDate] = useState('2027-08-03T08:30:00+05:30');
  const [ownerStreamFilter, setOwnerStreamFilter] = useState<string>('ALL');
  const [sampleAi, setSampleAi] = useState<AiTutorResponse | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const isOwnerPreview = Boolean(session.previewFromOwner);

  // Wallpaper state (auto cycles every 5 minutes / 300,000 ms)
  const [wallpaperIdx, setWallpaperIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setWallpaperIdx((prev) => (prev + 1) % NATURE_WALLPAPERS.length);
    }, 300000);
    return () => clearInterval(timer);
  }, []);

  // Past Paper Filters (Owner-managed library)
  const [papersView, setPapersView] = useState<'unitwise' | 'pdfs'>('unitwise');
  const [paperCategoryFilter, setPaperCategoryFilter] = useState<'ALL' | PaperCategory>('ALL');
  const [selectedSubject, setSelectedSubject] = useState<string>('ALL');
  const [selectedYear, setSelectedYear] = useState<string>('ALL');
  const [selectedMedium, setSelectedMedium] = useState<string>('ALL');

  // Active Paper Viewer & Pending AI prompt
  const [activePaper, setActivePaper] = useState<PaperRecord | null>(null);
  const [pendingAi, setPendingAi] = useState<{ text: string; subject: string } | null>(null);

  // Content protection (anti-screenshot, right-click block, blur shield)
  const protection = useContentProtection(true);

  useEffect(() => {
    const loadWorkspace = async () => {
      setLoading(true);
      setError('');
      try {
        const resp = await fetch('/api/student/workspace', {
          headers: { Authorization: `Bearer ${session.token}` },
        });
        const data = (await resp.json()) as {
          error?: string;
          student?: StudentRecord;
          papers?: PaperRecord[];
          questions?: QuestionRecord[];
          taqStats?: TaqStudentStats;
          answeredMap?: Record<string, { selectedOptionIndex: number; isCorrect: boolean }>;
          syllabusUnits?: Record<string, string[]>;
          unitLocks?: Record<string, boolean>;
          examTargetDate?: string;
          sampleAiResponse?: AiTutorResponse;
        };
        if (!resp.ok || !data.student) {
          setError(data.error || 'Could not load your student vault.');
          return;
        }
        setStudent(data.student);
        setPapers(data.papers || []);
        setQuestions(data.questions || []);
        setTaqStats(data.taqStats || null);
        setAnsweredMap(data.answeredMap || {});
        setSyllabusUnits(data.syllabusUnits || {});
        setUnitLocks(data.unitLocks || {});
        if (data.examTargetDate) setExamTargetDate(data.examTargetDate);
        setSampleAi(data.sampleAiResponse);
      } catch {
        setError('Unable to reach server. Please check your connection.');
      } finally {
        setLoading(false);
      }
    };
    void loadWorkspace();
  }, [session.token]);

  const streamDef = STREAMS.find((s) => s.id === student?.stream) || STREAMS[0];
  const allSubjects = useMemo(
    () => Array.from(new Set(STREAMS.flatMap((s) => s.subjects))),
    []
  );
  const allowedSubjects = isOwnerPreview
    ? ownerStreamFilter === 'ALL'
      ? allSubjects
      : STREAMS.find((s) => s.id === ownerStreamFilter)?.subjects || allSubjects
    : student?.subjects || [];

  const filteredPapers = useMemo(() => {
    return papers.filter((p) => {
      if (paperCategoryFilter !== 'ALL' && p.category !== paperCategoryFilter) return false;
      if (selectedSubject !== 'ALL' && p.subject !== selectedSubject) return false;
      if (selectedYear !== 'ALL' && String(p.year) !== selectedYear) return false;
      if (selectedMedium !== 'ALL' && p.medium !== selectedMedium) return false;
      return true;
    });
  }, [papers, paperCategoryFilter, selectedSubject, selectedYear, selectedMedium]);

  const openPaperSecurely = async (paper: PaperRecord) => {
    const resp = await fetch(`/api/student/paper/${paper.id}`, {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    if (resp.status === 403) {
      setError('Access Denied: Locked to your registered A/L Stream.');
      return;
    }
    const data = (await resp.json()) as { paper?: PaperRecord };
    setActivePaper(data.paper || paper);
  };

  const handleExplainWithAi = (q: QuestionRecord) => {
    setPendingAi({
      subject: q.subject,
      text: `${q.prompt}\nPlease explain step by step in ${q.medium} with simple terms and a clean labeled visual diagram.`,
    });
    setTab('ai');
  };

  const canSeeBiologyBooks = isOwnerPreview || (student?.subjects || []).includes('Biology');

  const navItems: Array<{ id: WorkspaceTab; label: string; shortLabel: string; icon: typeof Home }> = [
    { id: 'home', label: t('navDashboard'), shortLabel: t('navDashboard'), icon: Home },
    { id: 'taq', label: t('navTaq'), shortLabel: 'TAQ', icon: Layers },
    { id: 'papers', label: t('navPastPapers'), shortLabel: 'Papers', icon: FileText },
    { id: 'notes', label: t('navShortNotes'), shortLabel: 'Notes', icon: BookOpen },
    ...(canSeeBiologyBooks
      ? [{ id: 'resources' as WorkspaceTab, label: 'Bio Resource Books', shortLabel: 'Bio PDF', icon: BookOpen }]
      : []),
    { id: 'leaderboard', label: t('navLeaderboard'), shortLabel: 'Ranks', icon: Trophy },
    { id: 'ai', label: t('navAiTutor'), shortLabel: 'AI', icon: Sparkles },
    { id: 'profile', label: t('navProfile'), shortLabel: 'Me', icon: User },
  ];

  return (
    <div className="min-h-screen bg-transparent text-slate-900 dark:text-slate-100 flex relative">
      {/* Dynamic Nature Background Wallpaper (Cycles every 5 minutes) */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <img
          src={NATURE_WALLPAPERS[wallpaperIdx]}
          alt="Nature background wallpaper"
          className="h-full w-full object-cover transition-opacity duration-1000 ease-in-out opacity-25 dark:opacity-15"
        />
        <div className="absolute inset-0 bg-slate-900/80 dark:bg-slate-950/90 backdrop-blur-[1px]" />
      </div>

      <button
        type="button"
        onClick={() => setWallpaperIdx((prev) => (prev + 1) % NATURE_WALLPAPERS.length)}
        title="Switch Nature Wallpaper"
        className="fixed bottom-3 right-3 z-40 inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs font-semibold text-slate-200 shadow-xl hover:bg-slate-800 hover:text-white backdrop-blur-sm"
      >
        <Sparkles className="h-3.5 w-3.5 text-amber-400" />
        <span className="hidden sm:inline">Next Wallpaper</span>
      </button>

      {/* Anti-Screenshot / Blur Shield Overlay */}
      {protection.isObscured && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/95 backdrop-blur-xl p-6 text-center"
          onClick={protection.resume}
        >
          <div className="max-w-md space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
              <ShieldAlert className="h-7 w-7" />
            </div>
            <h2 className="text-xl font-bold text-white">Security Shield Activated</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              {protection.reason || 'Content paused to protect licensed Sri Lankan A/L materials.'}
            </p>
            <button
              type="button"
              onClick={protection.resume}
              className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-500"
            >
              Resume Secure Session
            </button>
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1421] sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-slate-200 dark:border-slate-800">
          <p className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            Lanka A/L Vault
          </p>
          {student && (
            <p className="mt-1 text-xs font-mono-tabular text-emerald-600 dark:text-emerald-400">
              {student.studentId} · {streamDef.shortName}
            </p>
          )}
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-600/12 text-blue-600 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          {student && (
            <div className="text-xs space-y-0.5">
              <p className="font-semibold text-slate-900 dark:text-white truncate">{student.fullName}</p>
              <p className="font-mono-tabular text-slate-500 dark:text-slate-400">
                NIC {student.nic}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-8">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#090D16]/90 backdrop-blur-md px-4 sm:px-6 h-14">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="lg:hidden font-display text-base font-bold tracking-tight truncate">
              Lanka A/L Vault
            </span>
            <span className="hidden lg:inline text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap">
              {navItems.find((n) => n.id === tab)?.label}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="https://t.me/LankaALVaultBot"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-500/20"
            >
              <Send className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Support Bot</span>
            </a>
            <LanguageSwitcher />
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <PWAInstallButton />
            <button
              type="button"
              onClick={onLogout}
              className="lg:hidden flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 space-y-6">
          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center text-sm text-slate-500">
              Unlocking your stream-protected study vault...
            </div>
          ) : (
            <>
              {/* HOME DASHBOARD */}
              {tab === 'home' && student && (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        {isOwnerPreview ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-600 dark:text-amber-300">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>Admin / Owner Preview</span>
                          </span>
                        ) : (
                          <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                            Stream-Locked Access · {streamDef.name}
                          </p>
                        )}
                      </div>
                      <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                        Welcome back, {isOwnerPreview ? (session.student?.fullName || student.fullName || 'Owner') : student.fullName.split(' ')[0]}
                      </h1>
                    </div>
                    <p className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                      {isOwnerPreview
                        ? 'All 4 Streams Unlocked'
                        : `ID: ${student.studentId} · Rank #${taqStats?.rank ?? '—'}`}
                    </p>
                  </div>

                  <ExamCountdown targetDate={examTargetDate} />

                  {/* Subjects Overview (Unrestricted All Streams for Owner Preview) */}
                  <section className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {isOwnerPreview
                          ? `All A/L Streams & Subjects (${allowedSubjects.length})`
                          : 'Your 3 Registered A/L Subjects'}
                      </h2>
                      {isOwnerPreview && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setOwnerStreamFilter('ALL')}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                              ownerStreamFilter === 'ALL'
                                ? 'bg-blue-600 text-white'
                                : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            All Streams
                          </button>
                          {STREAMS.map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => setOwnerStreamFilter(st.id)}
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                ownerStreamFilter === st.id
                                  ? 'bg-blue-600 text-white'
                                  : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              {st.shortName}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {allowedSubjects.map((subj) => {
                        const subjPapers = papers.filter((p) => p.subject === subj).length;
                        const subjStat = taqStats?.bySubject?.[subj];
                        return (
                          <button
                            key={subj}
                            type="button"
                            onClick={() => setTab('taq')}
                            className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 hover:border-blue-500/60 transition-colors"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-base font-bold text-slate-900 dark:text-white truncate">
                                {subj}
                              </span>
                              <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" />
                            </div>
                            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                              {subjStat ? `${subjStat.correct}/${subjStat.attempted} TAQ solved` : '500 TAQ MCQs'} · 1,100+ Past Paper Qs per unit{subjPapers > 0 ? ` · ${subjPapers} PDFs` : ''}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Quick Jump Row */}
                  <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <button
                      type="button"
                      onClick={() => setTab('taq')}
                      className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 hover:border-blue-500/50 transition-colors space-y-1.5"
                    >
                      <Layers className="h-5 w-5 text-blue-500" />
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        Practice TAQ (500 MCQs)
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        10 Sets of 50 MCQs in Sinhala, English, and Tamil with full විවරණ.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTab('leaderboard')}
                      className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 hover:border-amber-500/50 transition-colors space-y-1.5"
                    >
                      <Trophy className="h-5 w-5 text-amber-500" />
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        Live Leaderboard
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Compare your points and accuracy across streams and subjects.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTab('ai')}
                      className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 hover:border-emerald-500/50 transition-colors space-y-1.5"
                    >
                      <Sparkles className="h-5 w-5 text-emerald-500" />
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        Ask AI Guru
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Get step-by-step explanations and visual SVG diagrams.
                      </p>
                    </button>
                  </section>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/50 px-4 py-3 flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
                    {isOwnerPreview ? (
                      <>
                        <ShieldCheck className="h-4 w-4 text-amber-500 shrink-0" />
                        <span>
                          <strong>Owner Preview Mode:</strong> All 4 A/L streams and every subject are unlocked so you can freely inspect TAQ sets, unit-wise past papers, and short notes. Regular students remain locked to their 3 registered subjects.
                        </span>
                      </>
                    ) : (
                      <>
                        <Lock className="h-4 w-4 text-slate-400 shrink-0" />
                        <span>
                          Other A/L streams are strictly hidden and blocked. Your account is locked exclusively to <strong>{streamDef.name}</strong> ({allowedSubjects.join(', ')}).
                        </span>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* TAQ (TOPIC-WISE A/L QUESTIONS — 500 MCQ ENGINE) */}
              {tab === 'taq' && student && (
                <TaqPracticePanel
                  token={session.token}
                  student={student}
                  allowedSubjects={allowedSubjects}
                  syllabusUnits={syllabusUnits}
                  initialStats={taqStats}
                  initialAnsweredMap={answeredMap}
                  onStatsUpdated={setTaqStats}
                  onExplainWithAi={handleExplainWithAi}
                />
              )}

              {/* UNIT-WISE PAST PAPERS & OFFICIAL PDFs */}
              {tab === 'papers' && (
                <div className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                    <div>
                      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                        Unit-Wise Past Papers
                      </h1>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Official Sri Lankan A/L Past Paper questions sorted by Syllabus Unit (Paper I MCQ, Paper II Structured &amp; Essay) with verified answers.
                      </p>
                    </div>

                    <div className="inline-flex rounded-xl bg-slate-200/70 dark:bg-slate-900 p-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPapersView('unitwise')}
                        className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                          papersView === 'unitwise'
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Unit-Wise Bank
                      </button>
                      <button
                        type="button"
                        onClick={() => setPapersView('pdfs')}
                        className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                          papersView === 'pdfs'
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Full PDFs &amp; Marking
                      </button>
                    </div>
                  </div>

                  {papersView === 'unitwise' ? (
                    <UnitWisePastPapersPanel
                      token={session.token}
                      currentUserId={student?.studentId || ''}
                      allowedSubjects={allowedSubjects}
                      syllabusUnits={syllabusUnits}
                      unitLocks={unitLocks}
                      questions={questions}
                      onExplainWithAi={handleExplainWithAi}
                    />
                  ) : (
                    <div className="space-y-6">
                      <FullPapersLibraryPanel
                        token={session.token}
                        isOwner={isOwnerPreview}
                        allowedSubjects={allowedSubjects}
                      />
                  {papers.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2.5">
                      <select
                        value={paperCategoryFilter}
                        onChange={(e) =>
                          setPaperCategoryFilter(e.target.value as 'ALL' | PaperCategory)
                        }
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100"
                      >
                        <option value="ALL">All Categories</option>
                        <option value="Paper I (MCQ)">Paper I (MCQ)</option>
                        <option value="Paper II (Structured & Essay)">Paper II (Structured &amp; Essay)</option>
                        <option value="Marking Scheme">Marking Schemes</option>
                      </select>

                      <select
                        value={selectedSubject}
                        onChange={(e) => setSelectedSubject(e.target.value)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100"
                      >
                        <option value="ALL">All 3 Locked Subjects</option>
                        {allowedSubjects.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>

                      <select
                        value={selectedYear}
                        onChange={(e) => setSelectedYear(e.target.value)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 font-mono-tabular"
                      >
                        <option value="ALL">All Years (2011–2026)</option>
                        {EXAM_YEARS.map((y) => (
                          <option key={y} value={String(y)}>
                            {y}
                          </option>
                        ))}
                      </select>

                      <select
                        value={selectedMedium}
                        onChange={(e) => setSelectedMedium(e.target.value)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100"
                      >
                        <option value="ALL">All Mediums</option>
                        {MEDIUMS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {filteredPapers.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-12 text-center space-y-2">
                      <FileText className="mx-auto h-8 w-8 text-slate-400" />
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                        Past papers will be uploaded soon by the Admin/Owner.
                      </p>
                      <p className="text-xs text-slate-500">
                        In the meantime, practice 500 syllabus-aligned MCQs per subject inside the TAQ tab.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredPapers.map((paper) => (
                        <div
                          key={paper.id}
                          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="space-y-1 min-w-0">
                            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                              {paper.title}
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {paper.subject} · <span className="font-mono-tabular">{paper.year}</span> · {paper.medium} · {paper.category} · {paper.downloadAllowed ? 'Download enabled' : 'View only'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void openPaperSecurely(paper)}
                            className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
                          >
                            Open Secure Viewer
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                    </div>
                  )}
                </div>
              )}

              {/* SHORT NOTES (UNIT BY UNIT — 200 PRE-LOADED + CUSTOM) */}
              {tab === 'notes' && student && (
                <ShortNotesPanel
                  token={session.token}
                  currentUserId={student.studentId}
                  allowedSubjects={allowedSubjects}
                  syllabusUnits={syllabusUnits}
                />
              )}

              {/* BIOLOGY-ONLY RESOURCE BOOKS */}
              {tab === 'resources' && canSeeBiologyBooks && (
                <BiologyResourceBooksPanel
                  token={session.token}
                  isOwner={isOwnerPreview}
                />
              )}

              {/* LIVE LEADERBOARD */}
              {tab === 'leaderboard' && student && (
                <LeaderboardPanel token={session.token} myStudentId={student.studentId} />
              )}

              {/* AI GURU VISUAL TUTOR */}
              {tab === 'ai' && student && (
                <AiGuruPanel
                  token={session.token}
                  allowedSubjects={allowedSubjects}
                  stream={student.stream}
                  sampleResponse={sampleAi}
                  pendingQuestion={pendingAi}
                  onConsumePendingQuestion={() => setPendingAi(null)}
                />
              )}

              {/* MY PROFILE */}
              {tab === 'profile' && student && (
                <StudentProfilePanel
                  token={session.token}
                  student={student}
                  stats={taqStats}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 grid grid-cols-7 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0E1421]/95 backdrop-blur-md pb-safe">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center justify-center py-2.5 text-[10px] font-medium transition-colors min-h-[56px] ${
                active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-4.5 w-4.5 mb-1" />
              <span className="truncate">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Watermarked Paper Viewer Modal */}
      {activePaper && (
        <SecurePaperViewer
          paper={activePaper}
          questions={questions}
          student={student}
          onClose={() => setActivePaper(null)}
        />
      )}
    </div>
  );
}
