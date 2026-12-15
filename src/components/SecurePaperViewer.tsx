import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FileText,
  ListChecks,
  Loader2,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { WatermarkOverlay } from './WatermarkOverlay.tsx';
import type { PaperRecord, QuestionRecord, StudentRecord } from '../types/vault.ts';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface SecurePaperViewerProps {
  paper: PaperRecord;
  questions?: QuestionRecord[];
  student?: StudentRecord;
  isOwner?: boolean;
  onClose: () => void;
}

type ReaderMode = 'pdf' | 'questions';

function dataUrlToUint8Array(dataUrl: string): Uint8Array | null {
  try {
    const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
    const binary = window.atob(base64.replace(/\s+/g, ''));
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export function SecurePaperViewer({
  paper,
  questions = [],
  student,
  isOwner,
  onClose,
}: SecurePaperViewerProps) {
  const [zoom, setZoom] = useState(100);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  const canDownload = Boolean(isOwner || paper.downloadAllowed);

  // Match extracted questions belonging to this paper (same subject, year, medium)
  const matchingQuestions = useMemo(() => {
    return questions.filter(
      (q) =>
        q.subject === paper.subject &&
        q.year === paper.year &&
        q.medium === paper.medium
    );
  }, [questions, paper.subject, paper.year, paper.medium]);

  const hasPdf = Boolean(paper.pdfDataUrl);
  const [mode, setMode] = useState<ReaderMode>(
    hasPdf ? 'pdf' : matchingQuestions.length > 0 ? 'questions' : 'pdf'
  );
  const [revealedAnswers, setRevealedAnswers] = useState<Record<string, boolean>>({});

  // Real Blob URL for "Open PDF in New Tab" & "Download PDF"
  const pdfBlobUrl = useMemo(() => {
    if (!paper.pdfDataUrl) return null;
    const bytes = dataUrlToUint8Array(paper.pdfDataUrl);
    if (!bytes) return null;
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const blob = new Blob([buffer], { type: 'application/pdf' });
    return URL.createObjectURL(blob);
  }, [paper.pdfDataUrl]);

  useEffect(() => {
    return () => {
      if (pdfBlobUrl) URL.revokeObjectURL(pdfBlobUrl);
    };
  }, [pdfBlobUrl]);

  // Mobile-compatible PDF.js canvas rendering
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const [pdfRendering, setPdfRendering] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [pdfPageCount, setPdfPageCount] = useState(0);

  useEffect(() => {
    if (mode !== 'pdf' || !paper.pdfDataUrl) return;
    const container = canvasContainerRef.current;
    if (!container) return;

    let cancelled = false;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    const renderPdf = async () => {
      setPdfRendering(true);
      setPdfError('');
      setPdfPageCount(0);
      container.innerHTML = '';

      const bytes = dataUrlToUint8Array(paper.pdfDataUrl!);
      if (!bytes) {
        if (!cancelled) {
          setPdfError('This PDF file could not be decoded for inline preview.');
          setPdfRendering(false);
        }
        return;
      }

      try {
        loadingTask = pdfjsLib.getDocument({ data: bytes });
        const pdfDoc = await loadingTask.promise;
        if (cancelled) return;
        setPdfPageCount(pdfDoc.numPages);

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const containerWidth = Math.max(container.clientWidth || 320, 280);
        const scaleFactor = zoom / 100;

        for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
          if (cancelled) break;
          const page = await pdfDoc.getPage(pageNum);
          const unscaledViewport = page.getViewport({ scale: 1 });
          const fitScale = (containerWidth - 16) / unscaledViewport.width;
          const viewport = page.getViewport({ scale: fitScale * scaleFactor });

          const pageWrap = document.createElement('div');
          pageWrap.className =
            'relative mx-auto overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-white shadow-sm';
          pageWrap.style.width = `${Math.floor(viewport.width)}px`;
          pageWrap.style.maxWidth = '100%';

          const pageBadge = document.createElement('div');
          pageBadge.className =
            'bg-slate-100 dark:bg-slate-800 px-3 py-1 text-[10px] font-mono-tabular font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700';
          pageBadge.textContent = `Page ${pageNum} of ${pdfDoc.numPages}`;
          pageWrap.appendChild(pageBadge);

          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = '100%';
          canvas.style.height = 'auto';
          canvas.style.display = 'block';
          pageWrap.appendChild(canvas);

          container.appendChild(pageWrap);

          if (ctx) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            await page.render({ canvasContext: ctx, canvas, viewport }).promise;
          }
        }
      } catch {
        if (!cancelled) {
          setPdfError(
            'Unable to render PDF pages directly on this browser. Switch to the Questions Reader or open the PDF in a new tab.'
          );
        }
      } finally {
        if (!cancelled) setPdfRendering(false);
      }
    };

    void renderPdf();

    return () => {
      cancelled = true;
      if (loadingTask) {
        void loadingTask.destroy();
      }
    };
  }, [mode, paper.pdfDataUrl, zoom]);

  const safeFilename = `${paper.title.replace(/[^a-zA-Z0-9_-]+/g, '_')}.pdf`;

  const handleDownload = () => {
    if (!canDownload) return;
    if (pdfBlobUrl) {
      const a = document.createElement('a');
      a.href = pdfBlobUrl;
      a.download = safeFilename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }

    const textLines = [
      paper.title,
      `Stream: ${paper.stream.toUpperCase()} | Subject: ${paper.subject} | Year: ${paper.year} | Medium: ${paper.medium}`,
      `Category: ${paper.category} | Marks: ${paper.totalMarks}`,
      student ? `Licensed to: ${student.studentId} — ${student.fullName} (NIC: ${student.nic})` : 'Owner Export',
      '',
      ...paper.pages.flatMap((p) => [
        `--- ${p.heading} ---`,
        ...p.body,
        p.formulaNote ? `Note: ${p.formulaNote}` : '',
        '',
      ]),
    ].join('\n');

    const blob = new Blob([textLines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${paper.id}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-950/90 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      {/* Viewer Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-800 bg-[#0F172A] px-3 sm:px-4 py-3 text-white">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm sm:text-base font-bold">{paper.title}</h2>
          <p className="text-[11px] sm:text-xs text-slate-400 truncate">
            {paper.subject} · {paper.year} · {paper.medium} · {paper.category}
            {pdfPageCount > 0 && mode === 'pdf' ? ` · ${pdfPageCount} pages` : ''}
          </p>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="hidden sm:flex items-center gap-1 rounded-lg bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(75, z - 15))}
              className="rounded p-1.5 text-slate-300 hover:bg-slate-700"
              aria-label="Zoom out"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="w-11 text-center font-mono-tabular text-xs">{zoom}%</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(160, z + 15))}
              className="rounded p-1.5 text-slate-300 hover:bg-slate-700"
              aria-label="Zoom in"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          {canDownload && pdfBlobUrl && (
            <a
              href={pdfBlobUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 sm:px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-700 whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Open PDF</span>
            </a>
          )}

          {canDownload ? (
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 sm:px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Download PDF</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 sm:px-3 py-2 text-xs text-slate-300 whitespace-nowrap">
              <Lock className="h-3.5 w-3.5 text-amber-400" />
              <span className="hidden sm:inline">Download Locked</span>
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-800 p-2 text-slate-300 hover:bg-slate-700 hover:text-white"
            aria-label="Close viewer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Reader Mode Switcher */}
      {hasPdf && matchingQuestions.length > 0 && (
        <div className="flex items-center justify-center gap-1.5 border-b border-slate-800 bg-[#111827] px-4 py-2">
          <button
            type="button"
            onClick={() => setMode('pdf')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              mode === 'pdf'
                ? 'bg-blue-600 text-white'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>PDF Pages</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('questions')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              mode === 'questions'
                ? 'bg-blue-600 text-white'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" />
            <span>Questions Reader ({matchingQuestions.length})</span>
          </button>
        </div>
      )}

      {/* Protected Paper Canvas */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-6 scrollbar-thin">
        <div className="protected-content relative mx-auto max-w-3xl overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] shadow-2xl">
          <WatermarkOverlay
            student={student}
            label={isOwner ? 'OWNER PREVIEW · LANKA A/L VAULT' : undefined}
          />

          <div className="relative z-20 p-4 sm:p-8 space-y-6">
            {/* Official Header */}
            <div className="border-b border-slate-200 dark:border-slate-800 pb-4 text-center space-y-1">
              <p className="text-[11px] font-semibold tracking-wider text-slate-500 dark:text-slate-400">
                Department of Examinations · Sri Lanka (Study Archive)
              </p>
              <h3 className="text-base sm:text-xl font-bold text-slate-900 dark:text-white">
                {paper.title}
              </h3>
              <p className="text-[11px] sm:text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                {paper.durationMinutes > 0 ? `Time: ${paper.durationMinutes} minutes · ` : ''}
                Total Marks: {paper.totalMarks} · {paper.medium} Medium
              </p>
            </div>

            {/* MODE 1: Interactive Questions Reader */}
            {mode === 'questions' && matchingQuestions.length > 0 && (
              <div className="space-y-4">
                {matchingQuestions.map((q, idx) => {
                  const revealed = Boolean(revealedAnswers[q.id]);
                  return (
                    <article
                      key={q.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/90 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular text-slate-500">
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {q.year} A/L
                        </span>
                        <span>Q{String(idx + 1).padStart(2, '0')}</span>
                        <span>·</span>
                        <span>{q.unit}</span>
                      </div>

                      <p className="text-sm leading-relaxed text-slate-900 dark:text-white whitespace-pre-line">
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

                      {q.type === 'mcq' && q.options && q.options.length > 0 && (
                        <ul className="space-y-1.5 text-xs sm:text-sm">
                          {q.options.map((opt, oIdx) => {
                            const isAns = revealed && q.correctOptionIndex === oIdx;
                            return (
                              <li
                                key={oIdx}
                                className={`rounded-lg border px-3 py-2 ${
                                  isAns
                                    ? 'border-emerald-500 bg-emerald-500/12 font-semibold text-emerald-900 dark:text-emerald-200'
                                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                ({oIdx + 1}) {opt}
                              </li>
                            );
                          })}
                        </ul>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setRevealedAnswers((prev) => ({
                            ...prev,
                            [q.id]: !prev[q.id],
                          }))
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
                      >
                        {revealed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                        <span>{revealed ? 'Hide Answer' : 'View Answer & Explanation'}</span>
                      </button>

                      {revealed && (
                        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/8 p-3 text-xs sm:text-sm space-y-2">
                          {q.structuredAnswer && (
                            <p className="font-medium text-slate-900 dark:text-white whitespace-pre-line">
                              {q.structuredAnswer}
                            </p>
                          )}
                          <p className="text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                            {q.explanation}
                          </p>
                          {q.explanationDiagramSvg && (
                            <div
                              className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-[#0F172A] p-2"
                              dangerouslySetInnerHTML={{ __html: q.explanationDiagramSvg }}
                            />
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            {/* MODE 2: Mobile-Compatible PDF.js Canvas Renderer */}
            {mode === 'pdf' && paper.pdfDataUrl && (
              <div className="space-y-4">
                {pdfRendering && (
                  <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 py-8 text-xs font-medium text-slate-600 dark:text-slate-300">
                    <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                    <span>Rendering PDF pages for mobile reading...</span>
                  </div>
                )}

                {pdfError && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-center space-y-3">
                    <p className="text-xs sm:text-sm text-amber-800 dark:text-amber-200">
                      {pdfError}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {matchingQuestions.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setMode('questions')}
                          className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                        >
                          Switch to Questions Reader
                        </button>
                      )}
                      {canDownload && pdfBlobUrl && (
                        <a
                          href={pdfBlobUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>Open PDF in New Tab</span>
                        </a>
                      )}
                    </div>
                  </div>
                )}

                <div
                  ref={canvasContainerRef}
                  className="space-y-4 overflow-x-auto"
                />
              </div>
            )}

            {/* Text Archive Fallback (when no PDF and no extracted questions) */}
            {!paper.pdfDataUrl && matchingQuestions.length === 0 && (
              paper.pages.map((page, idx) => (
                <section key={idx} className="space-y-3">
                  <h4 className="text-base font-bold text-slate-900 dark:text-white">
                    {page.heading}
                  </h4>
                  <div className="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {page.body.map((line, lIdx) => (
                      <p key={lIdx}>{line}</p>
                    ))}
                  </div>
                  {page.formulaNote && (
                    <div className="rounded-xl border border-blue-500/25 bg-blue-500/8 p-3.5 text-xs font-mono-tabular text-blue-700 dark:text-blue-300">
                      {page.formulaNote}
                    </div>
                  )}
                </section>
              ))
            )}

            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                Watermarked &amp; Protected Copy
              </span>
              <span className="font-mono-tabular">
                {student ? `${student.studentId} · NIC ${student.nic}` : 'Owner Preview'}
              </span>
            </div>
          </div>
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
    </div>
  );
}
