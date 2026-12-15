import { useEffect, useState } from 'react';
import { CalendarClock } from 'lucide-react';

interface ExamCountdownProps {
  targetDate: string;
}

export function ExamCountdown({ targetDate }: ExamCountdownProps) {
  const [remaining, setRemaining] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });

  useEffect(() => {
    const update = () => {
      const target = new Date(targetDate).getTime();
      const diff = Math.max(0, target - Date.now());
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const mins = Math.floor((diff / (1000 * 60)) % 60);
      const secs = Math.floor((diff / 1000) % 60);
      setRemaining({ days, hours, mins, secs });
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [targetDate]);

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-5 py-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
            <CalendarClock className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              G.C.E. A/L Examination Countdown
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              August 3, 2027 Sitting
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 font-mono-tabular">
          <div className="text-center">
            <div className="text-xl font-bold text-slate-900 dark:text-slate-100 leading-none">
              {String(remaining.days).padStart(3, '0')}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Days</div>
          </div>
          <span className="text-slate-300 dark:text-slate-700 text-lg">:</span>
          <div className="text-center">
            <div className="text-xl font-bold text-slate-900 dark:text-slate-100 leading-none">
              {String(remaining.hours).padStart(2, '0')}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Hrs</div>
          </div>
          <span className="text-slate-300 dark:text-slate-700 text-lg">:</span>
          <div className="text-center">
            <div className="text-xl font-bold text-slate-900 dark:text-slate-100 leading-none">
              {String(remaining.mins).padStart(2, '0')}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Min</div>
          </div>
          <span className="text-slate-300 dark:text-slate-700 text-lg">:</span>
          <div className="text-center">
            <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 leading-none">
              {String(remaining.secs).padStart(2, '0')}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Sec</div>
          </div>
        </div>
      </div>
    </div>
  );
}
