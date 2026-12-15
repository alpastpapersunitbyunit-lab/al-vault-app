import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  BookOpen,
  CheckCircle2,
  Copy,
  Eye,
  FileText,
  Layers,
  Lock,
  LogOut,
  MessageSquare,
  Moon,
  Plus,
  Search,
  Send,
  Settings,
  Shield,
  Sparkles,
  Sun,
  Trash2,
  Unlock,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { QuizQuestionCard } from './QuizQuestionCard.tsx';
import { SecurePaperViewer } from './SecurePaperViewer.tsx';
import { OwnerTaqManager } from './OwnerTaqManager.tsx';
import { OwnerUnitsManager } from './OwnerUnitsManager.tsx';
import { ShortNotesPanel } from './ShortNotesPanel.tsx';
import { BiologyResourceBooksPanel } from './BiologyResourceBooksPanel.tsx';
import { FullPapersLibraryPanel } from './FullPapersLibraryPanel.tsx';
import { AiHealthDrawer } from './AiHealthDrawer.tsx';
import { LanguageSwitcher, useLanguage } from '../lib/i18n.tsx';
import { getHealthLogs, subscribeHealthLogs, type HealthIncident } from '../lib/selfHealingGuard.ts';
import { detectClientEnvSecrets, type ClientSecretStatus } from '../lib/envSecrets.ts';
import {
  EXAM_YEARS,
  MEDIUMS,
  STREAMS,
  type AdminSettings,
  type AuthSession,
  type CommentRecord,
  type DeviceChangeRequest,
  type Medium,
  type PaperCategory,
  type PaperPart,
  type PaperRecord,
  type QuestionRecord,
  type QuestionType,
  type StreamId,
  type StudentRecord,
  type TelegramAlertLog,
} from '../types/vault.ts';

type OwnerTab = 'parser' | 'taq' | 'papers' | 'notes' | 'resources' | 'qa' | 'students' | 'settings';

interface OwnerDashboardProps {
  session: AuthSession;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onLogout: () => void;
  onPreviewStudentApp?: () => void;
  previewLoading?: boolean;
}

