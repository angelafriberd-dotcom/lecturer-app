import { setAttendance } from "@/app/actions/data";
import { ActionForm, SubmitButton } from "@/components/forms";
import { ATTENDANCE_LABELS, summarize, type AttendanceStatus } from "@/lib/attendance";
import { formatDate } from "@/lib/format";

const ACTIVE: Record<AttendanceStatus, string> = {
  present: "!bg-green-700 !text-white !border-green-700",
  late: "!bg-amber-100 !text-amber-900 !border-amber-400",
  absent: "!bg-red-700 !text-white !border-red-700",
};

/** שלושה כפתורים: נוכח/ת / איחור / לא הגיע/ה — הנוכחי מודגש */
export function AttendancePicker({
  classId,
  studentId,
  lessonId,
  current,
}: {
  classId: string;
  studentId: string;
  lessonId: string;
  current: AttendanceStatus | null;
}) {
  return (
    <ActionForm action={setAttendance} className="flex flex-wrap items-center gap-1">
      <input type="hidden" name="class_id" value={classId} />
      <input type="hidden" name="student_id" value={studentId} />
      <input type="hidden" name="lesson_id" value={lessonId} />
      {(Object.keys(ATTENDANCE_LABELS) as AttendanceStatus[]).map((s) => (
        <SubmitButton
          key={s}
          name="status"
          value={s}
          variant="secondary"
          className={`!px-2 !py-1 text-xs ${current === s ? ACTIVE[s] : ""}`}
        >
          {ATTENDANCE_LABELS[s]}
        </SubmitButton>
      ))}
    </ActionForm>
  );
}

// ---------- גרף נוכחות לסטודנט ----------

const CELL: Record<AttendanceStatus | "none", { cls: string; icon: string; label: string }> = {
  present: { cls: "bg-green-700 text-white", icon: "✓", label: "נוכח/ת" },
  late: { cls: "bg-amber-400 text-slate-950", icon: "◷", label: "איחור" },
  absent: { cls: "bg-red-700 text-white", icon: "✕", label: "לא הגיע/ה" },
  none: { cls: "border border-dashed border-slate-300 bg-white text-slate-400", icon: "?", label: "לא סומן" },
};

function Legend() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
      {(["present", "late", "absent", "none"] as const).map((k) => (
        <span key={k} className="flex items-center gap-1.5">
          <span aria-hidden className={`flex h-4 w-4 items-center justify-center rounded text-[10px] ${CELL[k].cls}`}>
            {CELL[k].icon}
          </span>
          {CELL[k].label}
        </span>
      ))}
    </div>
  );
}

/**
 * גרף נוכחות: פס מצטבר (כמה מכל סוג) + ציר זמן של כל השיעורים שהתקיימו.
 * ב-RTL השיעור הראשון מימין.
 */
export function AttendanceChart({
  lessons,
  records,
}: {
  lessons: { id: string; title: string; lesson_date: string | null }[];
  records: { lesson_id: string; status: AttendanceStatus }[];
}) {
  const byLesson = new Map(records.map((r) => [r.lesson_id, r.status]));
  const sum = summarize(records);
  const parts = (["present", "late", "absent"] as const).map((k) => ({ k, n: sum[k] })).filter((p) => p.n > 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
        <div>
          <div className="text-sm text-slate-600">אחוז נוכחות</div>
          <div className="text-3xl font-semibold tabular-nums">{sum.rate === null ? "—" : `${sum.rate}%`}</div>
        </div>
        <dl className="flex gap-6 text-sm tabular-nums">
          <div>
            <dt className="text-slate-600">נוכח/ת</dt>
            <dd className="font-semibold">{sum.present}</dd>
          </div>
          <div>
            <dt className="text-slate-600">איחורים</dt>
            <dd className="font-semibold">{sum.late}</dd>
          </div>
          <div>
            <dt className="text-slate-600">היעדרויות</dt>
            <dd className="font-semibold">{sum.absent}</dd>
          </div>
        </dl>
      </div>

      {sum.marked > 0 && (
        <div
          className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full"
          role="img"
          aria-label={`נוכח/ת ${sum.present}, איחור ${sum.late}, לא הגיע/ה ${sum.absent}`}
        >
          {parts.map((p) => (
            <div
              key={p.k}
              className={CELL[p.k].cls}
              style={{ flexGrow: p.n }}
              title={`${CELL[p.k].label}: ${p.n} (${Math.round((100 * p.n) / sum.marked)}%)`}
            />
          ))}
        </div>
      )}

      <div>
        <div className="mb-2 text-sm font-medium text-slate-700">לפי שיעור</div>
        {lessons.length === 0 ? (
          <p className="text-sm text-slate-500">עדיין לא התקיימו שיעורים.</p>
        ) : (
          <ol className="flex flex-wrap gap-1.5">
            {lessons.map((l, i) => {
              const st = byLesson.get(l.id) ?? "none";
              const c = CELL[st];
              const tip = `שיעור ${i + 1} · ${formatDate(l.lesson_date)} · ${l.title} — ${c.label}`;
              return (
                <li key={l.id} title={tip} aria-label={tip} className="flex flex-col items-center gap-0.5">
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-md text-sm font-semibold ${c.cls}`}
                  >
                    {c.icon}
                  </span>
                  <span className="text-[10px] text-slate-500 tabular-nums">{i + 1}</span>
                </li>
              );
            })}
          </ol>
        )}
      </div>
      <Legend />
    </div>
  );
}
