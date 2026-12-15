import type { StudentRecord } from '../types/vault.ts';

interface WatermarkOverlayProps {
  student?: StudentRecord;
  label?: string;
}

export function WatermarkOverlay({ student, label }: WatermarkOverlayProps) {
  const text = student
    ? `${student.studentId} · ${student.fullName} · NIC ${student.nic}`
    : label || 'Lanka A/L Vault · Protected Copy';

  const items = Array.from({ length: 12 }, (_, idx) => idx);

  return (
    <div
      className="pointer-events-none select-none absolute inset-0 z-10 overflow-hidden"
      aria-hidden="true"
    >
      <div className="grid h-[140%] w-[140%] -translate-x-[20%] -translate-y-[20%] grid-cols-2 md:grid-cols-3 gap-y-16 gap-x-8 -rotate-24 content-center">
        {items.map((i) => (
          <div
            key={i}
            className="text-center font-mono-tabular text-[11px] md:text-xs font-semibold tracking-wider text-slate-900/[0.06] dark:text-slate-100/[0.065] whitespace-nowrap"
          >
            {text}
          </div>
        ))}
      </div>
    </div>
  );
}
