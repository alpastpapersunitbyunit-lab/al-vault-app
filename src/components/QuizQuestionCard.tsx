import { useState } from 'react';
import { CheckCircle2, Eye, Languages, Loader2, Pencil, Sparkles, Trash2, X, XCircle } from 'lucide-react';
import { WatermarkOverlay } from './WatermarkOverlay.tsx';
import type { QuestionRecord, StudentRecord } from '../types/vault.ts';

interface QuizQuestionCardProps {
  question: QuestionRecord;
  index: number;
  student?: StudentRecord;
  isOwner?: boolean;
  onExplainWithAi: (question: QuestionRecord) => void;
  onEdit?: (question: QuestionRecord) => void;
  onDelete?: (questionId: string) => void;
  onTranslate?: (question: QuestionRecord, targetLanguage: 'English' | 'Tamil') => void;
  translatingLang?: 'English' | 'Tamil' | null;
  hasEnglishTranslation?: boolean;
  hasTamilTranslation?: boolean;
}

export function QuizQuestionCard({
  question,
  index,
  student,
  isOwner,
  onExplainWithAi,
  onEdit,
  onDelete,
  onTranslate,
  translatingLang = null,
  hasEnglishTranslation = false,
  hasTamilTranslation = false,
}: QuizQuestionCardProps) {
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);

  const isCorrect =
    question.type === 'mcq' &&
    selectedOption !== null &&
    selectedOption === question.correctOptionIndex;

  return (
    <article className="protected-content relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6">
      {!isOwner && <WatermarkOverlay student={student} />}

      <div className="relative z-20 space-y-4">
        {/* Top Metadata (Zero-pill clean text) */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-mono-tabular font-semibold text-blue-600 dark:text-blue-400">
              Q{String(index + 1).padStart(2, '0')}
            </span>
            <span aria-hidden="true">·</span>
            <span>{question.subject}</span>
            <span aria-hidden="true">·</span>
            <span>{question.unit}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{question.year}</span>
            <span aria-hidden="true">·</span>
            <span>{question.medium}</span>
          </div>

          {isOwner && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onEdit?.(question)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Pencil className="h-3 w-3" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={() => onDelete?.(question.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 px-2.5 py-1 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10"
              >
                <Trash2 className="h-3 w-3" />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>

        {/* Question Prompt */}
        {question.prompt?.trim() ? (
          <p className="text-sm sm:text-base font-medium leading-relaxed text-slate-900 dark:text-slate-100">
            {question.prompt}
          </p>
        ) : (
          <p className="text-xs italic text-slate-500 dark:text-slate-400">
            Image-based {question.medium} question (see image below)
          </p>
        )}

        {/* Optional Uploaded Diagram Image or Preserved SVG Diagram */}
        {question.diagramImageUrl && (
          <div className="relative group inline-block max-w-full">
            <img
              src={question.diagramImageUrl}
              alt="Question diagram"
              onClick={() => setLightboxImg(question.diagramImageUrl || null)}
              className="max-h-72 max-w-full rounded-xl border border-slate-200 dark:border-slate-800 object-contain cursor-zoom-in transition-all duration-200 hover:brightness-105 hover:shadow-md"
            />
            <span className="absolute bottom-2 right-2 rounded bg-black/75 px-2 py-0.5 text-[10px] text-white opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
              Click to zoom
            </span>
          </div>
        )}
        {question.diagramSvg && (
          <div
            className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-[#0F172A] p-2"
            dangerouslySetInnerHTML={{ __html: question.diagramSvg }}
          />
        )}

        {/* MCQ Options (Single-column mobile friendly) */}
        {question.type === 'mcq' && question.options && (
          <div className="space-y-2">
            {question.options.map((opt, optIdx) => {
              const chosen = selectedOption === optIdx;
              const isRightOpt = question.correctOptionIndex === optIdx;
              const revealRight = (selectedOption !== null || showAnswer) && isRightOpt;
              const revealWrong = chosen && !isRightOpt;
              const optLabel = opt?.trim() || `Option (${optIdx + 1})`;

              return (
                <button
                  key={optIdx}
                  type="button"
                  onClick={() => {
                    setSelectedOption(optIdx);
                    setShowAnswer(true);
                  }}
                  className={`w-full flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-all min-h-[44px] ${
                    revealRight
                      ? 'border-emerald-500 bg-emerald-500/12 text-slate-900 dark:text-white font-medium'
                      : revealWrong
                      ? 'border-red-500 bg-red-500/12 text-slate-900 dark:text-white'
                      : chosen
                      ? 'border-blue-500 bg-blue-500/10 text-slate-900 dark:text-white'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:border-blue-500/50'
                  }`}
                >
                  <span className="flex items-start gap-3">
                    <span className="font-mono-tabular text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                      ({optIdx + 1})
                    </span>
                    <span className={!opt?.trim() ? 'italic text-slate-400 dark:text-slate-500' : undefined}>
                      {optLabel}
                    </span>
                  </span>
                  {revealRight && <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />}
                  {revealWrong && <XCircle className="h-4 w-4 text-red-500 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}

        {/* Instant Feedback & Structured Answer */}
        {question.type === 'mcq' && selectedOption !== null && (
          <div
            className={`rounded-xl border p-4 text-sm ${
              isCorrect
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200'
            }`}
          >
            <p className="font-semibold">
              {isCorrect
                ? 'Correct Answer!'
                : `Not quite — Correct Option is (${(question.correctOptionIndex ?? 0) + 1}).`}
            </p>
            {question.explanation?.trim() && (
              <p className="mt-1.5 leading-relaxed opacity-95 whitespace-pre-line">
                {question.explanation}
              </p>
            )}
          </div>
        )}

        {question.type === 'structured' && showAnswer && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-slate-800 dark:text-slate-100 space-y-2">
            <p className="font-semibold text-emerald-700 dark:text-emerald-400">
              Marking Scheme Answer
            </p>
            {question.structuredAnswer && (
              <p className="leading-relaxed">{question.structuredAnswer}</p>
            )}
            {question.explanation?.trim() && (
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line pt-1 border-t border-emerald-500/20">
                {question.explanation}
              </p>
            )}
          </div>
        )}

        {/* Optional Visual Answer Explanation Diagram */}
        {showAnswer && question.explanationDiagramSvg && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
              Visual Explanation Diagram
            </p>
            <div
              className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-[#0F172A] p-2"
              dangerouslySetInnerHTML={{ __html: question.explanationDiagramSvg }}
            />
          </div>
        )}

        {/* Action Row */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {question.type === 'structured' && (
            <button
              type="button"
              onClick={() => setShowAnswer((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{showAnswer ? 'Hide Answer' : 'View Marking Scheme'}</span>
            </button>
          )}

          {isOwner && onTranslate && question.medium === 'Sinhala' && (
            <>
              <button
                type="button"
                disabled={translatingLang !== null}
                onClick={() => onTranslate(question, 'English')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50 transition-colors"
              >
                {translatingLang === 'English' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Languages className="h-3.5 w-3.5" />
                )}
                <span>
                  {translatingLang === 'English'
                    ? 'Translating...'
                    : hasEnglishTranslation
                    ? 'Re-translate to English'
                    : 'Translate to English'}
                </span>
              </button>

              <button
                type="button"
                disabled={translatingLang !== null}
                onClick={() => onTranslate(question, 'Tamil')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/35 bg-violet-500/10 px-3 py-2 text-xs font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-500/20 disabled:opacity-50 transition-colors"
              >
                {translatingLang === 'Tamil' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Languages className="h-3.5 w-3.5" />
                )}
                <span>
                  {translatingLang === 'Tamil'
                    ? 'Translating...'
                    : hasTamilTranslation
                    ? 'Re-translate to Tamil'
                    : 'Translate to Tamil'}
                </span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => onExplainWithAi(question)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600/12 border border-blue-500/25 px-3.5 py-2 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-600/20 transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Explain with AI Diagram</span>
          </button>
        </div>
      </div>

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
    </article>
  );
}
