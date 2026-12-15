import { useEffect, useState } from 'react';
import { Award, Crown, Medal, Trophy } from 'lucide-react';
import { STREAMS, type LeaderboardEntry } from '../types/vault.ts';

interface LeaderboardPanelProps {
  token: string;
  myStudentId?: string;
}

export function LeaderboardPanel({ token, myStudentId }: LeaderboardPanelProps) {
  const [streamFilter, setStreamFilter] = useState<string>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const allSubjects = Array.from(
    new Set(
      (streamFilter === 'all'
        ? STREAMS
        : STREAMS.filter((s) => s.id === streamFilter)
      ).flatMap((s) => s.subjects)
    )
  );

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          stream: streamFilter,
          subject: subjectFilter,
        });
        const resp = await fetch(`/api/leaderboard?${params.toString()}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await resp.json()) as { entries?: LeaderboardEntry[] };
        if (resp.ok) {
          setEntries(data.entries || []);
        }
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [token, streamFilter, subjectFilter]);

  const topThree = entries.slice(0, 3);
  const podiumMeta = [
    {
      label: 'Gold · #1',
      icon: Crown,
      border: 'border-amber-400/60 bg-amber-500/8',
      iconColor: 'text-amber-400',
    },
    {
      label: 'Silver · #2',
      icon: Medal,
      border: 'border-slate-300 dark:border-slate-600 bg-slate-500/8',
      iconColor: 'text-slate-400',
    },
    {
      label: 'Bronze · #3',
      icon: Award,
      border: 'border-orange-400/50 bg-orange-500/8',
      iconColor: 'text-orange-400',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-500">
            <Trophy className="h-3.5 w-3.5" />
            <span>Live TAQ Rankings</span>
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Student Leaderboard
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Ranked by total TAQ points (+10 per correct MCQ), accuracy percentage, and completed questions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={streamFilter}
            onChange={(e) => {
              setStreamFilter(e.target.value);
              setSubjectFilter('all');
            }}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100"
          >
            <option value="all">Overall (All Streams)</option>
            {STREAMS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.shortName} Stream
              </option>
            ))}
          </select>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100"
          >
            <option value="all">All Subjects</option>
            {allSubjects.map((subj) => (
              <option key={subj} value={subj}>
                {subj}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center text-sm text-slate-500">
          Loading live leaderboard...
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center text-sm text-slate-500">
          No students match this stream or subject filter yet.
        </div>
      ) : (
        <>
          {/* Top 3 Podium Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {topThree.map((entry, idx) => {
              const meta = podiumMeta[idx];
              const Icon = meta.icon;
              const isMe = entry.studentId === myStudentId;
              return (
                <div
                  key={entry.studentId}
                  className={`rounded-2xl border p-5 space-y-3 ${meta.border} ${
                    isMe ? 'ring-2 ring-blue-500' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                      <Icon className={`h-4 w-4 ${meta.iconColor}`} />
                      <span>{meta.label}</span>
                    </span>
                    <span className="font-mono-tabular text-[11px] text-slate-500">
                      {entry.studentId}
                    </span>
                  </div>
                  <div>
                    <p className="text-base font-bold text-slate-900 dark:text-white truncate">
                      {entry.fullName}
                      {isMe ? ' (You)' : ''}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                      {entry.stream}
                    </p>
                  </div>
                  <div className="flex items-baseline justify-between pt-2 border-t border-slate-200/70 dark:border-slate-800">
                    <div>
                      <span className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
                        {entry.totalPoints}
                      </span>
                      <span className="ml-1 text-xs text-slate-500">pts</span>
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      {entry.accuracy}% acc · {entry.totalAttempted} Qs
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Ranking Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Rank</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">Student ID</th>
                  <th className="py-3 px-4">Stream</th>
                  <th className="py-3 px-4 text-right">Accuracy</th>
                  <th className="py-3 px-4 text-right">Completed</th>
                  <th className="py-3 px-4 text-right">Total Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {entries.map((entry) => {
                  const isMe = entry.studentId === myStudentId;
                  return (
                    <tr
                      key={entry.studentId}
                      className={
                        isMe
                          ? 'bg-blue-600/8 text-slate-900 dark:text-white'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-900/40'
                      }
                    >
                      <td className="py-3 px-4 font-mono-tabular font-bold">#{entry.rank}</td>
                      <td className="py-3 px-4 font-semibold">
                        {entry.fullName}
                        {isMe && (
                          <span className="ml-2 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                            (You)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600 dark:text-slate-300">
                        {entry.studentId}
                      </td>
                      <td className="py-3 px-4 uppercase text-xs font-medium text-slate-500">
                        {entry.stream}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                        {entry.accuracy}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-xs text-slate-600 dark:text-slate-300">
                        {entry.totalAttempted}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular font-bold text-slate-900 dark:text-white">
                        {entry.totalPoints}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
