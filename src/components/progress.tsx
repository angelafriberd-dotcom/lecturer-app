import type { Pace } from "@/lib/progress";

/**
 * פס התקדמות: המילוי = אחוז בפועל.
 * הקו האנכי הכהה = האחוז הצפוי להיום (מוצג רק כשיש תאריכי יעד).
 * ב-RTL הפס מתמלא מימין לשמאל.
 */
export function ProgressBar({
  actual,
  expected,
  size = "md",
  label,
}: {
  actual: number;
  expected?: number;
  size?: "md" | "lg";
  label?: string;
}) {
  const h = size === "lg" ? "h-4" : "h-2.5";
  const text = expected === undefined ? `${actual}%` : `בפועל ${actual}% · צפוי ${expected}%`;
  return (
    <div
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={actual}
      aria-label={label ? `${label}: ${text}` : text}
      title={text}
      className={`relative w-full ${h} rounded-full bg-blue-100`}
    >
      <div
        className={`${h} rounded-full bg-blue-700 transition-[width]`}
        style={{ width: `${Math.min(100, actual)}%` }}
      />
      {expected !== undefined && (
        <div
          aria-hidden
          className="absolute -top-1 -bottom-1 w-0.5 rounded bg-slate-900"
          style={{ insetInlineStart: `calc(${Math.min(100, expected)}% - 1px)` }}
        />
      )}
    </div>
  );
}

export function ProgressLegend({ withExpected = true }: { withExpected?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
      <span className="flex items-center gap-1.5">
        <span className="inline-block h-2.5 w-5 rounded-full bg-blue-700" /> בפועל
      </span>
      {withExpected && (
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3.5 w-0.5 rounded bg-slate-900" /> צפוי להיום
        </span>
      )}
    </div>
  );
}

const PACE_STYLES: Record<Pace, { label: string; icon: string; cls: string }> = {
  ahead: { label: "מקדים", icon: "▲", cls: "bg-green-50 text-green-800 ring-green-200" },
  on_track: { label: "בקצב", icon: "●", cls: "bg-slate-50 text-slate-700 ring-slate-200" },
  behind: { label: "בפיגור", icon: "▼", cls: "bg-red-50 text-red-800 ring-red-200" },
};

export function PaceBadge({ pace }: { pace: Pace }) {
  const s = PACE_STYLES[pace];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${s.cls}`}>
      <span aria-hidden className="text-[10px]">
        {s.icon}
      </span>
      {s.label}
    </span>
  );
}

/** "מאושר להגשה" כשכל הקריטריונים מלאים; אחרת כמה מלאים מתוך כמה */
export function ApprovalBadge({ approved, done, total }: { approved: boolean; done: number; total: number }) {
  if (approved)
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-green-800 ring-1 ring-green-200">
        <span aria-hidden>✓</span> מאושר להגשה
      </span>
    );
  return (
    <span className="inline-flex items-center rounded-full bg-slate-50 px-2 py-0.5 text-xs whitespace-nowrap text-slate-700 tabular-nums ring-1 ring-slate-200">
      {done}/{total} מלאים
    </span>
  );
}
