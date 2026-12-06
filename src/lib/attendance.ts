export type AttendanceStatus = "present" | "late" | "absent";

export const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  present: "נוכח/ת",
  late: "איחור",
  absent: "לא הגיע/ה",
};

export type AttendanceRecord = {
  student_id: string;
  lesson_id: string;
  status: AttendanceStatus;
  notified_at: string | null;
};

/** סיכום נוכחות. אחוז הנוכחות = (נוכח + איחור) ÷ שיעורים שסומנו */
export function summarize(records: { status: AttendanceStatus }[]) {
  const present = records.filter((r) => r.status === "present").length;
  const late = records.filter((r) => r.status === "late").length;
  const absent = records.filter((r) => r.status === "absent").length;
  const marked = present + late + absent;
  const rate = marked > 0 ? Math.round((100 * (present + late)) / marked) : null;
  return { present, late, absent, marked, rate };
}