export function OwnerDashboard({
  session,
  darkMode,
  onToggleDarkMode,
  onLogout,
  onPreviewStudentApp,
  previewLoading = false,
}: OwnerDashboardProps) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<OwnerTab>('parser');
  const [modComments, setModComments] = useState<CommentRecord[]>([]);
  const [modCommentsLoading, setModCommentsLoading] = useState(false);
  const [deviceRequests, setDeviceRequests] = useState<DeviceChangeRequest[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [papers, setPapers] = useState<PaperRecord[]>([]);
  const [questions, setQuestions] = useState<QuestionRecord[]>([]);
  const [syllabusUnits, setSyllabusUnits] = useState<Record<string, string[]>>({});
  const [unitLocks, setUnitLocks] = useState<Record<string, boolean>>({});
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [telegramLogs, setTelegramLogs] = useState<TelegramAlertLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  // Filters
  const [streamFilter, setStreamFilter] = useState<StreamId | 'all'>('all');
  const [studentSearch, setStudentSearch] = useState('');
  const [previewPaper, setPreviewPaper] = useState<PaperRecord | null>(null);

  // Add / Edit Question modal
  const [showQModal, setShowQModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [qStream, setQStream] = useState<StreamId>('science');
  const [qSubject, setQSubject] = useState('Physics');
  const [qUnit, setQUnit] = useState('Unit 01 · Mechanics');
  const [qYear, setQYear] = useState(2025);
  const [qMedium, setQMedium] = useState<Medium>('English');
  const [qType, setQType] = useState<QuestionType>('mcq');
  const [qPrompt, setQPrompt] = useState('');
  const [qOptions, setQOptions] = useState<string[]>(['', '', '', '', '']);
  const [qCorrect, setQCorrect] = useState(0);
  const [qStructuredAns, setQStructuredAns] = useState('');
  const [qExplanation, setQExplanation] = useState('');
  const [qDiagramImg, setQDiagramImg] = useState<string | undefined>(undefined);
  const [translatingState, setTranslatingState] = useState<Record<string, 'English' | 'Tamil' | null>>({});

  // Bulk PDF Uploader & AI Auto-Parser state
  const [parseText, setParseText] = useState('');
  const [parseStream, setParseStream] = useState<StreamId>('science');
  const [parseSubject, setParseSubject] = useState('Physics');
  const [parseYear, setParseYear] = useState(2025);
  const [parseMedium, setParseMedium] = useState<Medium>('English');
  const [parseTitle, setParseTitle] = useState('');
  const [parsePaperPart, setParsePaperPart] = useState<PaperPart>('Paper I - 50 MCQs');
  const [parsePdfDataUrl, setParsePdfDataUrl] = useState<string | null>(null);
  const [parsePdfName, setParsePdfName] = useState('');
  const [parseLoading, setParseLoading] = useState(false);
  const [publishAllLoading, setPublishAllLoading] = useState(false);
  const [parsedQuestions, setParsedQuestions] = useState<Array<Omit<QuestionRecord, 'id' | 'createdAt'>>>([]);

  // Integration Test helpers
  const [testEmailTarget, setTestEmailTarget] = useState('');
  const [copiedTemplate, setCopiedTemplate] = useState(false);
  const [serverSecrets, setServerSecrets] = useState<ClientSecretStatus>(() => detectClientEnvSecrets());

  const showNotice = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3200);
  };

  const loadOverview = async () => {
    setLoading(true);
    try {
      const resp = await fetch('/api/owner/overview', {
        headers: { Authorization: `Bearer ${session.token}` },
      });
      const data = (await resp.json()) as {
        students: StudentRecord[];
        papers: PaperRecord[];
        questions: QuestionRecord[];
        settings: AdminSettings;
        telegramLogs: TelegramAlertLog[];
        syllabusUnits?: Record<string, string[]>;
        unitLocks?: Record<string, boolean>;
        secretStatus?: ClientSecretStatus;
      };
      if (resp.ok) {
        setStudents(data.students || []);
        setPapers(data.papers || []);
        setQuestions(data.questions || []);
        setSettings(data.settings || null);
        setTelegramLogs(data.telegramLogs || []);
        if (data.syllabusUnits) setSyllabusUnits(data.syllabusUnits);
        if (data.unitLocks) setUnitLocks(data.unitLocks);
        if (data.secretStatus) {
          const client = detectClientEnvSecrets();
          setServerSecrets({
            telegram: client.telegram || data.secretStatus.telegram,
            emailJs: client.emailJs || data.secretStatus.emailJs,
            telegramBotUsername: client.telegramBotUsername || data.secretStatus.telegramBotUsername,
          });
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadModComments = async () => {
    setModCommentsLoading(true);
    try {
      const resp = await fetch('/api/owner/comments', {
        headers: { Authorization: `Bearer ${session.token}` },
      });
      if (resp.ok) {
        const data = (await resp.json()) as { comments?: CommentRecord[] };
        setModComments(data.comments || []);
      }
    } finally {
      setModCommentsLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'notes') {
      void loadModComments();
    }
    if (tab === 'students') {
      void loadDeviceRequests();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const loadDeviceRequests = async () => {
    try {
      const resp = await fetch('/api/owner/device-requests', {
        headers: { Authorization: `Bearer ${session.token}` },
      });
      if (resp.ok) {
        const data = (await resp.json()) as { requests?: DeviceChangeRequest[] };
        setDeviceRequests(data.requests || []);
      }
    } catch {
      // ignore
    }
  };

  const handleResolveDeviceRequest = async (id: string, action: 'approve' | 'reject') => {
    const resp = await fetch(`/api/owner/device-requests/${id}/resolve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify({ action }),
    });
    if (resp.ok) {
      const data = (await resp.json()) as { request: DeviceChangeRequest };
      setDeviceRequests((prev) => prev.map((r) => (r.id === id ? data.request : r)));
      showNotice(action === 'approve' ? 'Device login approved!' : 'Device login rejected.');
    }
  };

  const handleDeleteModComment = async (id: string) => {
    const resp = await fetch(`/api/owner/comments/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${session.token}` },
    });
    if (resp.ok) {
      setModComments((prev) => prev.filter((c) => c.id !== id && c.parentId !== id));
      showNotice('Comment removed.');
    }
  };

  const [healthDrawerOpen, setHealthDrawerOpen] = useState(false);
  const [healthLogs, setHealthLogs] = useState<HealthIncident[]>(() => getHealthLogs());
  useEffect(() => {
    return subscribeHealthLogs((next) => setHealthLogs(next));
  }, []);
  const hasRepairedIssues = healthLogs.some((h) => h.severity === 'repaired' || h.severity === 'warning');

  const filteredQuestions = useMemo(() => {
    if (streamFilter === 'all') return questions;
    return questions.filter((q) => q.stream === streamFilter);
  }, [questions, streamFilter]);

  const filteredStudents = useMemo(() => {
    const query = studentSearch.trim().toLowerCase();
    if (!query) return students;
    return students.filter(
      (s) =>
        s.studentId.toLowerCase().includes(query) ||
        s.fullName.toLowerCase().includes(query) ||
        s.nic.toLowerCase().includes(query)
    );
  }, [students, studentSearch]);

  const openNewQuestionModal = (preset?: { stream: StreamId; subject: string; unit: string }) => {
    setEditingId(null);
    setQStream(preset?.stream || 'science');
    setQSubject(preset?.subject || 'Physics');
    setQUnit(preset?.unit || 'Unit 01 · Mechanics');
    setQYear(2025);
    setQMedium('English');
    setQType('mcq');
    setQPrompt('');
    setQOptions(['', '', '', '', '']);
    setQCorrect(0);
    setQStructuredAns('');
    setQExplanation('');
    setQDiagramImg(undefined);
    setShowQModal(true);
  };

  const openEditQuestionModal = (q: QuestionRecord) => {
    setEditingId(q.id);
    setQStream(q.stream);
    setQSubject(q.subject);
    setQUnit(q.unit);
    setQYear(q.year);
    setQMedium(q.medium);
    setQType(q.type);
    setQPrompt(q.prompt);
    setQOptions(q.options && q.options.length === 5 ? [...q.options] : ['', '', '', '', '']);
    setQCorrect(q.correctOptionIndex ?? 0);
    setQStructuredAns(q.structuredAnswer || '');
    setQExplanation(q.explanation);
    setQDiagramImg(q.diagramImageUrl);
    setShowQModal(true);
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const isImageOnlySinhala = qMedium === 'Sinhala' && Boolean(qDiagramImg);
    if (!qPrompt.trim() && !isImageOnlySinhala) {
      showNotice(
        qMedium === 'Sinhala'
          ? 'Please enter the question prompt or upload a Sinhala question image.'
          : 'Question prompt is required.'
      );
      return;
    }
    if (!isImageOnlySinhala && !qExplanation.trim()) {
      showNotice('Explanation is required when no Sinhala question image is uploaded.');
      return;
    }

    const payload = {
      stream: qStream,
      subject: qSubject,
      unit: qUnit,
      year: qYear,
      medium: qMedium,
      type: qType,
      prompt: qPrompt,
      options: qType === 'mcq' ? qOptions : undefined,
      correctOptionIndex: qType === 'mcq' ? qCorrect : undefined,
      structuredAnswer: qType === 'structured' || qType === 'essay' ? qStructuredAns : undefined,
      explanation: qExplanation,
      diagramImageUrl: qDiagramImg,
      isPastPaper: true,
    };

    const url = editingId ? `/api/owner/questions/${editingId}` : '/api/owner/questions';
    const method = editingId ? 'PUT' : 'POST';
    const resp = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify(payload),
    });
    if (resp.ok) {
      const data = (await resp.json()) as {
        question?: QuestionRecord;
        questions?: QuestionRecord[];
      };
      if (data.questions && data.questions.length > 0) {
        setQuestions((prev) => [
          ...data.questions!,
          ...prev.filter((q) => !data.questions!.some((dq) => dq.id === q.id)),
        ]);
      } else if (data.question) {
        setQuestions((prev) => {
          const exists = prev.some((q) => q.id === data.question!.id);
          return exists
            ? prev.map((q) => (q.id === data.question!.id ? data.question! : q))
            : [data.question!, ...prev];
        });
      }
      const noticeMsg = editingId
        ? 'Question updated.'
        : qMedium === 'Sinhala'
        ? 'Saved in Sinhala. Use "Translate to English" or "Translate to Tamil" in the saved list when ready.'
        : 'New question added to vault.';
      showNotice(noticeMsg);
      setShowQModal(false);
      await loadOverview();
    } else {
      const err = (await resp.json()) as { error?: string };
      showNotice(err.error || 'Could not save question.');
    }
  };

  const handleTranslateQuestion = async (question: QuestionRecord, targetLanguage: 'English' | 'Tamil') => {
    setTranslatingState((prev) => ({ ...prev, [question.id]: targetLanguage }));
    try {
      const resp = await fetch(`/api/owner/questions/${question.id}/translate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({ targetLanguage }),
      });
      const data = (await resp.json()) as {
        question?: QuestionRecord;
        updated?: boolean;
        error?: string;
      };
      if (!resp.ok || !data.question) {
        showNotice(data.error || `Failed to translate question to ${targetLanguage}.`);
        return;
      }
      setQuestions((prev) => {
        const exists = prev.some((q) => q.id === data.question!.id);
        return exists
          ? prev.map((q) => (q.id === data.question!.id ? data.question! : q))
          : [data.question!, ...prev];
      });
      showNotice(
        data.updated
          ? `${targetLanguage} translation updated and saved.`
          : `Translated to ${targetLanguage} and saved.`
      );
    } catch {
      showNotice(`Network error while translating to ${targetLanguage}.`);
    } finally {
      setTranslatingState((prev) => ({ ...prev, [question.id]: null }));
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    const resp = await fetch(`/api/owner/questions/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${session.token}` },
    });
    if (resp.ok) {
      setQuestions((prev) => prev.filter((q) => q.id !== id));
      showNotice('Question deleted.');
    }
  };

  const handleToggleDownload = async (paper: PaperRecord) => {
    const resp = await fetch(`/api/owner/papers/${paper.id}/download`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify({ downloadAllowed: !paper.downloadAllowed }),
    });
    if (resp.ok) {
      const data = (await resp.json()) as { paper: PaperRecord };
      setPapers((prev) => prev.map((p) => (p.id === paper.id ? data.paper : p)));
      showNotice(`Download ${data.paper.downloadAllowed ? 'unlocked' : 'locked'} for ${paper.title}`);
    }
  };

  const handleToggleStudentBan = async (student: StudentRecord) => {
    const nextStatus = student.status === 'active' ? 'banned' : 'active';
    const resp = await fetch(`/api/owner/students/${student.studentId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (resp.ok) {
      const data = (await resp.json()) as { student: StudentRecord };
      setStudents((prev) => prev.map((s) => (s.studentId === student.studentId ? data.student : s)));
      showNotice(`${student.studentId} marked as ${nextStatus}.`);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    const resp = await fetch('/api/owner/settings', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify(settings),
    });
    if (resp.ok) {
      showNotice('Integration & security settings saved.');
    }
  };

  const handleTestTelegram = async () => {
    const resp = await fetch('/api/owner/settings/test-telegram', {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.token}` },
    });
    const data = (await resp.json()) as {
      result?: { status: string; detail: string };
      logs?: TelegramAlertLog[];
    };
    if (data.logs) setTelegramLogs(data.logs);
    showNotice(data.result?.detail || 'Test alert executed.');
  };

  const handleTestEmailJs = async () => {
    const resp = await fetch('/api/owner/settings/test-emailjs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify({ testEmail: testEmailTarget }),
    });
    const data = (await resp.json()) as { detail?: string };
    showNotice(data.detail || 'EmailJS test completed.');
  };

  const handleCopyEmailJsTemplate = async () => {
    const tpl = `<div style="font-family:sans-serif;padding:20px;background:#0f172a;color:#f8fafc;border-radius:12px;">
  <h2>Lanka A/L Vault Verification</h2>
  <p>Hello {{to_name}},</p>
  <p>Your 6-digit verification code for <strong>{{to_email}}</strong> is:</p>
  <div style="font-size:28px;font-weight:bold;letter-spacing:6px;color:#10b981;margin:16px 0;">{{otp_code}}</div>
  <p style="font-size:12px;color:#94a3b8;">This code expires in 5 minutes.</p>
</div>`;
    await navigator.clipboard?.writeText(tpl).catch(() => undefined);
    setCopiedTemplate(true);
    showNotice('EmailJS HTML template copied to clipboard.');
    window.setTimeout(() => setCopiedTemplate(false), 2000);
  };

  const handlePdfPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsePdfName(file.name);
    if (!parseTitle) {
      setParseTitle(file.name.replace(/\.pdf$/i, ''));
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setParsePdfDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAiParse = async () => {
    if (!parseText.trim() && !parsePdfDataUrl) return;
    setParseLoading(true);
    try {
      const mappedCategory: PaperCategory =
        parsePaperPart === 'Paper I - 50 MCQs'
          ? 'Paper I (MCQ)'
          : 'Paper II (Structured & Essay)';

      // Save PDF paper record automatically when a PDF is attached
      if (parsePdfDataUrl) {
        const paperTitle = parseTitle.trim() || `G.C.E. A/L ${parseSubject} ${parseYear} — ${parsePaperPart}`;
        await fetch('/api/owner/papers', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.token}`,
          },
          body: JSON.stringify({
            title: paperTitle,
            stream: parseStream,
            subject: parseSubject,
            year: parseYear,
            medium: parseMedium,
            category: mappedCategory,
            pdfDataUrl: parsePdfDataUrl,
          }),
        });
      }

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 60000);
      let resp: Response;
      try {
        resp = await fetch('/api/admin/ai-parse', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.token}`,
          },
          body: JSON.stringify({
            rawText: parseText,
            pdfBase64: parsePdfDataUrl || undefined,
            stream: parseStream,
            subject: parseSubject,
            year: parseYear,
            medium: parseMedium,
            paperPart: parsePaperPart,
          }),
          signal: controller.signal,
        });
      } catch (err) {
        const isTimeout = err instanceof DOMException && err.name === 'AbortError';
        showNotice(
          isTimeout
            ? 'PDF extraction timed out after 60s. Please try a smaller PDF or retry.'
            : 'Network error extracting PDF questions.'
        );
        return;
      } finally {
        window.clearTimeout(timeoutId);
      }

      const rawTextResp = await resp.text();
      let data: {
        error?: string;
        questions?: Array<Omit<QuestionRecord, 'id' | 'createdAt'>>;
      } = {};
      try {
        data = JSON.parse(rawTextResp) as typeof data;
      } catch {
        showNotice(
          resp.status === 413
            ? 'PDF file is too large. Please compress the PDF and try again.'
            : 'Server returned an unexpected response during extraction. Please retry.'
        );
        return;
      }

      if (!resp.ok) {
        showNotice(data.error || (parsePdfDataUrl ? 'PDF saved! AI extraction unavailable right now.' : 'AI parser error.'));
        await loadOverview();
        return;
      }
      setParsedQuestions(data.questions || []);
      await loadOverview();
      showNotice(`${parsePdfDataUrl ? 'PDF saved & ' : ''}Extracted ${(data.questions || []).length} question(s). Review and click "Confirm & Publish to Units".`);
    } finally {
      setParseLoading(false);
    }
  };

  const handleApproveAndPublishAll = async () => {
    if (parsedQuestions.length === 0) return;
    setPublishAllLoading(true);
    try {
      const resp = await fetch('/api/owner/questions/bulk', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({
          questions: parsedQuestions.map((item) => ({
            ...item,
            isPastPaper: true,
          })),
        }),
      });
      const data = (await resp.json()) as {
        savedCount?: number;
        questions?: QuestionRecord[];
        error?: string;
      };
      if (!resp.ok) {
        showNotice(data.error || 'Could not publish extracted questions.');
        return;
      }
      const savedList = data.questions || [];
      if (savedList.length > 0) {
        setQuestions((prev) => [...savedList, ...prev]);
      }
      const count = data.savedCount ?? parsedQuestions.length;
      setParsedQuestions([]);
      setParseText('');
      setParsePdfDataUrl(null);
      setParsePdfName('');
      await loadOverview();
      const trilingualNote = parseMedium === 'Sinhala' ? ' (Auto-translated into English & Tamil)' : '';
      showNotice(`Published ${count} question(s) into their respective Syllabus Units${trilingualNote}.`);
    } catch {
      showNotice('Network error publishing questions.');
    } finally {
      setPublishAllLoading(false);
    }
  };

  const saveParsedQuestion = async (item: Omit<QuestionRecord, 'id' | 'createdAt'>, idx: number) => {
    const resp = await fetch('/api/owner/questions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify(item),
    });
    if (resp.ok) {
      setParsedQuestions((prev) => prev.filter((_, i) => i !== idx));
      await loadOverview();
      showNotice('Extracted question saved to database.');
    }
  };

  const qStreamDef = STREAMS.find((s) => s.id === qStream) || STREAMS[0];
  const parseStreamDef = STREAMS.find((s) => s.id === parseStream) || STREAMS[0];

  const tabs: Array<{ id: OwnerTab; label: string; icon: typeof FileText }> = [
    { id: 'parser', label: t('tabParser'), icon: Sparkles },
    { id: 'taq', label: t('tabTaq'), icon: Layers },
    { id: 'papers', label: t('tabPapers'), icon: FileText },
    { id: 'notes', label: t('tabNotes'), icon: BookOpen },
    { id: 'resources', label: 'Bio Resource Books', icon: BookOpen },
    { id: 'qa', label: t('tabQa'), icon: Plus },
    { id: 'students', label: t('tabStudents'), icon: Users },
    { id: 'settings', label: t('tabSettings'), icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#0E1421]/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-display text-base sm:text-lg font-bold tracking-tight whitespace-nowrap truncate">
              {t('ownerTitle')}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <LanguageSwitcher />
            {onPreviewStudentApp && (
              <button
                type="button"
                onClick={onPreviewStudentApp}
                disabled={previewLoading}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 px-2.5 sm:px-3 py-1.5 text-[11px] font-semibold text-white transition-colors whitespace-nowrap"
              >
                <Eye className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {previewLoading ? 'Opening...' : t('previewStudent')}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setHealthDrawerOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                hasRepairedIssues
                  ? 'border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20'
                  : 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20'
              }`}
              aria-label="Open AI System Health Diagnostics"
            >
              <Shield className="h-3.5 w-3.5" />
              <span className="hidden md:inline">
                {hasRepairedIssues ? t('autoRepaired') : t('systemHealthy')}
              </span>
            </button>
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('signOut')}</span>
            </button>
          </div>
        </div>
      </header>

      <AiHealthDrawer
        open={healthDrawerOpen}
        onClose={() => setHealthDrawerOpen(false)}
        token={session.token}
        onNotice={showNotice}
      />

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-6 space-y-6">
        {toast && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/12 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {/* Quick Overview Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Registered Students', value: students.length },
            { label: 'A/L Streams Unlocked', value: '4 / 4' },
            { label: 'Question Bank', value: questions.length },
            { label: 'Telegram Alerts', value: telegramLogs.length },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4 py-3.5"
            >
              <p className="text-xs text-slate-500 dark:text-slate-400">{stat.label}</p>
              <p className="mt-1 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-200/70 dark:bg-slate-900 p-1">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center text-sm text-slate-500">
            Loading Owner Dashboard...
          </div>
        ) : (
          <>
            {/* OWNER-EXCLUSIVE TAQ 500-MCQ MANAGER & AUTO-FILL */}
            {tab === 'taq' && (
              <OwnerTaqManager
                token={session.token}
                onQuestionsAdded={(added) =>
                  setQuestions((prev) => [...added, ...prev])
                }
                onNotice={showNotice}
              />
            )}

            {/* SHORT NOTES (UNIT BY UNIT) & COMMENTS MODERATION */}
            {tab === 'notes' && (
              <div className="space-y-6">
                <ShortNotesPanel
                  token={session.token}
                  currentUserId="OWNER"
                  isOwner
                  syllabusUnits={syllabusUnits}
                  onNotice={showNotice}
                />

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-blue-500" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Student Comments Moderation ({modComments.length})
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => void loadModComments()}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Refresh
                    </button>
                  </div>

                  {modCommentsLoading ? (
                    <p className="text-xs text-slate-500">Loading comments...</p>
                  ) : modComments.length === 0 ? (
                    <p className="text-xs text-slate-500">No student comments posted yet.</p>
                  ) : (
                    <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                      {modComments.map((c) => (
                        <div
                          key={c.id}
                          className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-3.5"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="font-bold text-slate-900 dark:text-white">{c.authorName}</span>
                              <span className="rounded bg-blue-500/12 px-1.5 py-0.5 font-semibold text-blue-600 dark:text-blue-300">
                                {c.authorBadge}
                              </span>
                              <span className="text-slate-400">·</span>
                              <span className="font-mono-tabular text-slate-500">
                                {c.scopeType.toUpperCase()}: {c.scopeId}
                              </span>
                            </div>
                            <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-line break-words">
                              {c.text}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDeleteModComment(c.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/20 shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>{t('delete')}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* BIOLOGY RESOURCE BOOKS UPLOADER (NIE OFFICIAL PDFs) */}
            {tab === 'resources' && (
              <BiologyResourceBooksPanel
                token={session.token}
                isOwner
                onNotice={showNotice}
              />
            )}

            {/* Q&A BUILDER */}
            {tab === 'qa' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <select
                    value={streamFilter}
                    onChange={(e) => setStreamFilter(e.target.value as StreamId | 'all')}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 py-2 text-xs font-medium"
                  >
                    <option value="all">All 4 Streams</option>
                    {STREAMS.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => openNewQuestionModal()}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-500"
                  >
                    <Plus className="h-4 w-4" />
                    <span>+ Add Question & Answer</span>
                  </button>
                </div>

                <div className="space-y-4">
                  {filteredQuestions.map((q, idx) => (
                    <QuizQuestionCard
                      key={q.id}
                      question={q}
                      index={idx}
                      isOwner
                      onExplainWithAi={() => undefined}
                      onEdit={openEditQuestionModal}
                      onDelete={(id) => void handleDeleteQuestion(id)}
                      onTranslate={(targetQ, lang) => void handleTranslateQuestion(targetQ, lang)}
                      translatingLang={translatingState[q.id] || null}
                      hasEnglishTranslation={questions.some(
                        (item) => item.sourceQuestionId === q.id && item.medium === 'English'
                      )}
                      hasTamilTranslation={questions.some(
                        (item) => item.sourceQuestionId === q.id && item.medium === 'Tamil'
                      )}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* FULL PAST PAPER PDF UPLOADER & AI AUTO-SPLITTER */}
            {tab === 'parser' && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Upload Full Past Paper PDF (AI Auto-Sort)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Upload a complete MCQ, Structured, or Essay past paper PDF. Gemini AI automatically splits every question into its exact official Syllabus Unit, preserves diagrams, attaches the exam year, and writes verified zero-code answers &amp; විවරණ.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <select
                    value={parseStream}
                    onChange={(e) => {
                      const next = e.target.value as StreamId;
                      setParseStream(next);
                      const def = STREAMS.find((s) => s.id === next);
                      if (def) setParseSubject(def.subjects[0]);
                    }}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
                  >
                    {STREAMS.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                  <select
                    value={parseSubject}
                    onChange={(e) => setParseSubject(e.target.value)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
                  >
                    {parseStreamDef.subjects.map((subj) => (
                      <option key={subj} value={subj}>{subj}</option>
                    ))}
                  </select>
                  <select
                    value={parseYear}
                    onChange={(e) => setParseYear(Number(e.target.value))}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-mono-tabular"
                  >
                    {EXAM_YEARS.map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                  <select
                    value={parseMedium}
                    onChange={(e) => setParseMedium(e.target.value as Medium)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
                  >
                    {MEDIUMS.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={parseTitle}
                    onChange={(e) => setParseTitle(e.target.value)}
                    placeholder="Paper title (e.g., Chemistry 2026 — Paper I MCQ)"
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
                  />
                  <select
                    value={parsePaperPart}
                    onChange={(e) => setParsePaperPart(e.target.value as PaperPart)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-semibold"
                  >
                    <option value="Paper I - 50 MCQs">Paper I - 50 MCQs</option>
                    <option value="Paper II - Part A Structured">Paper II - Part A Structured</option>
                    <option value="Paper II - Part B Essay">Paper II - Part B Essay</option>
                  </select>
                </div>

                <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 px-4 py-6 text-center hover:border-blue-500 transition-colors">
                  <Upload className="h-6 w-6 text-blue-500 mb-2" />
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {parsePdfName ? `Attached PDF: ${parsePdfName}` : 'Upload Past Paper PDF File (Optional)'}
                  </span>
                  <span className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Saves into the watermarked PDF viewer and feeds Gemini AI extraction
                  </span>
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={handlePdfPick}
                    className="hidden"
                  />
                </label>

                <textarea
                  rows={5}
                  value={parseText}
                  onChange={(e) => setParseText(e.target.value)}
                  placeholder="Or paste raw past paper questions and options here..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-4 text-sm focus:border-blue-500 focus:outline-none"
                />

                <button
                  type="button"
                  onClick={() => void handleAiParse()}
                  disabled={parseLoading || (!parseText.trim() && !parsePdfDataUrl)}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{parseLoading ? 'Saving & Extracting...' : parsePdfDataUrl ? 'Save PDF & Extract Questions' : 'Extract Questions with AI'}</span>
                </button>

                {parsedQuestions.length > 0 && (
                  <div className="space-y-5 pt-4 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          Review Sorted Questions ({parsedQuestions.length})
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Grouped by official Sri Lankan A/L Syllabus Unit · Ready to publish with diagrams &amp; විවරණ.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={publishAllLoading}
                        onClick={() => void handleApproveAndPublishAll()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>{publishAllLoading ? 'Publishing to Units...' : 'Confirm & Publish to Units'}</span>
                      </button>
                    </div>

                    {Object.entries(
                      parsedQuestions.reduce<
                        Record<string, Array<{ item: Omit<QuestionRecord, 'id' | 'createdAt'>; idx: number }>>
                      >((acc, item, idx) => {
                        const key = item.unit || 'Unit 01 · General';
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
                          <h3 className="text-xs font-bold uppercase tracking-wide text-blue-700 dark:text-blue-400">
                            {unitName}
                          </h3>
                          <span className="font-mono-tabular text-[11px] font-semibold text-slate-500">
                            {group.length} question{group.length === 1 ? '' : 's'}
                          </span>
                        </div>

                        {group.map(({ item, idx }) => (
                          <div
                            key={idx}
                            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/80 p-4 space-y-3"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="space-y-1 flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular text-slate-500">
                                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                    [{item.year} A/L]
                                  </span>
                                  <span>{item.subject}</span>
                                  <span>·</span>
                                  <span>{item.medium}</span>
                                  <span>·</span>
                                  <span>{item.type.toUpperCase()}</span>
                                </div>
                                <p className="text-sm font-medium text-slate-900 dark:text-white leading-relaxed">
                                  {item.prompt}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <select
                                  value={item.unit}
                                  onChange={(e) => {
                                    const nextUnit = e.target.value;
                                    setParsedQuestions((prev) =>
                                      prev.map((qItem, i) =>
                                        i === idx ? { ...qItem, unit: nextUnit } : qItem
                                      )
                                    );
                                  }}
                                  className="rounded-lg border border-blue-500/40 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 dark:text-slate-100 max-w-[200px]"
                                >
                                  {(syllabusUnits[item.subject] || [item.unit]).map((u) => (
                                    <option key={u} value={u}>
                                      {u}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => void saveParsedQuestion(item, idx)}
                                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 shrink-0"
                                >
                                  Save
                                </button>
                              </div>
                            </div>

                            {item.diagramSvg && (
                              <div className="space-y-1">
                                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                                  Preserved Question Diagram
                                </p>
                                <div
                                  className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-[#0F172A] p-2"
                                  dangerouslySetInnerHTML={{ __html: item.diagramSvg }}
                                />
                              </div>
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

                            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/8 p-3 space-y-2 text-xs">
                              <p className="font-bold text-emerald-700 dark:text-emerald-400">
                                Correct Answer &amp; Explanation (විවරණය)
                                {item.type === 'mcq' && typeof item.correctOptionIndex === 'number'
                                  ? ` · Option (${item.correctOptionIndex + 1})`
                                  : ''}
                              </p>
                              {item.type === 'structured' && item.structuredAnswer && (
                                <p className="font-medium text-slate-800 dark:text-slate-100">
                                  {item.structuredAnswer}
                                </p>
                              )}
                              <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                                {item.explanation}
                              </p>
                              {item.explanationDiagramSvg && (
                                <div
                                  className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-[#0F172A] p-2 mt-1"
                                  dangerouslySetInnerHTML={{ __html: item.explanationDiagramSvg }}
                                />
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* PAST PAPERS & SYLLABUS UNITS MANAGER */}
            {tab === 'papers' && (
              <div className="space-y-6">
                <OwnerUnitsManager
                  token={session.token}
                  syllabusUnits={syllabusUnits}
                  questions={questions}
                  unitLocks={unitLocks}
                  onUnitLocksChange={setUnitLocks}
                  onAddQuestionForUnit={(stream, subject, unit) =>
                    openNewQuestionModal({ stream, subject, unit })
                  }
                  onEditQuestion={openEditQuestionModal}
                  onQuestionsChanged={loadOverview}
                  onDeleteQuestion={handleDeleteQuestion}
                  onNotice={showNotice}
                />

                {papers.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Uploaded Full PDF Papers &amp; Download Locks ({papers.length})
                    </h3>
                {papers.map((paper) => (
                  <div
                    key={paper.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">{paper.title}</h3>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {paper.stream.toUpperCase()} · {paper.subject} · {paper.year} · {paper.medium}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewPaper(paper)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleDownload(paper)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white ${
                          paper.downloadAllowed
                            ? 'bg-emerald-600 hover:bg-emerald-500'
                            : 'bg-slate-700 hover:bg-slate-600'
                        }`}
                      >
                        {paper.downloadAllowed ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                        <span>{paper.downloadAllowed ? 'Download Unlocked' : 'Download Locked'}</span>
                      </button>
                    </div>
                  </div>
                ))}
                  </div>
                )}
                <FullPapersLibraryPanel
                  token={session.token}
                  isOwner
                  onNotice={showNotice}
                />
              </div>
            )}

            {/* STUDENTS & SECURITY */}
            {tab === 'students' && (
              <div className="space-y-5">
                {/* Pending Single-Device Login Approval Requests */}
                {deviceRequests.length > 0 && (
                  <div className="rounded-2xl border border-amber-500/40 bg-amber-500/8 p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-amber-800 dark:text-amber-300">
                        Device Change Requests ({deviceRequests.filter((r) => r.status === 'pending').length} Pending)
                      </h3>
                      <button
                        type="button"
                        onClick={() => void loadDeviceRequests()}
                        className="rounded-lg border border-amber-500/40 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300"
                      >
                        Refresh
                      </button>
                    </div>
                    <div className="space-y-2.5">
                      {deviceRequests.map((r) => (
                        <div
                          key={r.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-0.5 text-xs">
                            <p className="font-bold text-slate-900 dark:text-white">
                              {r.studentName} ({r.studentId}) · <span className="font-normal text-slate-500">{r.email}</span>
                            </p>
                            <p className="text-slate-600 dark:text-slate-300">
                              New Device: <strong>{r.newDeviceLabel}</strong> · Reason: <strong>&ldquo;{r.reason}&rdquo;</strong>
                            </p>
                            <p className="font-mono-tabular text-[11px] text-slate-400">
                              Status: {r.status.toUpperCase()}
                            </p>
                          </div>
                          {r.status === 'pending' && (
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => void handleResolveDeviceRequest(r.id, 'approve')}
                                className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white"
                              >
                                Approve Login
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleResolveDeviceRequest(r.id, 'reject')}
                                className="rounded-lg bg-red-600 hover:bg-red-500 px-3 py-1.5 text-xs font-semibold text-white"
                              >
                                Reject
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="relative max-w-md">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Search by App Student ID, Name, or NIC..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] pl-10 pr-4 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-3">
                  {filteredStudents.map((s) => (
                    <div
                      key={s.studentId}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono-tabular font-bold text-blue-600 dark:text-blue-400">
                            {s.studentId}
                          </span>
                          <span>·</span>
                          <span className="font-mono-tabular">NIC {s.nic}</span>
                          <span>·</span>
                          <span className={s.status === 'active' ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-red-500 font-semibold'}>
                            {s.status.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-base font-bold text-slate-900 dark:text-white">{s.fullName}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {s.stream.toUpperCase()} · {s.subjects.join(', ')} · {s.whatsapp} · {s.email}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleToggleStudentBan(s)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shrink-0 ${
                          s.status === 'active'
                            ? 'bg-red-600 hover:bg-red-500'
                            : 'bg-emerald-600 hover:bg-emerald-500'
                        }`}
                      >
                        <Ban className="h-3.5 w-3.5" />
                        <span>{s.status === 'active' ? 'Ban Account' : 'Restore Account'}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SETUP & API INTEGRATIONS WIZARD */}
            {tab === 'settings' && settings && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form
                  onSubmit={handleSaveSettings}
                  className="lg:col-span-7 space-y-5"
                >
                  {/* 1. Telegram Bot Setup */}
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                          1. Telegram Bot Setup
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Reads VITE_TELEGRAM_BOT_TOKEN, VITE_TELEGRAM_CHAT_ID & VITE_TELEGRAM_BOT_USERNAME automatically.
                        </p>
                      </div>
                      {serverSecrets.telegram ? (
                        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/12 px-2.5 py-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Connected via Secrets</span>
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-400">Manual override below</span>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="password"
                        value={settings.telegramBotToken}
                        onChange={(e) => setSettings({ ...settings, telegramBotToken: e.target.value })}
                        placeholder="Bot Token (optional override)"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-mono-tabular"
                      />
                      <input
                        type="text"
                        value={settings.ownerTelegramChatId}
                        onChange={(e) => setSettings({ ...settings, ownerTelegramChatId: e.target.value })}
                        placeholder="Owner Chat ID (override)"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-mono-tabular"
                      />
                      <input
                        type="text"
                        value={settings.telegramBotUsername || ''}
                        onChange={(e) => setSettings({ ...settings, telegramBotUsername: e.target.value })}
                        placeholder={serverSecrets.telegramBotUsername || 'Bot Username'}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleTestTelegram()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Test Telegram</span>
                    </button>
                  </div>

                  {/* 2. EmailJS OTP Setup */}
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                          2. EmailJS OTP Setup
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Reads VITE_EMAILJS_SERVICE_ID, TEMPLATE_ID & PUBLIC_KEY · Vars: {'{{to_name}}'}, {'{{to_email}}'}, {'{{otp_code}}'}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {serverSecrets.emailJs && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/12 px-2.5 py-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="h-3 w-3" />
                            <span>Connected via Secrets</span>
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleCopyEmailJsTemplate()}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/35 bg-blue-600/10 px-3 py-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-600/20"
                        >
                          <Copy className="h-3 w-3" />
                          <span>{copiedTemplate ? 'Template Copied' : 'Copy HTML Template'}</span>
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        value={settings.emailJsServiceId || ''}
                        onChange={(e) => setSettings({ ...settings, emailJsServiceId: e.target.value })}
                        placeholder="Service ID (override)"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-mono-tabular"
                      />
                      <input
                        type="text"
                        value={settings.emailJsTemplateId || ''}
                        onChange={(e) => setSettings({ ...settings, emailJsTemplateId: e.target.value })}
                        placeholder="Template ID (override)"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-mono-tabular"
                      />
                      <input
                        type="text"
                        value={settings.emailJsPublicKey || ''}
                        onChange={(e) => setSettings({ ...settings, emailJsPublicKey: e.target.value })}
                        placeholder="Public Key (override)"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-mono-tabular"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="email"
                        value={testEmailTarget}
                        onChange={(e) => setTestEmailTarget(e.target.value)}
                        placeholder="Test email address..."
                        className="flex-1 min-w-[180px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void handleTestEmailJs()}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        Test Email
                      </button>
                    </div>
                  </div>

                  {/* 3. Firebase Cloud Config */}
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                        3. Firebase Config Setup (Optional Cloud Sync)
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Paste your Firebase Web App Config JSON to prepare live Firestore sync.
                      </p>
                    </div>
                    <textarea
                      rows={3}
                      value={settings.firebaseConfigJson || ''}
                      onChange={(e) => setSettings({ ...settings, firebaseConfigJson: e.target.value })}
                      placeholder='{"apiKey":"...","projectId":"..."}'
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 text-xs font-mono-tabular"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={settings.demoOtpMode}
                          onChange={(e) => setSettings({ ...settings, demoOtpMode: e.target.checked })}
                          className="rounded"
                        />
                        <span>Demo OTP Preview Mode</span>
                      </label>

                      <button
                        type="submit"
                        className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-500"
                      >
                        Save All Integration Settings
                      </button>
                    </div>
                  </div>
                </form>

                <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-3 h-fit">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Telegram Owner Alert Log
                  </h3>
                  <div className="space-y-2.5 max-h-[480px] overflow-y-auto scrollbar-thin">
                    {telegramLogs.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3 text-xs space-y-1"
                      >
                        <p className="font-semibold text-slate-900 dark:text-white">{log.messagePreview}</p>
                        <p className="text-slate-500 dark:text-slate-400">{log.detail}</p>
                        <p className="font-mono-tabular text-[11px] text-slate-400">
                          {log.deliveryStatus.toUpperCase()} · {new Date(log.sentAt).toLocaleString()}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Add / Edit Question Modal */}
      {showQModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveQuestion}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4 shadow-2xl scrollbar-thin"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {editingId ? 'Edit Question & Answer' : 'Add Question & Answer'}
              </h3>
              <button type="button" onClick={() => setShowQModal(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={qStream}
                onChange={(e) => {
                  const next = e.target.value as StreamId;
                  setQStream(next);
                  const def = STREAMS.find((s) => s.id === next);
                  if (def) setQSubject(def.subjects[0]);
                }}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
              >
                {STREAMS.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              <select
                value={qSubject}
                onChange={(e) => setQSubject(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
              >
                {qStreamDef.subjects.map((subj) => (
                  <option key={subj} value={subj}>{subj}</option>
                ))}
              </select>
              <input
                type="text"
                value={qUnit}
                onChange={(e) => setQUnit(e.target.value)}
                placeholder="Unit tag (e.g., Unit 01 · Mechanics)"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={qYear}
                  onChange={(e) => setQYear(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-2 text-xs font-mono-tabular"
                >
                  {EXAM_YEARS.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
                <select
                  value={qMedium}
                  onChange={(e) => setQMedium(e.target.value as Medium)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-2 text-xs"
                >
                  {MEDIUMS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
            </div>

            {qMedium === 'Sinhala' && (
              <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-3 text-xs text-blue-700 dark:text-blue-300 flex items-center gap-2">
                <Sparkles className="h-4 w-4 shrink-0 text-blue-500" />
                <span>You can upload only a Sinhala question image (with 5 options visible) without typing text or options. It will be saved only in Sinhala, and you can translate it to English or Tamil from the saved list.</span>
              </div>
            )}

            <div className="flex gap-2">
              {(['mcq', 'structured', 'essay'] as QuestionType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setQType(t)}
                  className={`flex-1 rounded-lg py-2 text-xs font-semibold ${
                    qType === t
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t === 'mcq' ? 'MCQ (5 Opts)' : t === 'structured' ? 'Structured' : 'Essay'}
                </button>
              ))}
            </div>

            <textarea
              required={!(qMedium === 'Sinhala' && Boolean(qDiagramImg))}
              rows={3}
              value={qPrompt}
              onChange={(e) => setQPrompt(e.target.value)}
              placeholder={
                qMedium === 'Sinhala' && qDiagramImg
                  ? 'Question prompt (optional when Sinhala image is uploaded)...'
                  : 'Question prompt...'
              }
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 text-sm"
            />

            {qType === 'mcq' ? (
              <div className="space-y-2">
                {qOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="correctOpt"
                      checked={qCorrect === idx}
                      onChange={() => setQCorrect(idx)}
                      aria-label={`Mark option ${idx + 1} as correct`}
                    />
                    <input
                      type="text"
                      required={!(qMedium === 'Sinhala' && Boolean(qDiagramImg))}
                      value={opt}
                      onChange={(e) => {
                        const copy = [...qOptions];
                        copy[idx] = e.target.value;
                        setQOptions(copy);
                      }}
                      placeholder={
                        qMedium === 'Sinhala' && qDiagramImg
                          ? `Option (${idx + 1}) (optional when visible in image)`
                          : `Option (${idx + 1})`
                      }
                      className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <textarea
                rows={2}
                value={qStructuredAns}
                onChange={(e) => setQStructuredAns(e.target.value)}
                placeholder="Structured model answer..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 text-sm"
              />
            )}

            {/* Question Diagram / Image Upload */}
            <div
              className="space-y-2"
              onPaste={(e) => {
                const item = Array.from(e.clipboardData.items).find((i) => i.type.startsWith('image/'));
                if (item) {
                  const file = item.getAsFile();
                  if (file) {
                    const r = new FileReader();
                    r.onload = () => { if (typeof r.result === 'string') setQDiagramImg(r.result); };
                    r.readAsDataURL(file);
                  }
                }
              }}
            >
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Question Diagram / Image (Optional)
                </label>
                <span className="text-[11px] text-slate-400">Drag &amp; drop or Ctrl+V to paste</span>
              </div>
              {qDiagramImg ? (
                <div className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-3">
                  <img src={qDiagramImg} alt="Diagram preview" className="h-16 w-24 object-contain rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-950" />
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="cursor-pointer rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500">
                      <span>Replace Image</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const r = new FileReader();
                          r.onload = () => { if (typeof r.result === 'string') setQDiagramImg(r.result); };
                          r.readAsDataURL(file);
                        }}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setQDiagramImg(undefined)}
                      className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/20"
                    >
                      Remove Image
                    </button>
                  </div>
                </div>
              ) : (
                <label
                  onDragOver={(e) => { e.preventDefault(); }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files?.[0];
                    if (file && file.type.startsWith('image/')) {
                      const r = new FileReader();
                      r.onload = () => { if (typeof r.result === 'string') setQDiagramImg(r.result); };
                      r.readAsDataURL(file);
                    }
                  }}
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-4 py-4 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-blue-500"
                >
                  <Upload className="h-4 w-4 text-blue-500" />
                  <span>Upload or drop question diagram (JPG, PNG, WebP) or paste from clipboard</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const r = new FileReader();
                      r.onload = () => { if (typeof r.result === 'string') setQDiagramImg(r.result); };
                      r.readAsDataURL(file);
                    }}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            <textarea
              required={!(qMedium === 'Sinhala' && Boolean(qDiagramImg))}
              rows={3}
              value={qExplanation}
              onChange={(e) => setQExplanation(e.target.value)}
              placeholder={
                qMedium === 'Sinhala' && qDiagramImg
                  ? 'Step-by-step explanation (optional)...'
                  : 'Step-by-step explanation...'
              }
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 text-sm"
            />

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowQModal(false)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-500"
              >
                {editingId ? 'Save Changes' : 'Add to Database'}
              </button>
            </div>
          </form>
        </div>
      )}

      {previewPaper && (
        <SecurePaperViewer
          paper={previewPaper}
          questions={questions}
          isOwner
          onClose={() => setPreviewPaper(null)}
        />
      )}
    </div>
  );
}
