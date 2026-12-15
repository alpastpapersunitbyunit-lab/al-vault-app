import { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  Lock,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { CommentsSection } from './CommentsSection.tsx';
import {
  EXAM_YEARS,
  MEDIUMS,
  type Medium,
  type QuestionRecord,
} from '../types/vault.ts';

type PastPaperSubTab = 'mcq' | 'structured' | 'essay';

interface UnitWisePastPapersPanelProps {
  token?: string;
  currentUserId?: string;
  allowedSubjects: string[];
  syllabusUnits: Record<string, string[]>;
  unitLocks?: Record<string, boolean>;
  questions: QuestionRecord[];
  onExplainWithAi: (question: QuestionRecord) => void;
}

export function UnitWisePastPapersPanel({
  token,
  currentUserId = '',
  allowedSubjects,
  syllabusUnits,
  unitLocks = {},
  questions,
  onExplainWithAi,
}: UnitWisePastPapersPanelProps) {
  const [selectedSubject, setSelectedSubject] = useState(allowedSubjects[0] || '');
  const [selectedMedium, setSelectedMedium] = useState<'ALL' | Medium>('ALL');
  const [selectedYear, setSelectedYear] = useState<'ALL' | number>('ALL');
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);

  const unitList = useMemo(() => {
    const official = syllabusUnits[selectedSubject] || [];
    const fromQuestions = questions
      .filter((q) => q.subject === selectedSubject && !q.taqSet)
      .map((q) => q.unit);
    return Array.from(new Set([...official, ...fromQuestions]));
  }, [selectedSubject, syllabusUnits, questions]);

  const [selectedUnit, setSelectedUnit] = useState<string>('');
  const activeUnit =
    selectedUnit && unitList.includes(selectedUnit) ? selectedUnit : unitList[0] || '';

  const [subTab, setSubTab] = useState<PastPaperSubTab>('mcq');
  const [selectedOptions, setSelectedOptions] = useState<Record<string, number>>({});
  const [revealedAnswers, setRevealedAnswers] = useState<Record<string, boolean>>({});

  const isUnitUnlocked = (subj: string, unitName: string) => {
    const key = `${subj}::${unitName}`;
    return typeof unitLocks[key] === 'boolean' ? unitLocks[key] : true;
  };

  const activeUnitUnlocked = isUnitUnlocked(selectedSubject, activeUnit);

  // Only show Past Paper / unit-wise questions (completely separate from TAQ practice bank)
  const pastPaperQuestions = useMemo(() => {
    if (!activeUnitUnlocked) return [];
    return questions.filter((q) => {
      if (q.subject !== selectedSubject) return false;
      if (q.taqSet && !q.isPastPaper) return false;
      if (selectedMedium !== 'ALL' && q.medium !== selectedMedium) return false;
      if (selectedYear !== 'ALL' && q.year !== selectedYear) return false;
      if (activeUnit && q.unit !== activeUnit) return false;
      return true;
    });
  }, [questions, selectedSubject, selectedMedium, selectedYear, activeUnit, activeUnitUnlocked]);

  const tabCounts = useMemo(() => {
    return {
      mcq: pastPaperQuestions.filter((q) => q.type === 'mcq').length,
      structured: pastPaperQuestions.filter((q) => q.type === 'structured').length,
      essay: pastPaperQuestions.filter((q) => q.type === 'essay').length,
    };
  }, [pastPaperQuestions]);

  const visibleQuestions = useMemo(() => {
    return pastPaperQuestions
      .filter((q) => q.type === subTab)
      .sort((a, b) => b.year - a.year);
  }, [pastPaperQuestions, subTab]);

  // Total counts per unit (for showing badges on unit picker)
  const unitQuestionCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const q of questions) {
      if (q.subject !== selectedSubject) continue;
      if (q.taqSet && !q.isPastPaper) continue;
      if (selectedMedium !== 'ALL' && q.medium !== selectedMedium) continue;
      map[q.unit] = (map[q.unit] || 0) + 1;
    }
    return map;
  }, [questions, selectedSubject, selectedMedium]);

  const toggleAnswer = (questionId: string) => {
    setRevealedAnswers((prev) => ({
      ...prev,
      [questionId]: !prev[questionId],
    }));
  };

  return (
    <div className="space-y-5">
      {/* Subject Selector (3 Locked Subjects) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {allowedSubjects.map((subj) => {
            const active = selectedSubject === subj;
            return (
              <button
                key={subj}
                type="button"
                onClick={() => {
                  setSelectedSubject(subj);
                  setSelectedUnit('');
                }}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 hover:border-blue-500/60'
                }`}
              >
                {subj}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedYear === 'ALL' ? 'ALL' : String(selectedYear)}
            onChange={(e) => setSelectedYear(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 py-2 text-xs font-medium font-mono-tabular text-slate-800 dark:text-slate-100"
            aria-label="Filter by Exam Year"
          >
            <option value="ALL">All Years (2011–2026)</option>
            {EXAM_YEARS.map((y) => (
              <option key={y} value={String(y)}>
                {y} A/L
              </option>
            ))}
          </select>

          <select
            value={selectedMedium}
            onChange={(e) => setSelectedMedium(e.target.value as 'ALL' | Medium)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100"
          >
            <option value="ALL">All Mediums</option>
            {MEDIUMS.map((m) => (
              <option key={m} value={m}>
                {m} Medium
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Syllabus Unit Selector */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <BookOpen className="h-4 w-4 text-blue-500" />
          <span>Select Syllabus Unit ({selectedSubject})</span>
        </div>

        {unitList.length === 0 ? (
          <p className="text-xs text-slate-500">
            No syllabus units found for this subject yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {unitList.map((unitName) => {
              const active = activeUnit === unitName;
              const unlocked = isUnitUnlocked(selectedSubject, unitName);
              const count = unitQuestionCounts[unitName] || 0;
              return (
                <button
                  key={unitName}
                  type="button"
                  onClick={() => setSelectedUnit(unitName)}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs transition-colors ${
                    active
                      ? unlocked && count > 0
                        ? 'border-blue-500 bg-blue-600/10 text-blue-700 dark:text-blue-300 font-semibold'
                        : 'border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-semibold'
                      : unlocked && count > 0
                      ? 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900'
                      : 'border-slate-200/70 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <span className="truncate">{unitName}</span>
                  {unlocked && count > 0 ? (
                    <span className="font-mono-tabular text-[11px] shrink-0 text-emerald-600 dark:text-emerald-400 font-semibold">
                      {count}
                    </span>
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* If Unit is Locked OR Empty, show Coming Soon Card */}
      {!activeUnitUnlocked || pastPaperQuestions.length === 0 ? (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/8 p-10 text-center space-y-2.5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-500">
            <Lock className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Coming Soon
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            Questions for this unit are being prepared and will be unlocked soon.
          </p>
        </div>
      ) : (
        <>
          {/* 3 Sub-Tabs Inside Selected Unit */}
          <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-200/70 dark:bg-slate-900 p-1">
            {(
              [
                { id: 'mcq', label: `MCQ (Paper I) · ${tabCounts.mcq}` },
                { id: 'structured', label: `Structured (Paper II - A) · ${tabCounts.structured}` },
                { id: 'essay', label: `Essay (Paper II - B) · ${tabCounts.essay}` },
              ] as Array<{ id: PastPaperSubTab; label: string }>
            ).map((t) => {
              const active = subTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Question Cards */}
          {visibleQuestions.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-10 text-center space-y-2">
              <FileText className="mx-auto h-7 w-7 text-slate-400" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                No {subTab === 'mcq' ? 'MCQ' : subTab === 'structured' ? 'Structured' : 'Essay'} past paper questions sorted into this unit yet.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Check the other question tabs above or check back soon.
              </p>
            </div>
          ) : (
        <div className="space-y-4">
          {visibleQuestions.map((q, idx) => {
            const chosen = selectedOptions[q.id];
            const isRevealed = Boolean(revealedAnswers[q.id]);

            return (
              <article
                key={q.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
              >
                {/* Header Metadata */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-md bg-emerald-500/12 px-2.5 py-1 font-mono-tabular font-bold text-emerald-700 dark:text-emerald-300">
                      {q.year} A/L
                    </span>
                    <span className="font-mono-tabular font-semibold text-slate-500 dark:text-slate-400">
                      Q{String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600 dark:text-slate-300">{q.medium}</span>
                    {q.paperPart && (
                      <>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-500 dark:text-slate-400">{q.paperPart}</span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onExplainWithAi(q)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-600/8 px-3 py-1.5 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-600/15"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Ask AI Guru</span>
                  </button>
                </div>

                {/* Question Prompt (Strictly separated from Answer) */}
                <p className="text-sm sm:text-[15px] leading-relaxed text-slate-900 dark:text-white whitespace-pre-line">
                  {q.prompt}
                </p>

                {/* Preserved Question Diagram */}
                {q.diagramSvg && (
                  <div
                    className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-[#0F172A] p-2 max-w-xl"
                    dangerouslySetInnerHTML={{ __html: q.diagramSvg }}
                  />
                )}
                {q.diagramImageUrl && (
                  <div>
                    <img
                      src={q.diagramImageUrl}
                      alt="Question diagram"
                      onClick={() => setLightboxImg(q.diagramImageUrl || null)}
                      className="max-h-72 rounded-xl border border-slate-200 dark:border-slate-800 object-contain cursor-zoom-in hover:opacity-95 shadow-sm transition-opacity"
                    />
                    <p className="mt-1 text-[11px] text-slate-400 italic">Click image to zoom</p>
                  </div>
                )}

                {/* Interactive 5-option MCQ choices */}
                {q.type === 'mcq' && q.options && q.options.length > 0 && (
                  <div className="space-y-2">
                    {q.options.map((opt, optIdx) => {
                      const isPicked = chosen === optIdx;
                      const isCorrectOpt = q.correctOptionIndex === optIdx;
                      const showResult = isRevealed || chosen !== undefined;

                      let cls =
                        'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-800 dark:text-slate-200 hover:border-blue-500/50';
                      if (showResult && isCorrectOpt) {
                        cls =
                          'border-emerald-500 bg-emerald-500/12 text-emerald-900 dark:text-emerald-200 font-semibold';
                      } else if (showResult && isPicked && !isCorrectOpt) {
                        cls =
                          'border-red-500 bg-red-500/12 text-red-800 dark:text-red-200';
                      }

                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() =>
                            setSelectedOptions((prev) => ({
                              ...prev,
                              [q.id]: optIdx,
                            }))
                          }
                          className={`w-full flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs sm:text-sm transition-colors ${cls}`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span className="font-mono-tabular font-bold shrink-0">
                              ({optIdx + 1})
                            </span>
                            <span className="leading-snug">{opt}</span>
                          </div>
                          {showResult && isCorrectOpt && (
                            <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                          )}
                          {showResult && isPicked && !isCorrectOpt && (
                            <XCircle className="h-4 w-4 text-red-500 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Separate Official Answer & Explanation Toggle */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
                  <button
                    type="button"
                    onClick={() => toggleAnswer(q.id)}
                    className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition-colors"
                  >
                    {isRevealed ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                    <span>
                      {isRevealed
                        ? 'Hide Official Answer & Explanation'
                        : 'View Official Answer & Explanation'}
                    </span>
                  </button>

                  {isRevealed && (
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-4 space-y-3 text-xs sm:text-sm">
                      {q.type === 'mcq' && q.correctOptionIndex !== undefined && (
                        <p className="font-semibold text-emerald-800 dark:text-emerald-200">
                          Official Marking Scheme Answer: ({q.correctOptionIndex + 1})
                        </p>
                      )}

                      {(q.type === 'structured' || q.type === 'essay') && q.structuredAnswer && (
                        <div className="space-y-1">
                          <p className="font-semibold text-emerald-800 dark:text-emerald-200">
                            Official Marking Scheme Answer
                          </p>
                          <p className="text-slate-800 dark:text-slate-100 whitespace-pre-line leading-relaxed">
                            {q.structuredAnswer}
                          </p>
                        </div>
                      )}

                      <div className="space-y-1">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          Step-by-Step Explanation (විවරණය)
                        </p>
                        <p className="text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                          {q.explanation}
                        </p>
                      </div>

                      {q.explanationDiagramSvg && (
                        <div className="space-y-1.5 pt-1">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            Visual Solution Diagram
                          </p>
                          <div
                            className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-[#0F172A] p-2 max-w-xl"
                            dangerouslySetInnerHTML={{ __html: q.explanationDiagramSvg }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
          )}
        </>
      )}

      {token && selectedSubject && activeUnit && (
        <CommentsSection
          token={token}
          currentUserId={currentUserId}
          scopeType="unit"
          scopeId={`${selectedSubject}::${activeUnit}`}
          titleSuffix={`${selectedSubject} · ${activeUnit}`}
        />
      )}

      {/* Click-to-Zoom Lightbox Modal */}
      {lightboxImg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-md p-4 animate-in fade-in duration-150"
          onClick={() => setLightboxImg(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="relative max-w-5xl max-h-[90vh] overflow-hidden rounded-2xl bg-slate-900 border border-slate-800 p-2 shadow-2xl flex flex-col items-center justify-center"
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
              alt="Zoomed diagram"
              className="max-h-[85vh] w-auto object-contain mx-auto rounded-xl"
            />
          </div>
        </div>
      )}
    </div>
  );
}
