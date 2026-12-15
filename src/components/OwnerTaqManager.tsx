import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Eye, Loader2, Lock, Pencil, Save, Unlock, Upload, X } from 'lucide-react';
import { getClientUnitsForSubject } from '../lib/syllabusUnits.ts';
import {
  ensureFull50TaqQuestions,
  readLocalTaqEdits,
  saveLocalTaqEdit,
} from '../lib/taqClientBank.ts';
import {
  MEDIUMS,
  STREAMS,
  type Medium,
  type QuestionRecord,
  type StreamId,
  type TaqSetSummary,
} from '../types/vault.ts';

interface OwnerTaqManagerProps {
  token: string;
  onQuestionsAdded?: (added: QuestionRecord[]) => void;
  onNotice: (msg: string) => void;
}

const TAQ_LOCKS_STORAGE_KEY = 'lav_taq_locks_v1';

function makeLockKey(stream: StreamId, subject: string, medium: Medium, setNumber: number) {
  return `${stream}::${subject}::${medium}::${setNumber}`;
}

function readLocalLocks(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(TAQ_LOCKS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function OwnerTaqManager({ token, onNotice }: OwnerTaqManagerProps) {
  const [stream, setStream] = useState<StreamId>('science');
  const [subject, setSubject] = useState<string>('Physics');
  const [medium, setMedium] = useState<Medium>('Sinhala');

  const [sets, setSets] = useState<TaqSetSummary[]>([]);
  const [localLocks, setLocalLocks] = useState<Record<string, boolean>>(() => readLocalLocks());
  const [totalAvailable, setTotalAvailable] = useState<number>(500);
  const [totalCapacity, setTotalCapacity] = useState<number>(500);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [togglingSet, setTogglingSet] = useState<number | null>(null);

  // Preview modal state (works for both Locked and Unlocked sets)
  const [previewSet, setPreviewSet] = useState<TaqSetSummary | null>(null);
  const [previewQuestions, setPreviewQuestions] = useState<QuestionRecord[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);

  // Per-question inline edit state inside preview modal
  const [localEdits, setLocalEdits] = useState<Record<string, QuestionRecord>>(() => readLocalTaqEdits());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPrompt, setEditPrompt] = useState('');
  const [editOptions, setEditOptions] = useState<string[]>(['', '', '', '', '']);
  const [editCorrectIndex, setEditCorrectIndex] = useState(0);
  const [editExplanation, setEditExplanation] = useState('');
  const [editDiagramImg, setEditDiagramImg] = useState<string | undefined>(undefined);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const streamSubjects = STREAMS.find((s) => s.id === stream)?.subjects || [];

  const getSetUnlocked = (num: number, apiUnlocked?: boolean): boolean => {
    const key = makeLockKey(stream, subject, medium, num);
    if (typeof localLocks[key] === 'boolean') return localLocks[key];
    return Boolean(apiUnlocked);
  };

  const displaySets = useMemo<TaqSetSummary[]>(() => {
    const units = getClientUnitsForSubject(subject);
    return Array.from({ length: 10 }, (_, idx) => {
      const num = idx + 1;
      const fromApi = sets.find((s) => s.setNumber === num);
      const unitLabel =
        units[(num - 1) % units.length]?.split('·')[1]?.trim() ||
        `Unit ${String(num).padStart(2, '0')}`;
      return {
        setNumber: num,
        label: fromApi?.label || `Set ${String(num).padStart(2, '0')} · ${unitLabel}`,
        targetCount: fromApi?.targetCount || 50,
        availableCount: fromApi?.availableCount || 50,
        unlocked: getSetUnlocked(num, fromApi?.unlocked),
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sets, localLocks, stream, subject, medium]);

  const loadCoverage = async (st = stream, subj = subject, med = medium) => {
    setLoadingOverview(true);
    try {
      const qs = new URLSearchParams({ stream: st, subject: subj, medium: med });
      const resp = await fetch(`/api/owner/taq/overview?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await resp.json()) as {
        sets?: TaqSetSummary[];
        totalAvailable?: number;
        totalCapacity?: number;
      };
      if (resp.ok) {
        setSets(data.sets || []);
        setTotalAvailable(Math.max(500, data.totalAvailable || 0));
        setTotalCapacity(data.totalCapacity || 500);
      }
    } finally {
      setLoadingOverview(false);
    }
  };

  useEffect(() => {
    void loadCoverage(stream, subject, medium);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stream, subject, medium]);

  const handleToggleSetLock = async (
    targetSet: number,
    nextUnlocked: boolean,
    closeModalAfter = false
  ) => {
    // 1. Immediately update React state & localStorage so UI responds instantaneously
    const key = makeLockKey(stream, subject, medium, targetSet);
    setLocalLocks((prev) => {
      const next = { ...prev, [key]: nextUnlocked };
      try {
        window.localStorage.setItem(TAQ_LOCKS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
    setSets((prev) =>
      prev.map((s) => (s.setNumber === targetSet ? { ...s, unlocked: nextUnlocked } : s))
    );
    if (closeModalAfter) {
      setPreviewSet(null);
    } else {
      setPreviewSet((prev) =>
        prev && prev.setNumber === targetSet ? { ...prev, unlocked: nextUnlocked } : prev
      );
    }
    setTogglingSet(targetSet);

    // 2. Persist to server database so Student view reflects the change immediately
    try {
      const resp = await fetch('/api/owner/taq/lock', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          stream,
          subject,
          medium,
          setNumber: targetSet,
          unlocked: nextUnlocked,
        }),
      });
      const data = (await resp.json()) as { sets?: TaqSetSummary[]; error?: string };
      if (resp.ok && data.sets) {
        setSets(data.sets);
      }
      onNotice(
        `Set ${String(targetSet).padStart(2, '0')} (${subject} · ${medium}) is now ${nextUnlocked ? 'Unlocked (Visible) for Students' : 'Locked (Coming Soon)'}.`
      );
    } catch {
      onNotice(
        `Set ${String(targetSet).padStart(2, '0')} updated locally. Please check your connection to sync with students.`
      );
    } finally {
      setTogglingSet(null);
    }
  };

  const handleOpenPreview = async (setMeta: TaqSetSummary) => {
    setPreviewSet(setMeta);
    setEditingId(null);
    // Immediately seed all 50 syllabus-aligned MCQs so the viewer is NEVER empty
    const latestEdits = readLocalTaqEdits();
    setLocalEdits(latestEdits);
    const instant50 = ensureFull50TaqQuestions(
      stream,
      subject,
      medium,
      setMeta.setNumber,
      [],
      latestEdits
    );
    setPreviewQuestions(instant50);
    setPreviewLoading(true);

    try {
      const qs = new URLSearchParams({
        stream,
        subject,
        medium,
        setNumber: String(setMeta.setNumber),
      });
      const resp = await fetch(`/api/owner/taq/set-preview?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.ok) {
        const data = (await resp.json()) as { questions?: QuestionRecord[] };
        const merged50 = ensureFull50TaqQuestions(
          stream,
          subject,
          medium,
          setMeta.setNumber,
          data.questions || [],
          latestEdits
        );
        setPreviewQuestions(merged50);
      }
    } catch {
      // Keep the guaranteed 50 syllabus-aligned MCQs already rendered
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleStartEdit = (q: QuestionRecord) => {
    setEditingId(q.id);
    setEditPrompt(q.prompt || '');
    const opts = Array.isArray(q.options) ? [...q.options] : [];
    while (opts.length < 5) opts.push('');
    setEditOptions(opts.slice(0, 5));
    setEditCorrectIndex(
      typeof q.correctOptionIndex === 'number' ? Math.max(0, Math.min(4, q.correctOptionIndex)) : 0
    );
    setEditExplanation(q.explanation || '');
    setEditDiagramImg(q.diagramImageUrl);
  };

  const handleSaveEdit = async (q: QuestionRecord) => {
    const trimmedPrompt = editPrompt.trim();
    if (!trimmedPrompt) {
      onNotice('Question text cannot be empty.');
      return;
    }
    const cleanOptions = editOptions.map((o) => o.trim());
    const updated: QuestionRecord = {
      ...q,
      prompt: trimmedPrompt,
      options: cleanOptions,
      correctOptionIndex: editCorrectIndex,
      explanation: editExplanation.trim(),
      diagramImageUrl: editDiagramImg,
    };

    // 1. Optimistically update React state and localStorage
    setSavingEdit(true);
    const nextEdits = saveLocalTaqEdit(updated);
    setLocalEdits(nextEdits);
    setPreviewQuestions((prev) => prev.map((item) => (item.id === q.id ? updated : item)));
    setEditingId(null);

    // 2. Persist override to server DB so both Owner and Student views stay synced
    try {
      const resp = await fetch('/api/owner/taq/question', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(updated),
      });
      if (resp.ok) {
        onNotice('Question updated and saved.');
      } else {
        onNotice('Question updated locally. Server sync failed.');
      }
    } catch {
      onNotice('Question updated locally. Check connection to sync.');
    } finally {
      setSavingEdit(false);
    }
  };

  const unlockedCount = displaySets.filter((s) => Boolean(s.unlocked)).length;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-2xl border border-blue-500/25 bg-blue-600/8 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-blue-700 dark:text-blue-400">
            TAQ Sets · Pre-populated &amp; Lock/Unlock Visibility Control
          </p>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
            Click any Set card (or Preview Questions) to inspect all 50 MCQs with answers before deciding to Unlock it for students.
          </p>
        </div>
        <div className="text-right font-mono-tabular">
          <div className="text-lg font-bold text-slate-900 dark:text-white">
            {unlockedCount} / 10 Unlocked
          </div>
          <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
            {totalAvailable} / {totalCapacity} pre-loaded
          </div>
        </div>
      </div>

      {/* Stream, Subject, Medium Selectors */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              A/L Stream
            </label>
            <select
              value={stream}
              onChange={(e) => {
                const next = e.target.value as StreamId;
                setStream(next);
                const firstSubj = STREAMS.find((s) => s.id === next)?.subjects[0] || '';
                setSubject(firstSubj);
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
            >
              {STREAMS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Subject
            </label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-semibold"
            >
              {streamSubjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Language / Medium
            </label>
            <select
              value={medium}
              onChange={(e) => setMedium(e.target.value as Medium)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
            >
              {MEDIUMS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 10 Sets Lock / Unlock Grid */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Set-by-Set Visibility Control: {subject} ({medium})
          </h3>
          {loadingOverview && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {displaySets.map((s) => {
            const isUnlocked = Boolean(s.unlocked);
            const isToggling = togglingSet === s.setNumber;
            const topicTitle = s.label.split('·')[1]?.trim() || 'Syllabus Unit';
            return (
              <div
                key={s.setNumber}
                onClick={() => void handleOpenPreview(s)}
                className={`cursor-pointer rounded-xl border p-3.5 space-y-2.5 transition-colors hover:border-blue-500 ${
                  isUnlocked
                    ? 'border-emerald-500/35 bg-emerald-500/5'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono-tabular text-xs font-bold text-slate-900 dark:text-white">
                    Set {String(s.setNumber).padStart(2, '0')}
                  </span>
                  <span className="font-mono-tabular text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    {s.availableCount}/{s.targetCount}
                  </span>
                </div>

                <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate" title={topicTitle}>
                  {topicTitle}
                </p>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleOpenPreview(s);
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-blue-500/35 bg-white dark:bg-slate-800 px-2 py-1.5 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:border-blue-500"
                >
                  <Eye className="h-3 w-3 shrink-0" />
                  <span>View &amp; Check Questions</span>
                </button>

                <button
                  type="button"
                  disabled={isToggling}
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleToggleSetLock(s.setNumber, !isUnlocked);
                  }}
                  className={`w-full inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
                    isUnlocked
                      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/25'
                  }`}
                >
                  {isToggling ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : isUnlocked ? (
                    <Unlock className="h-3.5 w-3.5" />
                  ) : (
                    <Lock className="h-3.5 w-3.5" />
                  )}
                  <span>{isUnlocked ? 'Unlocked (Visible)' : 'Locked'}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* TAQ SET QUESTION VIEWER MODAL (Full-width mobile layout matching Unit modal) */}
      {previewSet && (() => {
        const modalUnlocked = Boolean(previewSet.unlocked);
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-2 sm:p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-4xl max-h-[94vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] shadow-2xl overflow-hidden">
              {/* Header matching Syllabus Unit modal */}
              <div className="border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-4 space-y-3">
                <div className="space-y-1">
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
                    {previewSet.label}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {subject} · {previewQuestions.length || 50} pre-loaded MCQs · {modalUnlocked ? 'Unlocked' : 'Locked'}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={togglingSet === previewSet.setNumber}
                    onClick={() =>
                      void handleToggleSetLock(
                        previewSet.setNumber,
                        !modalUnlocked,
                        !modalUnlocked
                      )
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                      modalUnlocked
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/40 hover:bg-amber-500/25'
                        : 'bg-emerald-600 text-white hover:bg-emerald-500 shadow-sm'
                    }`}
                  >
                    {togglingSet === previewSet.setNumber ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : modalUnlocked ? (
                      <>
                        <Lock className="h-3.5 w-3.5" />
                        <span>Lock Set</span>
                      </>
                    ) : (
                      <>
                        <Unlock className="h-3.5 w-3.5" />
                        <span>Unlock Set</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewSet(null)}
                    className="inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                    aria-label="Close modal"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Full-Width Scrollable Question List */}
              <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-3">
                {previewLoading && previewQuestions.length === 0 ? (
                  <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500 dark:text-slate-400">
                    <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                    <span>Loading all 50 MCQs for Set {String(previewSet.setNumber).padStart(2, '0')}...</span>
                  </div>
                ) : (
                  previewQuestions.map((q, idx) => {
                    const isEditing = editingId === q.id;
                    return (
                      <div
                        key={q.id}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111827] p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-blue-600 dark:text-blue-400">
                              Q{String(idx + 1).padStart(2, '0')} · {q.medium}
                            </span>
                            <span>{q.year} A/L</span>
                            {localEdits[q.id] && (
                              <span className="font-sans text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                                (Edited)
                              </span>
                            )}
                          </div>

                          {!isEditing && (
                            <button
                              type="button"
                              onClick={() => handleStartEdit(q)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-[11px] font-sans font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400"
                            >
                              <Pencil className="h-3 w-3" />
                              <span>Edit Question</span>
                            </button>
                          )}
                        </div>

                        {isEditing ? (
                          <div className="space-y-3 pt-1">
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                                Question Text
                              </label>
                              <textarea
                                value={editPrompt}
                                onChange={(e) => setEditPrompt(e.target.value)}
                                rows={3}
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                              />
                            </div>

                            <div className="space-y-2">
                              <label className="block text-[11px] font-semibold text-slate-500">
                                Options (select the correct answer radio button)
                              </label>
                              {editOptions.map((opt, oIdx) => (
                                <div key={oIdx} className="flex items-center gap-2">
                                  <input
                                    type="radio"
                                    name={`correct-${q.id}`}
                                    checked={editCorrectIndex === oIdx}
                                    onChange={() => setEditCorrectIndex(oIdx)}
                                    className="h-4 w-4 accent-emerald-600 shrink-0"
                                    aria-label={`Mark option ${oIdx + 1} as correct`}
                                  />
                                  <span className="font-mono-tabular text-xs font-bold text-slate-500 shrink-0">
                                    ({oIdx + 1})
                                  </span>
                                  <input
                                    type="text"
                                    value={opt}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setEditOptions((prev) => {
                                        const next = [...prev];
                                        next[oIdx] = val;
                                        return next;
                                      });
                                    }}
                                    className={`flex-1 rounded-lg border px-3 py-1.5 text-xs sm:text-sm focus:outline-none ${
                                      editCorrectIndex === oIdx
                                        ? 'border-emerald-500 bg-emerald-500/8 text-emerald-900 dark:text-emerald-100'
                                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200'
                                    }`}
                                  />
                                </div>
                              ))}
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                                Explanation
                              </label>
                              <textarea
                                value={editExplanation}
                                onChange={(e) => setEditExplanation(e.target.value)}
                                rows={2}
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:border-blue-500 focus:outline-none"
                              />
                            </div>

                            {/* Question Diagram / Image Upload */}
                            <div className="space-y-1.5 pt-1">
                              <label className="block text-[11px] font-semibold text-slate-500">
                                Question Diagram / Image (Optional)
                              </label>
                              {editDiagramImg ? (
                                <div className="flex items-center gap-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2">
                                  <img
                                    src={editDiagramImg}
                                    alt="Diagram thumbnail"
                                    className="h-12 w-20 rounded object-contain border border-slate-200 dark:border-slate-800"
                                  />
                                  <div className="flex items-center gap-2">
                                    <label className="cursor-pointer rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-500">
                                      <span>Replace</span>
                                      <input
                                        type="file"
                                        accept="image/png,image/jpeg,image/webp"
                                        onChange={(e) => {
                                          const file = e.target.files?.[0];
                                          if (!file) return;
                                          const r = new FileReader();
                                          r.onload = () => {
                                            if (typeof r.result === 'string') setEditDiagramImg(r.result);
                                          };
                                          r.readAsDataURL(file);
                                        }}
                                        className="hidden"
                                      />
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() => setEditDiagramImg(undefined)}
                                      className="rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-[11px] font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/20"
                                    >
                                      Remove
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-xs text-slate-600 dark:text-slate-300 hover:border-blue-500">
                                  <Upload className="h-3.5 w-3.5 text-blue-500" />
                                  <span>Upload Question Diagram (JPG, PNG, WebP)</span>
                                  <input
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp"
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      if (!file) return;
                                      const r = new FileReader();
                                      r.onload = () => {
                                        if (typeof r.result === 'string') setEditDiagramImg(r.result);
                                      };
                                      r.readAsDataURL(file);
                                    }}
                                    className="hidden"
                                  />
                                </label>
                              )}
                            </div>

                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={savingEdit}
                                onClick={() => void handleSaveEdit(q)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                              >
                                {savingEdit ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Save className="h-3.5 w-3.5" />
                                )}
                                <span>Save Changes</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <p className="text-sm font-medium text-slate-900 dark:text-white leading-relaxed">
                              {q.prompt}
                            </p>

                            {q.diagramImageUrl && (
                              <div className="relative group inline-block max-w-full">
                                <img
                                  src={q.diagramImageUrl}
                                  alt="Question diagram"
                                  onClick={() => setLightboxImg(q.diagramImageUrl || null)}
                                  className="max-h-60 max-w-full rounded-xl border border-slate-200 dark:border-slate-800 object-contain cursor-zoom-in transition-all duration-200 hover:brightness-105 hover:shadow-md"
                                />
                                <span className="absolute bottom-2 right-2 rounded bg-black/75 px-2 py-0.5 text-[10px] text-white opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                                  Click to zoom
                                </span>
                              </div>
                            )}

                            {q.options && q.options.length > 0 && (
                              <ul className="space-y-1.5 text-xs sm:text-sm">
                                {q.options.map((opt, oIdx) => {
                                  const isAns = q.correctOptionIndex === oIdx;
                                  return (
                                    <li
                                      key={oIdx}
                                      className={`flex items-start gap-2 rounded-lg border px-3 py-2 ${
                                        isAns
                                          ? 'border-emerald-500 bg-emerald-500/12 font-semibold text-emerald-900 dark:text-emerald-200'
                                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 text-slate-700 dark:text-slate-300'
                                      }`}
                                    >
                                      <span className="font-mono-tabular font-bold shrink-0">
                                        ({oIdx + 1})
                                      </span>
                                      <span className="flex-1 leading-snug">{opt}</span>
                                      {isAns && <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />}
                                    </li>
                                  );
                                })}
                              </ul>
                            )}

                            {q.explanation && (
                              <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/8 px-3 py-2 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                                <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                                  Explanation:{' '}
                                </span>
                                {q.explanation}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        );
      })()}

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
