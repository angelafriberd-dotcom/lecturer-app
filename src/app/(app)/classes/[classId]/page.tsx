import Link from "next/link";
import { getAttendance, getLessons, getStudentProgress, getTasks } from "@/lib/data";
import { summarize } from "@/lib/attendance";
import { todayIL } from "@/lib/format";
import { PACE_THRESHOLD, pct } from "@/lib/progress";
import { Card, EmptyState, StatTile } from "@/components/ui";
import { ApprovalBadge, PaceBadge, ProgressBar, ProgressLegend } from "@/components/progress";

export const metadata = { title: "דשבורד" };

export default async function DashboardPage({ params, searchParams }: PageProps<"/classes/[classId]">) {
  const { classId } = await params;
  const { sort } = await searchParams;
  const [students, lessons, tasks, attendance] = await Promise.all([
    getStudentProgress(classId),
    getLessons(classId),
    getTasks(classId),
    getAttendance(classId),
  ]);
  const today = todayIL();
  const base = `/classes/${classId}`;

  if (students.length === 0 || tasks.length === 0) {
    return (
      <EmptyState>
        כדי לראות דשבורד צריך לפחות סטודנט אחד וקריטריון אחד.{" "}
        <Link className="text-blue-700 underline" href={`${base}/students`}>
          הוספת סטודנטים
        </Link>
        {" · "}
        <Link className="text-blue-700 underline" href={`${base}/tasks`}>
          הגדרת קריטריונים
        </Link>
      </EmptyState>
    );
  }

  // "צפוי" רלוונטי רק כשלפחות לקריטריון אחד יש תאריך יעד
  const hasTargets = tasks.some((t) => t.due_date);
  const expected = hasTargets ? students[0].expected : undefined;
  const avgActual = Math.round(students.reduce((s, x) => s + x.actual, 0) / students.length);
  const approved = students.filter((s) => s.approved).length;
  const behind = students.filter((s) => s.pace === "behind").length;
  const lessonsHeld = lessons.filter((l) => l.lesson_date && l.lesson_date <= today).length;
  const attRate = attendance ? summarize(attendance).rate : null;

  const sorted = [...students].sort((a, b) =>
    sort === "name"
      ? a.full_name.localeCompare(b.full_name, "he")
      : hasTargets
        ? a.gap - b.gap
        : a.actual - b.actual || a.full_name.localeCompare(b.full_name, "he"),
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="סטודנטים" value={students.length} hint={hasTargets ? `${behind} בפיגור מהצפוי` : undefined} />
        <StatTile label="מאושרים להגשה" value={`${approved}/${students.length}`} hint="כל הקריטריונים מלאים" />
        <StatTile
          label="ממוצע התקדמות"
          value={`${avgActual}%`}
          hint={expected !== undefined ? `צפוי להיום: ${expected}%` : `${tasks.length} קריטריונים`}
        />
        <StatTile
          label="שיעורים שהתקיימו"
          value={`${lessonsHeld}/${lessons.length}`}
          hint={attRate !== null ? `נוכחות ממוצעת: ${attRate}%` : undefined}
        />
      </div>

      <Card title="התקדמות הכיתה" actions={<ProgressLegend withExpected={hasTargets} />}>
        <ProgressBar actual={avgActual} expected={expected} size="lg" label="ממוצע כיתתי" />
        <p className="mt-3 text-sm text-slate-600">
          בממוצע הכיתה עומדת ב-<strong className="text-slate-900">{avgActual}%</strong> מהקריטריונים
          {expected !== undefined && (
            <>
              , לעומת <strong className="text-slate-900">{expected}%</strong> שהיו צפויים עד היום
            </>
          )}
          . {approved > 0 ? `${approved} סטודנטים כבר מאושרים להגשה.` : "עדיין אין סטודנטים שמאושרים להגשה."}
        </p>
      </Card>

      <Card
        title="התקדמות לפי סטודנט"
        actions={
          <div className="flex items-center gap-2 text-sm">
            <span className="text-slate-600">מיון:</span>
            <Link
              href={base}
              className={`rounded-md px-2 py-1 ${sort !== "name" ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100"}`}
            >
              {hasTargets ? "פער מהצפוי" : "התקדמות"}
            </Link>
            <Link
              href={`${base}?sort=name`}
              className={`rounded-md px-2 py-1 ${sort === "name" ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100"}`}
            >
              שם
            </Link>
          </div>
        }
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <ProgressLegend withExpected={hasTargets} />
          <Link href={`${base}/progress`} className="text-sm text-blue-700 hover:underline">
            לסימון התקדמות ←
          </Link>
        </div>
        <ul className="divide-y divide-slate-100">
          {sorted.map((s) => (
            <li
              key={s.student_id}
              className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 py-3 sm:grid-cols-[11rem_1fr_6rem_8rem]"
            >
              <Link
                href={`${base}/students/${s.student_id}`}
                className="truncate font-medium text-slate-900 hover:text-blue-800"
              >
                {s.full_name}
              </Link>
              <div className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
                <ProgressBar actual={s.actual} expected={expected} label={s.full_name} />
              </div>
              <div className="hidden text-sm text-slate-700 tabular-nums sm:block">
                {s.actual}%{expected !== undefined && <span className="text-slate-400"> / {s.expected}%</span>}
              </div>
              <div className="col-start-2 row-start-1 flex justify-end gap-1 sm:col-start-auto sm:row-start-auto">
                {hasTargets && !s.approved && <PaceBadge pace={s.pace} />}
                <ApprovalBadge approved={s.approved} done={s.done_tasks} total={s.total_tasks} />
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-slate-500">
          &quot;מלא&quot; נספר כקריטריון שלם ו&quot;חלקי&quot; כחצי.
          {hasTargets &&
            ` "בפיגור" = יותר מ-${PACE_THRESHOLD} נקודות אחוז מתחת לצפוי; "מקדים" = יותר מ-${PACE_THRESHOLD} מעל.`}
        </p>
      </Card>

      <Card title="התקדמות לפי קריטריון">
        <ul className="divide-y divide-slate-100">
          {tasks.map((t, i) => {
            const full = pct(t.done_count, students.length);
            const partial = pct(t.partial_count, students.length);
            return (
              <li
                key={t.id}
                className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-2.5 sm:grid-cols-[16rem_1fr_9rem]"
              >
                <Link href={`${base}/tasks/${t.id}`} className="truncate text-sm font-medium hover:text-blue-800">
                  <span className="text-blue-800 tabular-nums">{i + 1}.</span> {t.title}
                </Link>
                <div
                  className="col-span-2 row-start-2 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-slate-100 sm:col-span-1 sm:row-start-auto"
                  role="img"
                  aria-label={`${t.title}: מלא ${t.done_count}, חלקי ${t.partial_count} מתוך ${students.length}`}
                  title={`מלא ${t.done_count} · חלקי ${t.partial_count} · מתוך ${students.length}`}
                >
                  {full > 0 && <div className="h-full bg-green-700" style={{ width: `${full}%` }} />}
                  {partial > 0 && <div className="h-full bg-amber-300" style={{ width: `${partial}%` }} />}
                </div>
                <div className="col-start-2 row-start-1 text-end text-xs text-slate-700 tabular-nums sm:col-start-auto sm:row-start-auto">
                  מלא {t.done_count} · חלקי {t.partial_count}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="mt-3 flex gap-4 text-xs text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-5 rounded-full bg-green-700" /> מלא
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-5 rounded-full bg-amber-300" /> חלקי
          </span>
        </div>
      </Card>
    </div>
  );
}
