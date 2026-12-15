import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Send, Sparkles, X } from 'lucide-react';
import type { AiChatMessage, AiTutorResponse, StreamId } from '../types/vault.ts';

interface AiGuruPanelProps {
  token: string;
  allowedSubjects: string[];
  stream: StreamId;
  sampleResponse?: AiTutorResponse;
  pendingQuestion?: { text: string; subject: string } | null;
  onConsumePendingQuestion?: () => void;
}

export function AiGuruPanel({
  token,
  allowedSubjects,
  stream,
  sampleResponse,
  pendingQuestion,
  onConsumePendingQuestion,
}: AiGuruPanelProps) {
  const [selectedSubject, setSelectedSubject] = useState(allowedSubjects[0] || 'Physics');
  const [language, setLanguage] = useState<'en' | 'si'>('en');
  const [input, setInput] = useState('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const [messages, setMessages] = useState<AiChatMessage[]>(() => {
    if (!sampleResponse) return [];
    return [
      {
        id: 'sample-welcome',
        role: 'assistant',
        text: sampleResponse.summary,
        subject: sampleResponse.subjectTag,
        timestamp: 'Sample Diagram',
        structured: sampleResponse,
      },
    ];
  });

  useEffect(() => {
    if (allowedSubjects.length > 0 && !allowedSubjects.includes(selectedSubject)) {
      setSelectedSubject(allowedSubjects[0]);
    }
  }, [allowedSubjects, selectedSubject]);

  const askAi = async (textPrompt: string, subj: string, imgData?: string | null, mime?: string | null) => {
    if (!textPrompt.trim() && !imgData) return;
    const userMsg: AiChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: textPrompt.trim() || 'Explain this uploaded question photo step by step.',
      imagePreview: imgData || undefined,
      subject: subj,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setImagePreview(null);
    setImageMimeType(null);
    setLoading(true);

    try {
      const resp = await fetch('/api/ai/tutor', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          question: textPrompt,
          subject: subj,
          language,
          imageBase64: imgData || undefined,
          imageMimeType: mime || undefined,
          streamOverride: stream,
        }),
      });

      const data = (await resp.json()) as {
        error?: string;
        response?: AiTutorResponse;
      };

      if (!resp.ok || !data.response) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text: data.error || 'AI Guru could not generate a response right now.',
            timestamp: 'Notice',
            error: true,
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.response!.summary,
          subject: data.response!.subjectTag,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          structured: data.response,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: 'Connection error while contacting AI Guru. Please try again.',
          timestamp: 'Notice',
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (pendingQuestion) {
      setSelectedSubject(pendingQuestion.subject);
      void askAi(pendingQuestion.text, pendingQuestion.subject);
      onConsumePendingQuestion?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingQuestion]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImagePreview(reader.result);
        setImageMimeType(file.type || 'image/png');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void askAi(input, selectedSubject, imagePreview, imageMimeType);
  };

  return (
    <div className="flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden min-h-[580px] max-h-[78vh]">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600/15 text-blue-500">
            <Sparkles className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              AI Guru — Visual Tutor
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Locked to your registered subjects · Zero raw code or LaTeX
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            aria-label="Select locked subject"
          >
            {allowedSubjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <div className="flex items-center rounded-lg bg-slate-100 dark:bg-slate-900 p-0.5">
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                language === 'en'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLanguage('si')}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                language === 'si'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              සිංහල
            </button>
          </div>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5 scrollbar-thin">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {msg.role === 'user' ? (
              <div className="max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-tr-sm bg-blue-600 px-4 py-3 text-sm text-white space-y-2">
                {msg.imagePreview && (
                  <img
                    src={msg.imagePreview}
                    alt="Uploaded question"
                    className="max-h-48 rounded-lg object-contain bg-black/20"
                  />
                )}
                <p className="leading-relaxed whitespace-pre-line">{msg.text}</p>
                <p className="text-[11px] text-blue-100/80 text-right">
                  {msg.subject} · {msg.timestamp}
                </p>
              </div>
            ) : (
              <div
                className={`max-w-[94%] sm:max-w-[85%] rounded-2xl rounded-tl-sm border p-4 sm:p-5 space-y-3.5 ${
                  msg.error
                    ? 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-slate-800 dark:text-slate-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    AI Guru {msg.subject ? `· ${msg.subject}` : ''}
                  </span>
                  <span>{msg.timestamp}</span>
                </div>

                <p className="text-sm font-medium leading-relaxed">{msg.text}</p>

                {msg.structured?.steps && msg.structured.steps.length > 0 && (
                  <ol className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                    {msg.structured.steps.map((step, i) => (
                      <li key={i} className="flex items-start gap-2.5 leading-relaxed">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-blue-600/15 font-mono-tabular text-[11px] font-bold text-blue-600 dark:text-blue-400 mt-0.5">
                          {i + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                )}

                {msg.structured?.svgDiagram && (
                  <div className="space-y-2 pt-1">
                    {msg.structured.diagramTitle && (
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {msg.structured.diagramTitle}
                      </p>
                    )}
                    <div
                      className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-[#0F172A] p-2"
                      dangerouslySetInnerHTML={{ __html: msg.structured.svgDiagram }}
                    />
                  </div>
                )}

                {msg.structured?.followUps && msg.structured.followUps.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                    {msg.structured.followUps.map((f, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => void askAi(f, msg.subject || selectedSubject)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:border-blue-500 transition-colors"
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-4 py-3 text-sm text-slate-500 dark:text-slate-400">
              AI Guru is preparing your step-by-step visual explanation...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Composer */}
      <form onSubmit={handleSubmit} className="border-t border-slate-200 dark:border-slate-800 p-3.5 sm:p-4 space-y-2.5">
        {imagePreview && (
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-2">
            <img src={imagePreview} alt="Selected question" className="h-12 w-12 rounded-lg object-cover" />
            <span className="flex-1 truncate text-xs text-slate-600 dark:text-slate-300">
              Question photo attached
            </span>
            <button
              type="button"
              onClick={() => {
                setImagePreview(null);
                setImageMimeType(null);
              }}
              className="p-1 text-slate-400 hover:text-red-500"
              aria-label="Remove attached image"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImagePick}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-blue-500 transition-colors"
            aria-label="Upload question photo"
            title="Upload question photo"
          >
            <ImagePlus className="h-4.5 w-4.5" />
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask AI Guru a ${selectedSubject} question...`}
            className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none min-h-[44px]"
          />

          <button
            type="submit"
            disabled={loading || (!input.trim() && !imagePreview)}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50 transition-colors shrink-0"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Ask</span>
          </button>
        </div>
      </form>
    </div>
  );
}
