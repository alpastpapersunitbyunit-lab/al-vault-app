import React, { useEffect, useState } from 'react';
import { Columns2, Download, FileText, Loader2, Trash2, Upload, X } from 'lucide-react';
import {
  EXAM_YEARS,
  MEDIUMS,
  STREAMS,
  type FullPastPaperPairRecord,
  type Medium,
} from '../types/vault.ts';

interface FullPapersLibraryPanelProps {
  token: string;
  isOwner?: boolean;
  allowedSubjects?: string[];
  onNotice?: (msg: string) => void;
}

const ALL_SUBJECTS = Array.from(new Set(STREAMS.flatMap((s) => s.subjects)));

export function FullPapersLibraryPanel({
  token,
  isOwner = false,
  allowedSubjects,
  onNotice,
}: FullPapersLibraryPanelProps) {
  const subjects =
    allowedSubjects && allowedSubjects.length > 0 ? allowedSubjects : ALL_SUBJECTS;

  const [pairs, setPairs] = useState<FullPastPaperPairRecord[]>([]);
  const [loading, setLoading] = useState(false);

  // Filters
  const [filterSubject, setFilterSubject] = useState<string>('ALL');
  const [filterYear, setFilterYear] = useState<string>('ALL');
  const [filterMedium, setFilterMedium] = useState<string>('ALL');

  // Side-by-side Viewer Modal
  const [activePair, setActivePair] = useState<FullPastPaperPairRecord | null>(null);
  const [mobilePane, setMobilePane] = useState<'paper' | 'marking'>('paper');

  // Owner Uploader State
  const [showForm, setShowForm] = useState(false);
  const [subject, setSubject] = useState(subjects[0] || 'Physics');
  const [year, setYear] = useState(2025);
  const [paperPart, setPaperPart] = useState<'Paper I' | 'Paper II' | 'Paper I & II'>('Paper I');
  const [medium, setMedium] = useState<Medium>('Sinhala');
  const [title, setTitle] = useState('');
  const [paperPdfDataUrl, setPaperPdfDataUrl] = useState<string | null>(null);
  const [paperFileName, setPaperFileName] = useState('');
  const [markingPdfDataUrl, setMarkingPdfDataUrl] = useState<string | null>(null);
  const [markingFileName, setMarkingFileName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadPairs = async () => {
    setLoading(true);
    try {
      const resp = await fetch('/api/full-paper-pairs', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.ok) {
        const data = (await resp.json()) as { pairs?: FullPastPaperPairRecord[] };
        setPairs(data.pairs || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPairs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const readPdf = (file: File, kind: 'paper' | 'marking') => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (kind === 'paper') {
          setPaperPdfDataUrl(reader.result);
          setPaperFileName(file.name);
        } else {
          setMarkingPdfDataUrl(reader.result);
          setMarkingFileName(file.name);
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paperPdfDataUrl && !markingPdfDataUrl) return;
    setSubmitting(true);
    try {
      const resp = await fetch('/api/owner/full-paper-pairs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          subject,
          year,
          paperPart,
          medium,
          title: title.trim() || `${subject} ${year} — ${paperPart}`,
          paperPdfDataUrl: paperPdfDataUrl || undefined,
          paperFileName: paperFileName || undefined,
          markingPdfDataUrl: markingPdfDataUrl || undefined,
          markingFileName: markingFileName || undefined,
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { pair: FullPastPaperPairRecord };
        setPairs((prev) => [data.pair, ...prev]);
        setTitle('');
        setPaperPdfDataUrl(null);
        setPaperFileName('');
        setMarkingPdfDataUrl(null);
        setMarkingFileName('');
        setShowForm(false);
        onNotice?.('Past Paper & Marking Scheme uploaded.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    const resp = await fetch(`/api/owner/full-paper-pairs/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (resp.ok) {
      setPairs((prev) => prev.filter((p) => p.id !== id));
      onNotice?.('Paper pair removed.');
    }
  };

  const filtered = pairs.filter((p) => {
    if (filterSubject !== 'ALL' && p.subject !== filterSubject) return false;
    if (filterYear !== 'ALL' && String(p.year) !== filterYear) return false;
    if (filterMedium !== 'ALL' && p.medium !== filterMedium) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            Full A/L Past Papers &amp; Marking Schemes
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            View or download complete Past Paper PDFs side by side with their official Marking Schemes (2011–2026).
          </p>
        </div>

        {isOwner && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2.5 text-xs font-semibold text-white"
          >
            <Upload className="h-4 w-4" />
            <span>{showForm ? 'Close Uploader' : 'Upload Paper & Marking Scheme'}</span>
          </button>
        )}
      </div>

      {isOwner && showForm && (
        <form
          onSubmit={handleUpload}
          className="rounded-2xl border border-blue-500/30 bg-white dark:bg-[#111827] p-5 space-y-4"
        >
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Upload Past Paper + Matching Marking Scheme
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
            >
              {ALL_SUBJECTS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-mono-tabular"
            >
              {EXAM_YEARS.map((y) => (
                <option key={y} value={y}>{y} A/L</option>
              ))}
            </select>
            <select
              value={paperPart}
              onChange={(e) => setPaperPart(e.target.value as 'Paper I' | 'Paper II' | 'Paper I & II')}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
            >
              <option value="Paper I">Paper I</option>
              <option value="Paper II">Paper II</option>
              <option value="Paper I & II">Paper I &amp; II</option>
            </select>
            <select
              value={medium}
              onChange={(e) => setMedium(e.target.value as Medium)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
            >
              {MEDIUMS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Custom title (optional, e.g., Physics 2024 A/L — Paper I)"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-blue-500/50 bg-blue-500/8 px-3 py-3 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-500/15">
              <Upload className="h-4 w-4" />
              <span className="truncate">{paperFileName || 'Attach Question Paper PDF'}</span>
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => e.target.files?.[0] && readPdf(e.target.files[0], 'paper')}
                className="hidden"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-emerald-500/50 bg-emerald-500/8 px-3 py-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15">
              <Upload className="h-4 w-4" />
              <span className="truncate">{markingFileName || 'Attach Marking Scheme PDF'}</span>
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => e.target.files?.[0] && readPdf(e.target.files[0], 'marking')}
                className="hidden"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting || (!paperPdfDataUrl && !markingPdfDataUrl)}
            className="rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-5 py-2.5 text-xs font-semibold text-white"
          >
            {submitting ? 'Publishing...' : 'Publish Paper & Marking Scheme'}
          </button>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={filterSubject}
          onChange={(e) => setFilterSubject(e.target.value)}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 py-2 text-xs font-medium"
        >
          <option value="ALL">All Subjects</option>
          {subjects.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          value={filterYear}
          onChange={(e) => setFilterYear(e.target.value)}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 py-2 text-xs font-medium font-mono-tabular"
        >
          <option value="ALL">All Years (2011–2026)</option>
          {EXAM_YEARS.map((y) => (
            <option key={y} value={String(y)}>{y} A/L</option>
          ))}
        </select>
        <select
          value={filterMedium}
          onChange={(e) => setFilterMedium(e.target.value)}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 py-2 text-xs font-medium"
        >
          <option value="ALL">All Mediums</option>
          {MEDIUMS.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
          <span>Loading Past Papers &amp; Marking Schemes...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-12 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-500">
            <FileText className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Coming Soon — Will be uploaded by Admin shortly
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {isOwner
              ? 'Use the uploader above to pair full Past Paper PDFs with their official Marking Schemes (2011–2026).'
              : 'Official Full A/L Past Paper & Marking Scheme PDFs for this subject/year are currently being prepared and will be uploaded by the Admin shortly.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((pair) => (
            <div
              key={pair.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                  <span className="rounded bg-blue-500/15 px-2 py-0.5 text-blue-700 dark:text-blue-300">
                    {pair.subject}
                  </span>
                  <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-700 dark:text-emerald-300 font-mono-tabular">
                    {pair.year} A/L
                  </span>
                  <span className="text-slate-500">{pair.paperPart} · {pair.medium}</span>
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {pair.title}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {pair.paperPdfDataUrl ? 'Question Paper PDF Ready' : 'No Paper PDF'} ·{' '}
                  {pair.markingPdfDataUrl ? 'Marking Scheme PDF Ready' : 'No Marking Scheme'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setActivePair(pair);
                    setMobilePane(pair.paperPdfDataUrl ? 'paper' : 'marking');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs font-semibold text-white"
                >
                  <Columns2 className="h-3.5 w-3.5" />
                  <span>View Side-by-Side</span>
                </button>
                {pair.paperPdfDataUrl && (
                  <a
                    href={pair.paperPdfDataUrl}
                    download={pair.paperFileName || `${pair.title}-paper.pdf`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Paper</span>
                  </a>
                )}
                {pair.markingPdfDataUrl && (
                  <a
                    href={pair.markingPdfDataUrl}
                    download={pair.markingFileName || `${pair.title}-marking.pdf`}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-3 py-2 text-xs font-semibold hover:bg-emerald-500/20"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Marking</span>
                  </a>
                )}
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(pair.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-2 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Side-by-Side Viewer Modal */}
      {activePair && (
        <div className="fixed inset-0 z-[80] bg-slate-950/92 backdrop-blur-sm flex flex-col p-3 sm:p-5">
          <div className="flex items-center justify-between gap-3 pb-3 text-white">
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold truncate">{activePair.title}</h3>
              <p className="text-[11px] text-slate-300">
                {activePair.subject} · {activePair.year} A/L · {activePair.paperPart} · {activePair.medium}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePair(null)}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 hover:bg-slate-700 shrink-0"
              aria-label="Close Viewer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Mobile Toggle */}
          <div className="lg:hidden flex gap-1.5 pb-2">
            <button
              type="button"
              onClick={() => setMobilePane('paper')}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold ${
                mobilePane === 'paper' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300'
              }`}
            >
              Question Paper
            </button>
            <button
              type="button"
              onClick={() => setMobilePane('marking')}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold ${
                mobilePane === 'marking' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'
              }`}
            >
              Marking Scheme
            </button>
          </div>

          <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-3 min-h-0">
            <div
              className={`flex flex-col min-h-0 ${
                mobilePane === 'paper' ? 'flex' : 'hidden lg:flex'
              }`}
            >
              <div className="text-xs font-semibold text-blue-300 mb-1">Question Paper PDF</div>
              {activePair.paperPdfDataUrl ? (
                <iframe
                  src={activePair.paperPdfDataUrl}
                  title="Question Paper PDF"
                  className="flex-1 w-full rounded-xl border border-slate-700 bg-white"
                />
              ) : (
                <div className="flex-1 rounded-xl border border-slate-800 bg-slate-900 flex items-center justify-center text-xs text-slate-400">
                  Question Paper PDF not attached
                </div>
              )}
            </div>

            <div
              className={`flex flex-col min-h-0 ${
                mobilePane === 'marking' ? 'flex' : 'hidden lg:flex'
              }`}
            >
              <div className="text-xs font-semibold text-emerald-300 mb-1">Official Marking Scheme PDF</div>
              {activePair.markingPdfDataUrl ? (
                <iframe
                  src={activePair.markingPdfDataUrl}
                  title="Official Marking Scheme PDF"
                  className="flex-1 w-full rounded-xl border border-slate-700 bg-white"
                />
              ) : (
                <div className="flex-1 rounded-xl border border-slate-800 bg-slate-900 flex items-center justify-center text-xs text-slate-400">
                  Marking Scheme PDF not attached
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
