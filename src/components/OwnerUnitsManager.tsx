import { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Eye,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { getClientUnitsForSubject } from '../lib/syllabusUnits.ts';
import {
  PAST_PAPER_YEARS,
  addDeletedPastPaperId,
  getUnitPastPaperCounts,
  getUnitPastPaperPage,
  readDeletedPastPaperIds,
  readEditedPastPapers,
  saveEditedPastPaper,
  type PastPaperQuestion,
} from '../lib/pastPaperClientBank.ts';
import {
  EXAM_YEARS,
  MEDIUMS,
  STREAMS,
  type Medium,
  type PaperPart,
  type QuestionRecord,
  type StreamId,
} from '../types/vault.ts';

interface OwnerUnitsManagerProps {
  token: string;
  syllabusUnits: Record<string, string[]>;
  questions: QuestionRecord[];
  unitLocks: Record<string, boolean>;
  onUnitLocksChange: (next: Record<string, boolean>) => void;
  onAddQuestionForUnit: (stream: StreamId, subject: string, unit: string) => void;
  onEditQuestion?: (question: QuestionRecord) => void;
  onQuestionsChanged: () => Promise<void>;
  onDeleteQuestion: (id: string) => Promise<void>;
  onNotice: (msg: string) => void;
}

type PendingExtractedQuestion = Omit<QuestionRecord, 'id' | 'createdAt'>;

export function OwnerUnitsManager({
  token,
  syllabusUnits,
  questions,
  unitLocks,
  onUnitLocksChange,
  onAddQuestionForUnit,
  onEditQuestion,
  onQuestionsChanged,
  onDeleteQuestion,
  onNotice,
}: OwnerUnitsManagerProps) {
  const [stream, setStream] = useState<StreamId>('science');
  const [subject, setSubject] = useState<string>('Chemistry');
  const [selectedUnit, setSelectedUnit] = useState<string>('');
  const [togglingUnit, setTogglingUnit] = useState<string | null>(null);

  // General Past Paper PDF Upload (NOT locked to a single unit beforehand)
  const [uploadYear, setUploadYear] = useState<number>(2025);
  const [uploadMedium, setUploadMedium] = useState<Medium>('English');
  const [uploadPart, setUploadPart] = useState<PaperPart>('Paper I - 50 MCQs');
  const [pdfDataUrl, setPdfDataUrl] = useState<string | null>(null);
  const [pdfName, setPdfName] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);

  // Review & Verify Modal State (before publishing to units)
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewQuestions, setReviewQuestions] = useState<PendingExtractedQuestion[]>([]);
  const [publishing, setPublishing] = useState(false);

  // Unit Questions Inspection Modal State
  const [inspectModalUnit, setInspectModalUnit] = useState<string | null>(null);
  const [inspectFilter, setInspectFilter] = useState<'all' | 'mcq' | 'structured' | 'essay'>('all');
  const [inspectMedium, setInspectMedium] = useState<'all' | 'Sinhala' | 'English' | 'Tamil'>('all');
  const [inspectYear, setInspectYear] = useState<'all' | number>('all');
  const [inspectPage, setInspectPage] = useState<number>(1);

  // Pre-loaded Past Paper local overrides (edits & deletes)
  const [deletedIds, setDeletedIds] = useState<Set<string>>(() => readDeletedPastPaperIds());
  const [editedMap, setEditedMap] = useState<Record<string, PastPaperQuestion>>(() => readEditedPastPapers());

  // Inline Edit State inside Unit Inspection Modal
  const [editingUnitQId, setEditingUnitQId] = useState<string | null>(null);
  const [editQPrompt, setEditQPrompt] = useState('');
  const [editQOptions, setEditQOptions] = useState<string[]>(['', '', '', '', '']);
  const [editQCorrect, setEditQCorrect] = useState(0);
  const [editQAnswer, setEditQAnswer] = useState('');
  const [editQDiagramImg, setEditQDiagramImg] = useState<string | undefined>(undefined);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);

  const streamSubjects = STREAMS.find((s) => s.id === stream)?.subjects || [];
  const units =
    syllabusUnits[subject] && syllabusUnits[subject].length > 0
      ? syllabusUnits[subject]
      : getClientUnitsForSubject(subject);
  const activeUnit = selectedUnit && units.includes(selectedUnit) ? selectedUnit : units[0] || '';

  const isUnlocked = (subj: string, unit: string): boolean => {
    const key = `${subj}::${unit}`;
    return typeof unitLocks[key] === 'boolean' ? unitLocks[key] : true;
  };

  const unitCounts = useMemo(() => {
    const counts: Record<string, { mcq: number; structured: number; essay: number; total: number }> = {};
    units.forEach((u, idx) => {
      counts[u] = getUnitPastPaperCounts(stream, subject, u, idx, questions, deletedIds);
    });
    return counts;
  }, [units, stream, subject, questions, deletedIds]);

  const activeUnitPreviewPage = useMemo(() => {
    if (!activeUnit) return { items: [], totalMatched: 0, totalPages: 1, page: 1 };
    const idx = Math.max(0, units.indexOf(activeUnit));
    return getUnitPastPaperPage({
      stream,
      subject,
      unit: activeUnit,
      unitIndex: idx,
      dbQuestions: questions,
      deletedIds,
      editedMap,
      typeFilter: 'all',
      mediumFilter: 'all',
      yearFilter: 'all',
      page: 1,
      pageSize: 6,
    });
  }, [units, stream, subject, activeUnit, questions, deletedIds, editedMap]);

  const activeUnitQuestions = activeUnitPreviewPage.items;
  const activeUnitTotal = activeUnitPreviewPage.totalMatched;

  const handleDeleteAnyUnitQuestion = async (q: PastPaperQuestion) => {
    if (q.id.startsWith('pp-bank::')) {
      const next = addDeletedPastPaperId(q.id);
      setDeletedIds(new Set(next));
      onNotice('Pre-loaded question removed from this unit.');
      return;
    }
    await onDeleteQuestion(q.id);
  };

  const handleStartEditUnitQuestion = (q: PastPaperQuestion) => {
    setEditingUnitQId(q.id);
    setEditQPrompt(q.prompt || '');
    const opts = Array.isArray(q.options) ? [...q.options] : [];
    while (opts.length < 5) opts.push('');
    setEditQOptions(opts.slice(0, 5));
    setEditQCorrect(typeof q.correctOptionIndex === 'number' ? q.correctOptionIndex : 0);
    setEditQAnswer(q.structuredAnswer || q.explanation || '');
    setEditQDiagramImg(q.diagramImageUrl);
  };

  const handleSaveEditUnitQuestion = async (q: PastPaperQuestion) => {
    const trimmed = editQPrompt.trim();
    if (!trimmed) {
      onNotice('Question text cannot be empty.');
      return;
    }
    const updated: PastPaperQuestion = {
      ...q,
      prompt: trimmed,
      options: q.type === 'mcq' ? editQOptions.map((o) => o.trim()) : undefined,
      correctOptionIndex: q.type === 'mcq' ? editQCorrect : undefined,
      structuredAnswer: q.type !== 'mcq' ? editQAnswer.trim() : undefined,
      explanation: editQAnswer.trim() || q.explanation,
      diagramImageUrl: editQDiagramImg,
    };
    const nextEdits = saveEditedPastPaper(updated);
    setEditedMap(nextEdits);
    setEditingUnitQId(null);

    if (!q.id.startsWith('pp-bank::')) {
      try {
        await fetch(`/api/owner/questions/${q.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(updated),
        });
        await onQuestionsChanged();
      } catch {
        // Local edit still saved
      }
    }
    onNotice('Past paper question updated.');
  };

  const handleToggleUnitLock = async (unitName: string, nextUnlocked: boolean) => {
    setTogglingUnit(unitName);
    try {
      const resp = await fetch('/api/owner/units/lock', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          subject,
          unit: unitName,
          unlocked: nextUnlocked,
        }),
      });
      const data = (await resp.json()) as {
        unitLocks?: Record<string, boolean>;
        error?: string;
      };
      if (!resp.ok) {
        onNotice(data.error || 'Could not update unit lock.');
        return;
      }
      if (data.unitLocks) {
        onUnitLocksChange(data.unitLocks);
      }
      onNotice(
        `${unitName} (${subject}) is now ${nextUnlocked ? 'Unlocked for Students' : 'Locked (Coming Soon)'}.`
      );
    } catch {
      onNotice('Network error updating unit lock.');
    } finally {
      setTogglingUnit(null);
    }
  };

  const handlePickPdf = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPdfDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  // Step 1: Extract & Auto-Sort via AI — DO NOT publish yet; open Review & Verify modal
  const handleExtractForReview = async () => {
    if (!pdfDataUrl) return;
    setExtracting(true);
    setUploadStatus(null);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 60000);
    try {
      const resp = await fetch('/api/admin/ai-parse', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          pdfBase64: pdfDataUrl,
          stream,
          subject,
          year: uploadYear,
          medium: uploadMedium,
          paperPart: uploadPart,
        }),
        signal: controller.signal,
      });
      const rawTextResp = await resp.text();
      let data: {
        error?: string;
        questions?: PendingExtractedQuestion[];
      } = {};
      try {
        data = JSON.parse(rawTextResp) as typeof data;
      } catch {
        const msg =
          resp.status === 413
            ? 'PDF file is too large (exceeds 50MB limit). Please compress the PDF and try again.'
            : 'Server returned an unexpected response during extraction. Please retry.';
        setUploadStatus({ kind: 'error', text: msg });
        onNotice(msg);
        return;
      }
      if (!resp.ok || !data.questions) {
        const msg = data.error || 'Could not extract questions from PDF.';
        setUploadStatus({ kind: 'error', text: msg });
        onNotice(msg);
        return;
      }
      if (data.questions.length === 0) {
        const msg = 'No questions were detected in this PDF. Please check that the PDF contains readable text or clear scanned pages.';
        setUploadStatus({ kind: 'error', text: msg });
        onNotice(msg);
        return;
      }
      setReviewQuestions(data.questions);
      setReviewOpen(true);
      onNotice(
        `Extracted ${data.questions.length} question(s). Please review and verify each assigned unit before publishing.`
      );
    } catch (err) {
      const isTimeout = err instanceof DOMException && err.name === 'AbortError';
      const msg = isTimeout
        ? 'PDF extraction took longer than 60 seconds and was stopped so it would not hang. Please try a smaller PDF or retry.'
        : 'Network error extracting PDF questions. Please try again.';
      setUploadStatus({ kind: 'error', text: msg });
      onNotice(msg);
    } finally {
      window.clearTimeout(timeoutId);
      setExtracting(false);
    }
  };

  // Manual Unit override for any extracted question
  const handleChangeQuestionUnit = (index: number, nextUnit: string) => {
    setReviewQuestions((prev) =>
      prev.map((q, idx) => (idx === index ? { ...q, unit: nextUnit } : q))
    );
  };

  const handleRemoveReviewQuestion = (index: number) => {
    setReviewQuestions((prev) => prev.filter((_, idx) => idx !== index));
  };

  // Step 2: Final Confirm & Publish all verified questions in one fast bulk request
  const handleConfirmPublish = async () => {
    if (reviewQuestions.length === 0) return;
    setPublishing(true);
    try {
      const saveResp = await fetch('/api/owner/questions/bulk', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          questions: reviewQuestions.map((item) => ({
            ...item,
            stream,
            subject,
            year: item.year || uploadYear,
            medium: item.medium || uploadMedium,
            paperPart: item.paperPart || uploadPart,
            isPastPaper: true,
          })),
        }),
      });
      const data = (await saveResp.json()) as {
        savedCount?: number;
        trilingualCount?: number;
        error?: string;
      };
      if (!saveResp.ok) {
        const msg = data.error || 'Could not publish questions to units.';
        setUploadStatus({ kind: 'error', text: msg });
        onNotice(msg);
        return;
      }
      const savedCount = data.savedCount ?? reviewQuestions.length;
      const touchedUnits = new Set(reviewQuestions.map((q) => q.unit)).size;
      const firstUnit = reviewQuestions[0]?.unit;
      setReviewOpen(false);
      setReviewQuestions([]);
      setPdfDataUrl(null);
      setPdfName('');
      if (firstUnit) setSelectedUnit(firstUnit);
      await onQuestionsChanged();
      const trilingualNote = data.trilingualCount
        ? ` (including ${data.trilingualCount} English & Tamil auto-translations)`
        : uploadMedium === 'Sinhala'
        ? ' (Trilingual Auto-Published)'
        : '';
      const successMsg = `Published ${savedCount} verified question(s) into ${touchedUnits} syllabus unit(s)${trilingualNote}. Click "View Questions" on any unit card below to inspect them.`;
      setUploadStatus({ kind: 'success', text: successMsg });
      onNotice(successMsg);
    } catch {
      const msg = 'Network error publishing verified questions.';
      setUploadStatus({ kind: 'error', text: msg });
      onNotice(msg);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Subject Selector + General Past Paper PDF Upload (NOT locked to a single unit) */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              Past Papers &amp; Syllabus Units Manager
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Upload a full Past Paper PDF for any Subject, Year, Medium, and Paper Type. AI sorts every question into its syllabus unit for your verification before publishing.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={stream}
              onChange={(e) => {
                const next = e.target.value as StreamId;
                setStream(next);
                const first = STREAMS.find((s) => s.id === next)?.subjects[0] || '';
                setSubject(first);
                setSelectedUnit('');
              }}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-medium"
            >
              {STREAMS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                setSelectedUnit('');
              }}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-semibold"
            >
              {streamSubjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* General Past Paper PDF Upload Box (Auto-Sorts Across All Units) */}
        <div className="rounded-xl border border-dashed border-blue-500/40 bg-blue-600/5 p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
            <Sparkles className="h-4 w-4 text-blue-500" />
            <span>Upload Past Paper PDF — AI Auto-Sort &amp; Review ({subject})</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={uploadYear}
              onChange={(e) => setUploadYear(Number(e.target.value))}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono-tabular"
            >
              {EXAM_YEARS.map((y) => (
                <option key={y} value={y}>{y} A/L</option>
              ))}
            </select>
            <select
              value={uploadMedium}
              onChange={(e) => setUploadMedium(e.target.value as Medium)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
            >
              {MEDIUMS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
            <select
              value={uploadPart}
              onChange={(e) => setUploadPart(e.target.value as PaperPart)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium"
            >
              <option value="Paper I - 50 MCQs">Paper I - 50 MCQs</option>
              <option value="Paper II - Part A Structured">Paper II - Part A Structured</option>
              <option value="Paper II - Part B Essay">Paper II - Part B Essay</option>
            </select>
          </div>

          {uploadMedium === 'Sinhala' && (
            <div className="rounded-lg bg-blue-500/10 border border-blue-500/20 px-3 py-1.5 text-[11px] text-blue-700 dark:text-blue-300 font-medium flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-blue-500 shrink-0" />
              <span>Trilingual Auto-Publishing: Sinhala uploads will automatically be translated into English &amp; Tamil upon publishing.</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500">
              <Upload className="h-3.5 w-3.5 text-blue-500" />
              <span>{pdfName || 'Choose Past Paper PDF'}</span>
              <input
                type="file"
                accept="application/pdf"
                onChange={handlePickPdf}
                className="hidden"
              />
            </label>

            <button
              type="button"
              disabled={!pdfDataUrl || extracting}
              onClick={() => void handleExtractForReview()}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {extracting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              <span>{extracting ? 'Analyzing & Sorting...' : 'Extract & Review Units'}</span>
            </button>
          </div>

          {uploadStatus && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                uploadStatus.kind === 'success'
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-red-500/35 bg-red-500/10 text-red-700 dark:text-red-300'
              }`}
            >
              {uploadStatus.text}
            </div>
          )}
        </div>

        {/* Full List of Official Syllabus Units */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              All Syllabus Units · {subject} ({units.length} Units)
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {units.map((unitName, uIdx) => {
              const unlocked = isUnlocked(subject, unitName);
              const active = activeUnit === unitName;
              const stat = unitCounts[unitName] || { mcq: 0, structured: 0, essay: 0, total: 0 };
              const isToggling = togglingUnit === unitName;
              const parts = unitName.split('·');
              const unitCode = parts[0]?.trim() || `Unit ${String(uIdx + 1).padStart(2, '0')}`;
              const unitTitle = parts[1]?.trim() || unitName;

              return (
                <div
                  key={unitName}
                  onClick={() => {
                    setSelectedUnit(unitName);
                    setInspectModalUnit(unitName);
                    setInspectFilter('all');
                    setInspectMedium('all');
                    setInspectYear('all');
                    setInspectPage(1);
                  }}
                  className={`cursor-pointer rounded-xl border p-3.5 transition-colors space-y-2.5 ${
                    active
                      ? 'border-blue-500 bg-blue-600/8'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 hover:border-slate-400'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <span className="inline-block font-mono-tabular text-[10px] font-bold uppercase text-blue-600 dark:text-blue-400">
                        {unitCode}
                      </span>
                      <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                        {unitTitle}
                      </p>
                      <p className="font-mono-tabular text-[10px] text-slate-500 dark:text-slate-400">
                        MCQ {stat.mcq} · Struct {stat.structured} · Essay {stat.essay}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isToggling}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleToggleUnitLock(unitName, !unlocked);
                      }}
                      className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                        unlocked
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/25'
                      }`}
                    >
                      {isToggling ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : unlocked ? (
                        <Unlock className="h-3 w-3" />
                      ) : (
                        <Lock className="h-3 w-3" />
                      )}
                      <span>{unlocked ? 'Unlocked' : 'Locked'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedUnit(unitName);
                        setInspectModalUnit(unitName);
                        setInspectFilter('all');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
                    >
                      <Eye className="h-3 w-3 text-blue-500" />
                      <span>View Questions</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Selected Unit Questions Panel */}
      {activeUnit && (
        <div className="rounded-2xl border border-blue-500/25 bg-white dark:bg-[#111827] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600/12 text-blue-600 dark:text-blue-400 shrink-0">
                <BookOpen className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                  {activeUnit}
                </h3>
                <p className="text-xs text-slate-500">
                  {subject} · {activeUnitTotal} past paper question(s) (2011–2026 A/L)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onAddQuestionForUnit(stream, subject, activeUnit)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Question</span>
              </button>

              <button
                type="button"
                disabled={togglingUnit === activeUnit}
                onClick={() =>
                  void handleToggleUnitLock(activeUnit, !isUnlocked(subject, activeUnit))
                }
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold border transition-colors ${
                  isUnlocked(subject, activeUnit)
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20'
                    : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20'
                }`}
              >
                {isUnlocked(subject, activeUnit) ? (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    <span>Lock Unit</span>
                  </>
                ) : (
                  <>
                    <Unlock className="h-3.5 w-3.5" />
                    <span>Unlock Unit</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {activeUnitQuestions.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-4">
              No past paper questions in this unit yet. Upload a Past Paper PDF above to auto-sort questions here.
            </p>
          ) : (
            <div className="space-y-2.5">
              {activeUnitQuestions.map((q, idx) => (
                <div
                  key={q.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular text-slate-500">
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        {q.year} A/L
                      </span>
                      {q.originalQLabel && (
                        <span className="text-blue-600 dark:text-blue-400 font-semibold">
                          {q.originalQLabel}
                        </span>
                      )}
                      <span>·</span>
                      <span className="uppercase">{q.type}</span>
                      <span>·</span>
                      <span>{q.medium}</span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-100 line-clamp-2">
                      {q.prompt}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteAnyUnitQuestion(q)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/10 hover:text-red-500 shrink-0"
                    aria-label="Delete question"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* REVIEW & VERIFY MODAL (Manual Unit Correction + Final Publish) */}
      {reviewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Review &amp; Verify Extracted Questions ({reviewQuestions.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {subject} · {uploadYear} A/L · {uploadMedium} · {uploadPart} — Verify or change the assigned syllabus unit for each question before publishing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewOpen(false)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close review modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Assigned Unit Breakdown Summary */}
            {uploadMedium === 'Sinhala' && (
              <div className="border-b border-slate-200 dark:border-slate-800 bg-emerald-500/10 px-5 py-2 flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                <Sparkles className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span>Trilingual Publishing Active: Upon clicking &ldquo;Confirm &amp; Publish&rdquo;, all Sinhala questions will automatically be translated into English &amp; Tamil, populating all 3 mediums simultaneously.</span>
              </div>
            )}
            <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 px-5 py-2.5 flex flex-wrap items-center gap-2">
              {Object.entries(
                reviewQuestions.reduce<Record<string, number>>((acc, q) => {
                  acc[q.unit] = (acc[q.unit] || 0) + 1;
                  return acc;
                }, {})
              ).map(([uName, cnt]) => (
                <span
                  key={uName}
                  className="inline-flex items-center gap-1 rounded-lg border border-blue-500/30 bg-blue-500/10 px-2.5 py-1 text-[11px] font-semibold text-blue-700 dark:text-blue-300"
                >
                  <span>{uName.split('·')[0].trim()}</span>
                  <span className="font-mono-tabular">({cnt})</span>
                </span>
              ))}
            </div>

            {/* Scrollable Question List Grouped by Assigned Unit (with Per-Question Unit Dropdown) */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {Object.entries(
                reviewQuestions.reduce<
                  Record<string, Array<{ item: PendingExtractedQuestion; idx: number }>>
                >((acc, item, idx) => {
                  const key = item.unit || units[0] || 'Unit 01 · General';
                  if (!acc[key]) acc[key] = [];
                  acc[key].push({ item, idx });
                  return acc;
                }, {})
              ).map(([unitName, group]) => (
                <div
                  key={unitName}
                  className="rounded-2xl border border-blue-500/25 bg-blue-600/5 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-blue-500/20 pb-2">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-blue-700 dark:text-blue-400">
                      {unitName}
                    </h4>
                    <span className="font-mono-tabular text-[11px] font-bold text-blue-600 dark:text-blue-400">
                      {group.length} question(s)
                    </span>
                  </div>

                  {group.map(({ item, idx }) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/80 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular text-slate-500">
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            Q{String(idx + 1).padStart(2, '0')} · [{item.year} A/L]
                          </span>
                          <span className="uppercase">{item.type}</span>
                          <span>·</span>
                          <span>{item.medium}</span>
                        </div>

                        <div className="flex items-center gap-2">
                          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                            Unit:
                          </label>
                          <select
                            value={item.unit}
                            onChange={(e) => handleChangeQuestionUnit(idx, e.target.value)}
                            className="rounded-lg border border-blue-500/40 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white max-w-[260px]"
                          >
                            {units.map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleRemoveReviewQuestion(idx)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/10 hover:text-red-500"
                            aria-label="Remove question"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="text-xs sm:text-sm font-medium text-slate-900 dark:text-white leading-relaxed">
                        {item.prompt}
                      </p>

                      {item.diagramSvg && (
                        <div
                          className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-[#0F172A] p-2 max-w-md"
                          dangerouslySetInnerHTML={{ __html: item.diagramSvg }}
                        />
                      )}

                      {item.type === 'mcq' && item.options && item.options.length > 0 && (
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                          {item.options.map((opt, oIdx) => {
                            const isAns = item.correctOptionIndex === oIdx;
                            return (
                              <li
                                key={oIdx}
                                className={`rounded-lg border px-2.5 py-1.5 ${
                                  isAns
                                    ? 'border-emerald-500 bg-emerald-500/12 font-semibold text-emerald-800 dark:text-emerald-200'
                                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                ({oIdx + 1}) {opt}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>

            {/* Modal Footer with Confirm & Publish Button */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-5 py-4">
              <button
                type="button"
                onClick={() => setReviewOpen(false)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel (Do Not Publish)
              </button>

              <button
                type="button"
                disabled={publishing || reviewQuestions.length === 0}
                onClick={() => void handleConfirmPublish()}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {publishing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                <span>
                  {publishing
                    ? 'Publishing to Units...'
                    : `Confirm & Publish to Units (${reviewQuestions.length})`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* UNIT QUESTIONS INSPECTION MODAL */}
      {inspectModalUnit && (() => {
        const uIdx = Math.max(0, units.indexOf(inspectModalUnit));
        const unitStat = unitCounts[inspectModalUnit] || { mcq: 0, structured: 0, essay: 0, total: 0 };
        const pagedResult = getUnitPastPaperPage({
          stream,
          subject,
          unit: inspectModalUnit,
          unitIndex: uIdx,
          dbQuestions: questions,
          deletedIds,
          editedMap,
          typeFilter: inspectFilter,
          mediumFilter: inspectMedium,
          yearFilter: inspectYear,
          page: inspectPage,
          pageSize: 25,
        });
        const filteredModalQs = pagedResult.items;

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-2 sm:p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] shadow-2xl overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {inspectModalUnit}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {subject} · MCQ {unitStat.mcq} · Struct {unitStat.structured} · Essay {unitStat.essay} (2011–2026 A/L)
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setInspectModalUnit(null);
                      onAddQuestionForUnit(stream, subject, inspectModalUnit);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Question</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInspectModalUnit(null);
                      setEditingUnitQId(null);
                    }}
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    aria-label="Close unit modal"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Type, Medium & Year Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-4 sm:px-5 py-2.5">
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  {(
                    [
                      { id: 'all', label: `All (${unitStat.total})` },
                      { id: 'mcq', label: `MCQ (${unitStat.mcq})` },
                      { id: 'structured', label: `Struct (${unitStat.structured})` },
                      { id: 'essay', label: `Essay (${unitStat.essay})` },
                    ] as Array<{ id: 'all' | 'mcq' | 'structured' | 'essay'; label: string }>
                  ).map((ft) => (
                    <button
                      key={ft.id}
                      type="button"
                      onClick={() => {
                        setInspectFilter(ft.id);
                        setInspectPage(1);
                      }}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                        inspectFilter === ft.id
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                      }`}
                    >
                      {ft.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    value={inspectYear === 'all' ? 'all' : String(inspectYear)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setInspectYear(val === 'all' ? 'all' : Number(val));
                      setInspectPage(1);
                    }}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold font-mono-tabular text-slate-800 dark:text-slate-100"
                    aria-label="Filter by Exam Year"
                  >
                    <option value="all">All Years (2011–2026)</option>
                    {PAST_PAPER_YEARS.map((y) => (
                      <option key={y} value={String(y)}>
                        {y} A/L
                      </option>
                    ))}
                  </select>

                  {(['all', 'Sinhala', 'English', 'Tamil'] as const).map((med) => (
                    <button
                      key={med}
                      type="button"
                      onClick={() => {
                        setInspectMedium(med);
                        setInspectPage(1);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        inspectMedium === med
                          ? 'bg-emerald-600 text-white'
                          : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                      }`}
                    >
                      {med === 'all' ? 'All Mediums' : med}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
                {filteredModalQs.length === 0 ? (
                  <p className="text-sm text-slate-500 text-center py-10">
                    No matching questions for the selected filters.
                  </p>
                ) : (
                  filteredModalQs.map((q) => {
                    const isEditing = editingUnitQId === q.id;
                    return (
                      <div
                        key={q.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/60 p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular text-slate-500">
                            <span className="font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 border border-emerald-500/30 rounded px-1.5 py-0.5">
                              {q.year} A/L
                            </span>
                            {q.originalQLabel && (
                              <span className="font-bold text-blue-700 dark:text-blue-300 bg-blue-500/12 border border-blue-500/30 rounded px-1.5 py-0.5">
                                {q.originalQLabel}
                              </span>
                            )}
                            <span className="uppercase font-semibold">{q.type}</span>
                            <span>·</span>
                            <span className="font-semibold text-slate-700 dark:text-slate-300">{q.medium}</span>
                          </div>

                          {!isEditing && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleStartEditUnitQuestion(q)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
                              >
                                <Pencil className="h-3 w-3 text-blue-500" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteAnyUnitQuestion(q)}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-[11px] font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/20"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>Delete</span>
                              </button>
                            </div>
                          )}
                        </div>

                        {isEditing ? (
                          <div className="space-y-2.5 pt-1">
                            <textarea
                              value={editQPrompt}
                              onChange={(e) => setEditQPrompt(e.target.value)}
                              rows={3}
                              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white"
                            />
                            {q.type === 'mcq' ? (
                              <div className="space-y-1.5">
                                {editQOptions.map((opt, oIdx) => (
                                  <div key={oIdx} className="flex items-center gap-2">
                                    <input
                                      type="radio"
                                      name={`unit-correct-${q.id}`}
                                      checked={editQCorrect === oIdx}
                                      onChange={() => setEditQCorrect(oIdx)}
                                      className="accent-emerald-600"
                                    />
                                    <span className="font-mono-tabular text-xs font-bold">({oIdx + 1})</span>
                                    <input
                                      type="text"
                                      value={opt}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setEditQOptions((prev) => {
                                          const next = [...prev];
                                          next[oIdx] = val;
                                          return next;
                                        });
                                      }}
                                      className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs"
                                    />
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <textarea
                                value={editQAnswer}
                                onChange={(e) => setEditQAnswer(e.target.value)}
                                rows={3}
                                placeholder="Marking scheme answer..."
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                              />
                            )}

                            {/* Question Diagram / Image Upload in Inline Edit */}
                            <div className="space-y-1.5 pt-1">
                              <label className="block text-[11px] font-semibold text-slate-500">
                                Question Diagram / Image (Optional)
                              </label>
                              {editQDiagramImg ? (
                                <div className="flex items-center gap-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2">
                                  <img
                                    src={editQDiagramImg}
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
                                            if (typeof r.result === 'string') setEditQDiagramImg(r.result);
                                          };
                                          r.readAsDataURL(file);
                                        }}
                                        className="hidden"
                                      />
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() => setEditQDiagramImg(undefined)}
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
                                        if (typeof r.result === 'string') setEditQDiagramImg(r.result);
                                      };
                                      r.readAsDataURL(file);
                                    }}
                                    className="hidden"
                                  />
                                </label>
                              )}
                            </div>

                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingUnitQId(null)}
                                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1 text-xs font-semibold"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleSaveEditUnitQuestion(q)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
                              >
                                <Save className="h-3 w-3" />
                                <span>Save</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <p className="text-xs sm:text-sm font-medium text-slate-900 dark:text-white leading-relaxed whitespace-pre-line">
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

                            {q.diagramSvg && (
                              <div
                                className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-[#0F172A] p-2 max-w-md"
                                dangerouslySetInnerHTML={{ __html: q.diagramSvg }}
                              />
                            )}

                            {q.type === 'mcq' && q.options && q.options.length > 0 && (
                              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                                {q.options.map((opt, oIdx) => (
                                  <li
                                    key={oIdx}
                                    className={`rounded-lg border px-2.5 py-1.5 ${
                                      q.correctOptionIndex === oIdx
                                        ? 'border-emerald-500 bg-emerald-500/12 font-semibold text-emerald-900 dark:text-emerald-200'
                                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                                    }`}
                                  >
                                    ({oIdx + 1}) {opt}
                                  </li>
                                ))}
                              </ul>
                            )}

                            {q.structuredAnswer && (
                              <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/8 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 whitespace-pre-line">
                                <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                                  Answer:{' '}
                                </span>
                                {q.structuredAnswer}
                              </div>
                            )}

                            {q.type === 'mcq' && q.explanation && (
                              <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/6 px-3 py-2 text-xs text-slate-700 dark:text-slate-200">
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

              {/* Fast Pagination Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-5 py-3 text-xs">
                <span className="font-mono-tabular text-slate-600 dark:text-slate-400">
                  Page {pagedResult.page} of {pagedResult.totalPages} · {pagedResult.totalMatched} matching question(s)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={pagedResult.page <= 1}
                    onClick={() => setInspectPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:border-blue-500"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={pagedResult.page >= pagedResult.totalPages}
                    onClick={() => setInspectPage((p) => Math.min(pagedResult.totalPages, p + 1))}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:border-blue-500"
                  >
                    Next
                  </button>
                </div>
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
