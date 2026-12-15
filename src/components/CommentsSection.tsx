import { useEffect, useState } from 'react';
import { Loader2, MessageSquare, Reply, Send, ThumbsUp, Trash2 } from 'lucide-react';
import { useLanguage } from '../lib/i18n.tsx';
import type { CommentRecord } from '../types/vault.ts';

interface CommentsSectionProps {
  token: string;
  currentUserId: string;
  isOwner?: boolean;
  scopeType: 'unit' | 'taq';
  scopeId: string;
  titleSuffix?: string;
}

export function CommentsSection({
  token,
  currentUserId,
  isOwner = false,
  scopeType,
  scopeId,
  titleSuffix,
}: CommentsSectionProps) {
  const { t } = useLanguage();
  const [comments, setComments] = useState<CommentRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState('');
  const [posting, setPosting] = useState(false);
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');

  const loadComments = async () => {
    if (!scopeId) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({ scopeType, scopeId });
      const resp = await fetch(`/api/comments?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.ok) {
        const data = (await resp.json()) as { comments?: CommentRecord[] };
        setComments(data.comments || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadComments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeType, scopeId]);

  const handlePost = async (parentId?: string) => {
    const text = (parentId ? replyDraft : draft).trim();
    if (!text) return;
    setPosting(true);
    try {
      const resp = await fetch('/api/comments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ scopeType, scopeId, parentId, text }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { comment: CommentRecord };
        setComments((prev) => [...prev, data.comment]);
        if (parentId) {
          setReplyDraft('');
          setReplyToId(null);
        } else {
          setDraft('');
        }
      }
    } finally {
      setPosting(false);
    }
  };

  const handleLike = async (commentId: string) => {
    const resp = await fetch(`/api/comments/${commentId}/like`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (resp.ok) {
      const data = (await resp.json()) as { comment: CommentRecord };
      setComments((prev) => prev.map((c) => (c.id === commentId ? data.comment : c)));
    }
  };

  const handleDelete = async (commentId: string) => {
    const resp = await fetch(`/api/owner/comments/${commentId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (resp.ok) {
      setComments((prev) => prev.filter((c) => c.id !== commentId && c.parentId !== commentId));
    }
  };

  const topLevel = comments.filter((c) => !c.parentId);
  const repliesFor = (parentId: string) => comments.filter((c) => c.parentId === parentId);

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-blue-500" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {t('commentsTitle')} {titleSuffix ? `· ${titleSuffix}` : ''}
          </h3>
          <span className="font-mono-tabular text-[11px] font-semibold text-slate-500">
            ({comments.length})
          </span>
        </div>
        {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />}
      </div>

      {/* Post New Comment */}
      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handlePost();
            }
          }}
          placeholder={t('commentsPlaceholder')}
          className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
        />
        <button
          type="button"
          disabled={posting || !draft.trim()}
          onClick={() => void handlePost()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50 shrink-0"
        >
          <Send className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{t('postComment')}</span>
        </button>
      </div>

      {/* Comment Thread */}
      {topLevel.length === 0 ? (
        <p className="text-xs text-slate-500 text-center py-4">{t('noComments')}</p>
      ) : (
        <div className="space-y-3">
          {topLevel.map((c) => {
            const liked = c.likes.includes(currentUserId);
            const replies = repliesFor(c.id);
            return (
              <div
                key={c.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-slate-900 dark:text-white">{c.authorName}</span>
                    <span
                      className={`text-[10px] font-semibold rounded px-1.5 py-0.5 ${
                        c.authorRole === 'owner'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                          : 'bg-blue-500/12 text-blue-700 dark:text-blue-300 border border-blue-500/25'
                      }`}
                    >
                      {c.authorBadge}
                    </span>
                    <span className="font-mono-tabular text-[10px] text-slate-400">
                      {new Date(c.createdAt).toLocaleString()}
                    </span>
                  </div>

                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(c.id)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-red-500/10 hover:text-red-500"
                      aria-label={t('delete')}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                  {c.text}
                </p>

                <div className="flex items-center gap-3 text-[11px]">
                  <button
                    type="button"
                    onClick={() => void handleLike(c.id)}
                    className={`inline-flex items-center gap-1 font-semibold transition-colors ${
                      liked
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-slate-500 hover:text-blue-600 dark:hover:text-blue-400'
                    }`}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                    <span>{c.likes.length}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setReplyToId(replyToId === c.id ? null : c.id);
                      setReplyDraft('');
                    }}
                    className="inline-flex items-center gap-1 font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  >
                    <Reply className="h-3.5 w-3.5" />
                    <span>{t('reply')}</span>
                  </button>
                </div>

                {/* Replies */}
                {replies.length > 0 && (
                  <div className="ml-4 pl-3 border-l-2 border-slate-200 dark:border-slate-700 space-y-2 pt-1">
                    {replies.map((r) => (
                      <div key={r.id} className="space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-slate-900 dark:text-white">{r.authorName}</span>
                            <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                              {r.authorBadge}
                            </span>
                            <span className="font-mono-tabular text-[10px] text-slate-400">
                              {new Date(r.createdAt).toLocaleString()}
                            </span>
                          </div>
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => void handleDelete(r.id)}
                              className="text-slate-400 hover:text-red-500"
                              aria-label={t('delete')}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-slate-700 dark:text-slate-300">{r.text}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Inline Reply Input */}
                {replyToId === c.id && (
                  <div className="flex gap-2 pt-1 pl-4">
                    <input
                      type="text"
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      placeholder={t('writeReply')}
                      className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      disabled={posting || !replyDraft.trim()}
                      onClick={() => void handlePost(c.id)}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                    >
                      {t('sendReply')}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
