import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Download, Eye, Loader2, Trash2, Upload, X } from 'lucide-react';
import { getClientUnitsForSubject } from '../lib/syllabusUnits.ts';
import { MEDIUMS, type Medium, type ResourceBookRecord } from '../types/vault.ts';

interface BiologyResourceBooksPanelProps {
  token: string;
  isOwner?: boolean;
  onNotice?: (msg: string) => void;
}

const GRADES: Array<'Grade 12' | 'Grade 13' | 'Full Syllabus'> = [
  'Grade 12',
  'Grade 13',
  'Full Syllabus',
];

export function BiologyResourceBooksPanel({
  token,
  isOwner = false,
  onNotice,
}: BiologyResourceBooksPanelProps) {
  const [books, setBooks] = useState<ResourceBookRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [gradeFilter, setGradeFilter] = useState<'ALL' | 'Grade 12' | 'Grade 13' | 'Full Syllabus'>('ALL');
  const [mediumFilter, setMediumFilter] = useState<'ALL' | Medium>('ALL');
  const [readingBook, setReadingBook] = useState<ResourceBookRecord | null>(null);

  // Owner Uploader State
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [grade, setGrade] = useState<'Grade 12' | 'Grade 13' | 'Full Syllabus'>('Grade 12');
  const [unit, setUnit] = useState('All Units');
  const [medium, setMedium] = useState<Medium>('Sinhala');
  const [fileDataUrl, setFileDataUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const [sizeLabel, setSizeLabel] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const bioUnits = useMemo(() => ['All Units', ...getClientUnitsForSubject('Biology')], []);

  const loadBooks = async () => {
    setLoading(true);
    try {
      const resp = await fetch('/api/resource-books', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.ok) {
        const data = (await resp.json()) as { books?: ResourceBookRecord[] };
        setBooks(data.books || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBooks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setSizeLabel(`${(file.size / (1024 * 1024)).toFixed(2)} MB`);
    if (!title) setTitle(file.name.replace(/\.pdf$/i, ''));
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setFileDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !fileDataUrl) return;
    setSubmitting(true);
    try {
      const resp = await fetch('/api/owner/resource-books', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: title.trim(),
          grade,
          unit,
          medium,
          fileDataUrl,
          fileName,
          sizeLabel,
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { book: ResourceBookRecord };
        setBooks((prev) => [data.book, ...prev]);
        setTitle('');
        setFileDataUrl(null);
        setFileName('');
        setSizeLabel('');
        setShowForm(false);
        onNotice?.('Biology NIE Resource Book uploaded.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    const resp = await fetch(`/api/owner/resource-books/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (resp.ok) {
      setBooks((prev) => prev.filter((b) => b.id !== id));
      onNotice?.('Resource book removed.');
    }
  };

  const filtered = books.filter((b) => {
    if (gradeFilter !== 'ALL' && b.grade !== gradeFilter) return false;
    if (mediumFilter !== 'ALL' && b.medium !== mediumFilter) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <BookOpen className="h-3.5 w-3.5" />
            <span>Biology Students Exclusive · Official NIE Resource Books</span>
          </div>
          <h2 className="mt-1 text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            G.C.E. A/L Biology Resource Books (PDF)
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Read and download Grade 12 &amp; Grade 13 NIE Resource Books in Sinhala, English, and Tamil.
          </p>
        </div>

        {isOwner && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-white"
          >
            <Upload className="h-4 w-4" />
            <span>{showForm ? 'Close Uploader' : 'Upload Resource Book PDF'}</span>
          </button>
        )}
      </div>

      {isOwner && showForm && (
        <form
          onSubmit={handleUpload}
          className="rounded-2xl border border-emerald-500/30 bg-white dark:bg-[#111827] p-5 space-y-4"
        >
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Biology Resource Books Uploader (NIE Official PDFs)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title (e.g., Grade 12 Bio Resource Book)"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs sm:col-span-2"
            />
            <select
              value={grade}
              onChange={(e) => setGrade(e.target.value as 'Grade 12' | 'Grade 13' | 'Full Syllabus')}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
            >
              {GRADES.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
            >
              {bioUnits.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-emerald-500/50 bg-emerald-500/8 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15">
              <Upload className="h-3.5 w-3.5" />
              <span className="truncate">{fileName || 'Attach Official NIE PDF'}</span>
              <input type="file" accept="application/pdf" onChange={handleFilePick} className="hidden" />
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting || !title.trim() || !fileDataUrl}
            className="rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-5 py-2.5 text-xs font-semibold text-white"
          >
            {submitting ? 'Publishing PDF...' : 'Publish Resource Book'}
          </button>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={gradeFilter}
          onChange={(e) => setGradeFilter(e.target.value as typeof gradeFilter)}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 py-2 text-xs font-medium"
        >
          <option value="ALL">All Grades</option>
          {GRADES.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>
        <select
          value={mediumFilter}
          onChange={(e) => setMediumFilter(e.target.value as 'ALL' | Medium)}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 py-2 text-xs font-medium"
        >
          <option value="ALL">All Mediums</option>
          {MEDIUMS.map((m) => (
            <option key={m} value={m}>{m} Medium</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-500" />
          <span>Loading Biology Resource Books...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-12 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-500">
            <BookOpen className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Coming Soon — Will be uploaded by Admin shortly
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {isOwner
              ? 'Use the uploader above to publish official Grade 12 / Grade 13 Biology Resource Book PDFs.'
              : 'NIE Biology Resource Books are currently being added by the Admin and will appear here shortly.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((book) => (
            <div
              key={book.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                  <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">
                    {book.grade}
                  </span>
                  <span className="rounded bg-blue-500/15 px-2 py-0.5 text-blue-700 dark:text-blue-300">
                    {book.medium}
                  </span>
                  {book.sizeLabel && (
                    <span className="font-mono-tabular text-slate-400">{book.sizeLabel}</span>
                  )}
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{book.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{book.unit}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {book.fileDataUrl && (
                  <>
                    <button
                      type="button"
                      onClick={() => setReadingBook(book)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Read PDF</span>
                    </button>
                    <a
                      href={book.fileDataUrl}
                      download={book.fileName || `${book.title}.pdf`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download</span>
                    </a>
                  </>
                )}
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(book.id)}
                    className="ml-auto inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {readingBook && readingBook.fileDataUrl && (
        <div className="fixed inset-0 z-[80] bg-slate-950/90 backdrop-blur-sm flex flex-col p-3 sm:p-6">
          <div className="flex items-center justify-between gap-3 pb-3 text-white">
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold truncate">{readingBook.title}</h3>
              <p className="text-[11px] text-slate-300">
                {readingBook.grade} · {readingBook.unit} · {readingBook.medium}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReadingBook(null)}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 hover:bg-slate-700 shrink-0"
              aria-label="Close PDF Reader"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <iframe
            src={readingBook.fileDataUrl}
            title={readingBook.title}
            className="flex-1 w-full rounded-xl border border-slate-700 bg-white"
          />
        </div>
      )}
    </div>
  );
}
