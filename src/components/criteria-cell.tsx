"use client";

import { useFormPending } from "@/components/forms";
import type { TaskStatus } from "@/lib/progress";

const LOOK: Record<TaskStatus, { cls: string; mark: string; label: string }> = {
  not_started: {
    cls: "border border-slate-300 bg-white text-slate-300 hover:border-blue-400",
    mark: "",
    label: "לא הושלם",
  },
  in_progress: { cls: "bg-amber-200 text-amber-950 hover:bg-amber-300", mark: "½", label: "חלקי" },
  done: { cls: "bg-green-700 text-white hover:bg-green-800", mark: "✓", label: "מלא" },
};

export const NEXT_STATUS: Record<TaskStatus, TaskStatus> = {
  not_started: "in_progress",
  in_progress: "done",
  done: "not_started",
};

/** משבצת בטבלה: לחיצה מעבירה למצב הבא (ריק ← חלקי ← מלא ← ריק) */
export function CriteriaCellButton({ current, title }: { current: TaskStatus; title: string }) {
  const pending = useFormPending();
  const look = LOOK[current];
  const next = LOOK[NEXT_STATUS[current]];
  return (
    <button
      type="submit"
      name="status"
      value={NEXT_STATUS[current]}
      disabled={pending}
      title={`${title}: ${look.label} — לחיצה תשנה ל"${next.label}"`}
      aria-label={`${title}: ${look.label}. לחיצה תשנה ל${next.label}`}
      className={`flex h-9 w-9 items-center justify-center rounded-md text-base font-bold transition disabled:opacity-50 ${look.cls}`}
    >
      {pending ? "…" : look.mark}
    </button>
  );
}

export function CriteriaLegend() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
      {(["done", "in_progress", "not_started"] as const).map((k) => (
        <span key={k} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={`flex h-5 w-5 items-center justify-center rounded text-xs font-bold ${LOOK[k].cls}`}
          >
            {LOOK[k].mark}
          </span>
          {LOOK[k].label}
        </span>
      ))}
    </div>
  );
}
