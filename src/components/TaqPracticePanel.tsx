import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Layers,
  Loader2,
  Lock,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { CommentsSection } from './CommentsSection.tsx';
import {
  STREAMS,
  type Medium,
  type QuestionRecord,
  type StudentRecord,
  type TaqSetSummary,
  type TaqStudentStats,
} from '../types/vault.ts';

interface TaqPracticePanelProps {
  token: string;
  student: StudentRecord;
  allowedSubjects: string[];
  syllabusUnits: Record<string, string[]>;
  initialStats: TaqStudentStats | null;
  initialAnsweredMap: Record<string, { selectedOptionIndex: number; isCorrect: boolean }>;
  onStatsUpdated: (stats: TaqStudentStats) => void;
  onExplainWithAi?: (q: QuestionRecord) => void;
}

const TAQ_MEDIUMS: Array<{ id: Medium; label: string; native: string }> = [
  { id: 'Sinhala', label: 'Sinhala', native: 'සිංහල' },
  { id: 'English', label: 'English', native: 'English' },
  { id: 'Tamil', label: 'Tamil', native: 'தமிழ்' },
];

export function TaqPracticePanel({
  token,
  student,
  allowedSubjects,
  syllabusUnits,
  initialStats,
  initialAnsweredMap,
  onStatsUpdated,
  onExplainWithAi,
}: TaqPracticePanelProps) {
  const [subject, setSubject] = useState<string>(allowedSubjects[0] || '');
  const [medium, setMedium] = useState<Medium>('Sinhala');
  const [selectedUnit, setSelectedUnit] = useState<string>('ALL');
  const [setNumber, setSetNumber] = useState<number>(1);

  const [questions, setQuestions] = useState<QuestionRecord[]>([]);
  const [sets, setSets] = useState<TaqSetSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [lockedSet, setLockedSet] = useState(false);
  const [rateLimitNotice, setRateLimitNotice] = useState('');
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);

  // Local selection & server-verified answers
  const [draftSelection, setDraftSelection] = useState<Record<string, number>>({});
  const [answeredMap, setAnsweredMap] = useState<
    Record<string, { selectedOptionIndex: number; isCorrect: boolean; correctOptionIndex?: number; explanation?: string }>
  >(initialAnsweredMap);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [stats, setStats] = useState<TaqStudentStats | null>(initialStats);

  useEffect(() => {
    setStats(initialStats);
  }, [initialStats]);

  const streamDef = STREAMS.find((s) => s.id === student.stream) || STREAMS[0];
  const units = syllabusUnits[subject] || [];

  const fetchSet = async (opts?: { loadMore?: boolean; signal?: AbortSignal }) => {
    if (!subject) return;
    setError('');
    setRateLimitNotice('');
    if (opts?.loadMore) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }
    try {
      const resp = await fetch('/api/student/taq/load-set', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        signal: opts?.signal,
        body: JSON.stringify({
          subject,
          medium,
          unit: selectedUnit,
          setNumber,
          loadMore: Boolean(opts?.loadMore),
        }),
      });
      const data = (await resp.json()) as {
        error?: string;
        locked?: boolean;
        questions?: QuestionRecord[];
        sets?: TaqSetSummary[];
        rateLimited?: boolean;
        notice?: string;
      };
      if (!resp.ok) {
        setError(data.error || 'Unable to load syllabus questions right now.');
        return;
      }
      setLockedSet(Boolean(data.locked));
      setQuestions(data.questions || []);
      setSets(data.sets || []);
      if (data.notice && !data.locked) {
        setRateLimitNotice(data.notice);
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      setError('Connection error while loading questions. Please try again.');
    } finally {
      if (!opts?.signal?.aborted) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void fetchSet({ signal: controller.signal });
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject, medium, setNumber, selectedUnit]);

  const handleCheckAnswer = async (q: QuestionRecord) => {
    const chosen = draftSelection[q.id];
    if (typeof chosen !== 'number') return;
    setSubmittingId(q.id);
    try {
      const resp = await fetch('/api/student/taq/answer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          questionId: q.id,
          selectedOptionIndex: chosen,
        }),
      });
      const data = (await resp.json()) as {
        error?: string;
        isCorrect?: boolean;
        correctOptionIndex?: number;
        explanation?: string;
        stats?: TaqStudentStats;
      };
      if (!resp.ok) {
        setError(data.error || 'Could not verify your answer.');
        return;
      }
      setAnsweredMap((prev) => ({
        ...prev,
        [q.id]: {
          selectedOptionIndex: chosen,
          isCorrect: Boolean(data.isCorrect),
          correctOptionIndex: data.correctOptionIndex,
          explanation: data.explanation,
        },
      }));
      if (data.stats) {
        setStats(data.stats);
        onStatsUpdated(data.stats);
      }
    } catch {
      setError('Network error submitting answer.');
    } finally {
      setSubmittingId(null);
    }
  };

  const vivaranaHeading =
    medium === 'Sinhala'
      ? 'සවිස්තරාත්මක විවරණය'
      : medium === 'Tamil'
      ? 'விரிவான விளக்கம்'
      : 'Detailed Explanation (විවරණය)';

  return (
    <div className="space-y-6">
      {/* Header + Personal TAQ Progress Summary */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <Lock className="h-3.5 w-3.5" />
            <span>Stream-Locked TAQ Bank · {streamDef.name}</span>
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            TAQ — Topic-wise A/L Questions
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            500 syllabus-aligned MCQs per subject &amp; language · 10 Sets of 50 MCQs with step-by-step විවරණ.
          </p>
        </div>

        {stats && (
          <div className="grid grid-cols-3 gap-2.5 shrink-0">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3.5 py-2.5 text-center">
              <div className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white">
                {stats.totalPoints}
              </div>
              <div className="text-[10px] font-medium text-slate-500">Points</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3.5 py-2.5 text-center">
              <div className="font-mono-tabular text-base font-bold text-emerald-600 dark:text-emerald-400">
                {stats.accuracy}%
              </div>
              <div className="text-[10px] font-medium text-slate-500">Accuracy</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3.5 py-2.5 text-center">
              <div className="font-mono-tabular text-base font-bold text-blue-600 dark:text-blue-400">
                #{stats.rank}
              </div>
              <div className="text-[10px] font-medium text-slate-500">Rank</div>
            </div>
          </div>
        )}
      </div>

      {/* Controls: Subject (strictly locked to 3), Medium, Unit */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-4">
        {/* 3 Locked Subject Tabs */}
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Your 3 Registered Subjects
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {allowedSubjects.map((subj) => {
              const active = subj === subject;
              const subjStat = stats?.bySubject?.[subj];
              return (
                <button
                  key={subj}
                  type="button"
                  onClick={() => {
                    setSubject(subj);
                    setSelectedUnit('ALL');
                    setSetNumber(1);
                  }}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm font-semibold transition-colors ${
                    active
                      ? 'border-blue-500 bg-blue-600/10 text-blue-600 dark:text-blue-400'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                  }`}
                >
                  <span className="truncate">{subj}</span>
                  <span className="font-mono-tabular text-[11px] font-medium text-slate-500 shrink-0">
                    {subjStat ? `${subjStat.correct}/${subjStat.attempted}` : '500'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Medium & Unit Selectors */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Medium / Language
            </label>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-900 p-1">
              {TAQ_MEDIUMS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMedium(m.id)}
                  className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                    medium === m.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {m.native}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Syllabus Unit Filter
            </label>
            <select
              value={selectedUnit}
              onChange={(e) => setSelectedUnit(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2.5 text-xs font-medium text-slate-800 dark:text-slate-100"
            >
              <option value="ALL">All Syllabus Units (Set {String(setNumber).padStart(2, '0')})</option>
              {units.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 10 Sets Selector (10 x 50 = 500 MCQs) */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <Layers className="h-3.5 w-3.5" />
              <span>10 Sets × 50 MCQs (500-Question Bank)</span>
            </span>
            <span className="text-[11px] font-mono-tabular text-slate-500">
              Set {String(setNumber).padStart(2, '0')} of 10
            </span>
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {Array.from({ length: 10 }, (_, idx) => {
              const num = idx + 1;
              const meta = sets.find((s) => s.setNumber === num);
              const isUnlocked = meta?.unlocked ?? num === 1;
              const active = setNumber === num;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => {
                    setSetNumber(num);
                    setSelectedUnit('ALL');
                  }}
                  className={`shrink-0 rounded-lg border px-3 py-2 text-left transition-colors ${
                    active
                      ? isUnlocked
                        ? 'border-emerald-500 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                        : 'border-amber-500 bg-amber-500/12 text-amber-700 dark:text-amber-300'
                      : isUnlocked
                      ? 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-slate-600 dark:text-slate-400 hover:border-slate-400'
                      : 'border-slate-200/80 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/30 text-slate-400 dark:text-slate-500'
                  }`}
                >
                  <div className="flex items-center gap-1 font-mono-tabular text-xs font-bold">
                    {!isUnlocked && <Lock className="h-3 w-3 text-amber-500 shrink-0" />}
                    <span>Set {String(num).padStart(2, '0')}</span>
                  </div>
                  <div className="font-mono-tabular text-[10px] opacity-80">
                    {isUnlocked ? (meta ? `${meta.availableCount}/50` : '50 MCQs') : 'Coming Soon'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {rateLimitNotice && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200">
          <span>{rateLimitNotice}</span>
          <button
            type="button"
            onClick={() => void fetchSet({ loadMore: questions.length > 0 })}
            className="rounded-lg border border-amber-500/40 px-3 py-1.5 font-semibold hover:bg-amber-500/20"
          >
            Retry
          </button>
        </div>
      )}

      {/* Question List */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-10 text-center space-y-2">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-blue-500" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Loading syllabus MCQs for {subject} ({medium}) · Set {String(setNumber).padStart(2, '0')}...
          </p>
          <p className="text-xs text-slate-500">
            Preparing authentic G.C.E. A/L questions and step-by-step explanations.
          </p>
        </div>
      ) : lockedSet ? (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/8 p-10 text-center space-y-2.5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-500">
            <Lock className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Coming Soon — Unlocking Soon by Admin
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            Set {String(setNumber).padStart(2, '0')} for {subject} ({medium}) is currently locked while questions are being finalized. Check back soon!
          </p>
        </div>
      ) : questions.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-10 text-center text-sm text-slate-500">
          Questions for this unit are being prepared. Please switch sets or refresh in a moment.
        </div>
      ) : (
        <div className="space-y-4">
          {questions.map((q, idx) => {
            const ansState = answeredMap[q.id];
            const isAnswered = Boolean(ansState);
            const selectedOpt = isAnswered ? ansState.selectedOptionIndex : draftSelection[q.id];
            const correctIdx =
              typeof ansState?.correctOptionIndex === 'number'
                ? ansState.correctOptionIndex
                : q.correctOptionIndex ?? 0;
            const explanationText = ansState?.explanation || q.explanation;

            return (
              <div
                key={q.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono-tabular font-semibold text-blue-600 dark:text-blue-400">
                    Q{String(idx + 1).padStart(2, '0')} · {q.unit}
                  </span>
                  <span>
                    {q.subject} · {q.medium} · Set {String(q.taqSet || setNumber).padStart(2, '0')}
                  </span>
                </div>

                <p className="text-sm sm:text-base font-medium leading-relaxed text-slate-900 dark:text-white">
                  {q.prompt}
                </p>

                {q.diagramImageUrl && (
                  <div className="relative group inline-block max-w-full">
                    <img
                      src={q.diagramImageUrl}
                      alt="Question diagram"
                      onClick={() => setLightboxImg(q.diagramImageUrl || null)}
                      className="max-h-72 max-w-full rounded-xl border border-slate-200 dark:border-slate-800 object-contain cursor-zoom-in transition-all duration-200 hover:brightness-105 hover:shadow-md"
                    />
                    <span className="absolute bottom-2 right-2 rounded bg-black/75 px-2 py-0.5 text-[10px] text-white opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                      Click to zoom
                    </span>
                  </div>
                )}
                {q.diagramSvg && (
                  <div
                    className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-[#0F172A] p-2"
                    dangerouslySetInnerHTML={{ __html: q.diagramSvg }}
                  />
                )}

                <div className="space-y-2">
                  {(q.options || []).map((opt, optIdx) => {
                    const isPicked = selectedOpt === optIdx;
                    const isRightOpt = optIdx === correctIdx;

                    let styleClass =
                      'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-slate-800 dark:text-slate-200 hover:border-blue-500/60';
                    if (isAnswered) {
                      if (isRightOpt) {
                        styleClass =
                          'border-emerald-500 bg-emerald-500/12 text-emerald-900 dark:text-emerald-100';
                      } else if (isPicked && !isRightOpt) {
                        styleClass = 'border-red-500 bg-red-500/12 text-red-900 dark:text-red-100';
                      } else {
                        styleClass =
                          'border-slate-200 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-900/30 text-slate-400';
                      }
                    } else if (isPicked) {
                      styleClass = 'border-blue-500 bg-blue-600/12 text-slate-900 dark:text-white';
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={isAnswered}
                        onClick={() =>
                          setDraftSelection((prev) => ({
                            ...prev,
                            [q.id]: optIdx,
                          }))
                        }
                        className={`w-full flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${styleClass}`}
                      >
                        <div className="flex items-start gap-3">
                          <span className="font-mono-tabular text-xs font-bold mt-0.5 shrink-0">
                            ({optIdx + 1})
                          </span>
                          <span>{opt}</span>
                        </div>
                        {isAnswered && isRightOpt && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                        )}
                        {isAnswered && isPicked && !isRightOpt && (
                          <XCircle className="h-4 w-4 text-red-500 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {!isAnswered ? (
                  <div className="flex items-center justify-end pt-1">
                    <button
                      type="button"
                      disabled={typeof draftSelection[q.id] !== 'number' || submittingId === q.id}
                      onClick={() => void handleCheckAnswer(q)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-45 transition-colors"
                    >
                      <span>{submittingId === q.id ? 'Checking...' : 'Check Answer'}</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`text-xs font-bold ${
                          ansState.isCorrect
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {ansState.isCorrect
                          ? 'Correct (+10 Points)'
                          : `Incorrect · Correct Answer is (${correctIdx + 1})`}
                      </span>
                      {onExplainWithAi && (
                        <button
                          type="button"
                          onClick={() => onExplainWithAi(q)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>Ask AI Guru</span>
                        </button>
                      )}
                    </div>
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {vivaranaHeading}
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                      {explanationText}
                    </p>
                    {q.explanationDiagramSvg && (
                      <div
                        className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-[#0F172A] p-2 mt-2"
                        dangerouslySetInnerHTML={{ __html: q.explanationDiagramSvg }}
                      />
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {/* Load More Questions inside current Set (seamless progression up to 50/set) */}
          {questions.length < 50 && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void fetchSet({ loadMore: true })}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] px-6 py-3 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-blue-500 disabled:opacity-60 transition-colors"
              >
                {loadingMore ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                    <span>Loading next 5 syllabus questions...</span>
                  </>
                ) : (
                  <>
                    <span>Continue Set {String(setNumber).padStart(2, '0')} — Load Next 5 MCQs</span>
                    <ChevronRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {subject && (
        <CommentsSection
          token={token}
          currentUserId={student.studentId}
          scopeType="taq"
          scopeId={`${subject}::Set ${setNumber}`}
          titleSuffix={`${subject} · Set ${String(setNumber).padStart(2, '0')}`}
        />
      )}

      {/* Click-to-Zoom Lightbox Modal */}
      {lightboxImg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 animate-in fade-in duration-150"
          onClick={() => setLightboxImg(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="relative max-w-5xl max-h-[90vh] bg-slate-900 border border-slate-800 rounded-2xl p-2 shadow-2xl overflow-hidden flex flex-col items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxImg(null)}
              className="absolute top-3 right-3 z-10 rounded-full bg-slate-800/90 p-2 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors"
              title="Close image"
              aria-label="Close enlarged diagram"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={lightboxImg}
              alt="Enlarged question diagram"
              className="max-h-[85vh] max-w-full object-contain rounded-lg"
            />
          </div>
        </div>
      )}
    </div>
  );
}
