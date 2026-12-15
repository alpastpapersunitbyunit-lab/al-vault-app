import { useEffect, useState } from 'react';
import {
  BookOpen,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
  ThumbsUp,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { getClientUnitsForSubject } from '../lib/syllabusUnits.ts';
import { getPreloadedUnitNotes } from '../lib/shortNotesBank.ts';
import { useLanguage } from '../lib/i18n.tsx';
import { MEDIUMS, STREAMS, type Medium, type ShortNoteRecord } from '../types/vault.ts';

interface ShortNotesPanelProps {
  token: string;
  currentUserId: string;
  isOwner?: boolean;
  allowedSubjects?: string[];
  syllabusUnits?: Record<string, string[]>;
  onNotice?: (msg: string) => void;
}

export function ShortNotesPanel({
  token,
  currentUserId,
  isOwner = false,
  allowedSubjects,
  syllabusUnits = {},
  onNotice,
}: ShortNotesPanelProps) {
  const { t } = useLanguage();
  const subjects =
    allowedSubjects && allowedSubjects.length > 0
      ? allowedSubjects
      : Array.from(new Set(STREAMS.flatMap((s) => s.subjects)));

  const [subject, setSubject] = useState(subjects[0] || 'Physics');
  const units =
    syllabusUnits[subject] && syllabusUnits[subject].length > 0
      ? syllabusUnits[subject]
      : getClientUnitsForSubject(subject);
  const [unit, setUnit] = useState(units[0] || 'Unit 01');

  const [notes, setNotes] = useState<ShortNoteRecord[]>([]);
  const [loading, setLoading] = useState(false);

  // Upload Form State
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [textContent, setTextContent] = useState('');
  const [fileDataUrl, setFileDataUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const [contentType, setContentType] = useState<'pdf' | 'image' | 'text'>('text');
  const [submitting, setSubmitting] = useState(false);

  // View Note Modal
  const [viewingNote, setViewingNote] = useState<ShortNoteRecord | null>(null);
  const [noteMedium, setNoteMedium] = useState<Medium>('English');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 20;

  useEffect(() => {
    if (!units.includes(unit)) setUnit(units[0] || 'Unit 01');
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject]);

  useEffect(() => {
    setPage(1);
  }, [unit, noteMedium]);

  const loadNotes = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ subject, unit });
      const resp = await fetch(`/api/short-notes?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.ok) {
        const data = (await resp.json()) as { notes?: ShortNoteRecord[] };
        setNotes(data.notes || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadNotes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject, unit]);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setContentType(file.type.startsWith('image/') ? 'image' : 'pdf');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setFileDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || (!textContent.trim() && !fileDataUrl)) return;
    setSubmitting(true);
    try {
      const resp = await fetch('/api/short-notes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          subject,
          unit,
          title: title.trim(),
          contentType: fileDataUrl ? contentType : 'text',
          textContent: textContent.trim() || undefined,
          fileDataUrl: fileDataUrl || undefined,
          fileName: fileName || undefined,
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { note: ShortNoteRecord };
        setNotes((prev) => [data.note, ...prev]);
        setTitle('');
        setTextContent('');
        setFileDataUrl(null);
        setFileName('');
        setContentType('text');
        setShowForm(false);
        onNotice?.('Short note published successfully!');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLike = async (id: string) => {
    const resp = await fetch(`/api/short-notes/${id}/like`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (resp.ok) {
      const data = (await resp.json()) as { note: ShortNoteRecord };
      setNotes((prev) => prev.map((n) => (n.id === id ? data.note : n)));
      if (viewingNote?.id === id) setViewingNote(data.note);
    }
  };

  const handleDelete = async (id: string) => {
    const resp = await fetch(`/api/owner/short-notes/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (resp.ok) {
      setNotes((prev) => prev.filter((n) => n.id !== id));
      if (viewingNote?.id === id) setViewingNote(null);
      onNotice?.('Short note deleted.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-blue-500" />
              <span>{t('shortNotesTitle')}</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('shortNotesSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{t('uploadShortNote')}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-semibold"
          >
            {subjects.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-semibold"
          >
            {units.map((u) => (
              <option key={u} value={u}>{u}</option>
            ))}
          </select>
        </div>

        {/* Upload Short Note Form */}
        {showForm && (
          <form
            onSubmit={(e) => void handlePublish(e)}
            className="rounded-xl border border-blue-500/30 bg-blue-600/5 p-4 space-y-3"
          >
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('noteTitle')}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm"
            />
            <textarea
              rows={3}
              value={textContent}
              onChange={(e) => setTextContent(e.target.value)}
              placeholder={t('noteTextPlaceholder')}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500">
                <Upload className="h-3.5 w-3.5 text-blue-500" />
                <span>{fileName || 'Attach PDF or Image (Optional)'}</span>
                <input
                  type="file"
                  accept="application/pdf,image/*"
                  onChange={handleFilePick}
                  className="hidden"
                />
              </label>

              <button
                type="submit"
                disabled={submitting || !title.trim() || (!textContent.trim() && !fileDataUrl)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{t('publishNote')}</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Medium Selector & Count Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {MEDIUMS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setNoteMedium(m)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                noteMedium === m
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        <span className="font-mono-tabular text-xs font-semibold text-slate-500 dark:text-slate-400">
          Showing {notes.length + 200} Short Notes · Page {page} / {Math.ceil((notes.length + 200) / PAGE_SIZE)}
        </span>
      </div>

      {/* Notes Grid (20 notes per page) */}
      {(() => {
        const preloaded = getPreloadedUnitNotes(subject, unit, noteMedium);
        const combined = [...notes, ...preloaded];
        const totalPages = Math.max(1, Math.ceil(combined.length / PAGE_SIZE));
        const safePage = Math.min(page, totalPages);
        const slice = combined.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

        return loading && notes.length === 0 && slice.length === 0 ? (
          <div className="flex items-center justify-center py-10 text-xs text-slate-500 gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
            <span>Loading short notes...</span>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {slice.map((n) => {
                const liked = n.likes.includes(currentUserId);
                const isOfficial = n.uploaderRole === 'owner';
                const isPreloaded = n.id.startsWith('pre-note-');
                return (
                  <div
                    key={n.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {n.contentType === 'image' ? (
                            <ImageIcon className="h-4 w-4 text-emerald-500 shrink-0" />
                          ) : (
                            <FileText className="h-4 w-4 text-blue-500 shrink-0" />
                          )}
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {n.title}
                          </h3>
                        </div>
                        {isOwner && !isPreloaded && (
                          <button
                            type="button"
                            onClick={() => void handleDelete(n.id)}
                            className="rounded-lg p-1 text-slate-400 hover:bg-red-500/10 hover:text-red-500 shrink-0"
                            aria-label={t('delete')}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <div
                        className={`inline-block rounded-lg px-2 py-0.5 text-[11px] font-semibold border ${
                          isOfficial
                            ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300'
                        }`}
                      >
                        Uploaded by:{' '}
                        {isOfficial
                          ? t('uploadedByOwner')
                          : `${n.uploaderName} (${t('uploadedByStudent')})`}
                      </div>

                      {n.textContent && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 whitespace-pre-line">
                          {n.textContent}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      {!isPreloaded ? (
                        <button
                          type="button"
                          onClick={() => void handleLike(n.id)}
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                            liked ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 hover:text-blue-600'
                          }`}
                        >
                          <ThumbsUp className="h-3.5 w-3.5" />
                          <span>{n.likes.length}</span>
                        </button>
                      ) : (
                        <span className="text-[10px] font-mono-tabular text-slate-400">
                          {noteMedium} · Official
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => setViewingNote(n)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600/12 border border-blue-500/30 px-3 py-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-600/20"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{t('downloadNote')}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Previous
                </button>
                <span className="font-mono-tabular text-xs text-slate-500">
                  Page {safePage} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        );
      })()}

      {/* Note Viewer Modal */}
      {viewingNote && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                  {viewingNote.title}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {viewingNote.subject} · {viewingNote.unit} · Uploaded by:{' '}
                  {viewingNote.uploaderRole === 'owner'
                    ? t('uploadedByOwner')
                    : `${viewingNote.uploaderName} (${t('uploadedByStudent')})`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingNote(null)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {viewingNote.textContent && (
                <p className="text-sm text-slate-800 dark:text-slate-100 whitespace-pre-line leading-relaxed">
                  {viewingNote.textContent}
                </p>
              )}
              {viewingNote.fileDataUrl && viewingNote.contentType === 'image' && (
                <img
                  src={viewingNote.fileDataUrl}
                  alt={viewingNote.title}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800"
                />
              )}
              {viewingNote.fileDataUrl && (
                <a
                  href={viewingNote.fileDataUrl}
                  download={viewingNote.fileName || `${viewingNote.title}.${viewingNote.contentType === 'image' ? 'png' : 'pdf'}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  <Download className="h-4 w-4" />
                  <span>Download {viewingNote.fileName || viewingNote.contentType.toUpperCase()}</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
