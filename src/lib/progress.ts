// חישובי התקדמות — "צפוי" מול "בפועל"
//
// צפוי  = משקל המשימות שמועד ההגשה שלהן כבר עבר ÷ משקל כל המשימות בכיתה
// בפועל = משקל המשימות שהסטודנט סיים ÷ משקל כל המשימות בכיתה
// (המספרים עצמם מחושבים ב-SQL, בתצוגה student_progress)

export type ProgressRow = {
  student_id: string;
  class_id: string;
  full_name: string;
  total_tasks: number;
  done_tasks: number;
  total_weight: number | string;
  expected_weight: number | string;
  done_weight: number | string;
};

export type Pace = "ahead" | "on_track" | "behind";

/** סטייה (בנקודות אחוז) שמעבר לה סטודנט נחשב מקדים / בפיגור */
export const PACE_THRESHOLD = 10;

export function pct(part: number | string, total: number | string) {
  const t = Number(total);
  return t > 0 ? Math.round((100 * Number(part)) / t) : 0;
}

export function paceOf(actual: number, expected: number): Pace {
  if (actual < expected - PACE_THRESHOLD) return "behind";
  if (actual > expected + PACE_THRESHOLD) return "ahead";
  return "on_track";
}

export function withPercents(row: ProgressRow) {
  const actual = pct(row.done_weight, row.total_weight);
  const expected = pct(row.expected_weight, row.total_weight);
  return { ...row, actual, expected, gap: actual - expected, pace: paceOf(actual, expected) };
}

export type StudentWithPercents = ReturnType<typeof withPercents>;

export const TASK_STATUS_LABELS = {
  not_started: "לא התחיל",
  in_progress: "בתהליך",
  done: "הושלם",
} as const;

export type TaskStatus = keyof typeof TASK_STATUS_LABELS;
