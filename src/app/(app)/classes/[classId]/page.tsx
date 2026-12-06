import Link from "next/link";
import { getAttendance, getLessons, getStudentProgress, getTasks } from "@/lib/data";
import { summarize } from "@/lib/attendance";
import { todayIL, formatDate } from "@/lib/format";
import { PACE_THRESHOLD, pct } from "@/lib/progress";
import { Card, EmptyState, StatTile } from "@/components/ui";
import { PaceBadge, ProgressBar, ProgressLegend } from "@/components/progress";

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
  const attRate = attendance ? summarize(attendance).rate : null;
  const today = todayIL();
  const base = `/classes/${classId}`;

  if (students.length === 0 || tasks.length === 0) {
    return (
      <EmptyState>
        כדי לראות דשבורד צריך לפחות סטודנט אחד ומשימה אחת.{" "}
        <Link className="text-blue-700 underline" href={`${base}/students`}>
          הוספת סטודנטים
        </Link>
        {" · "}
        <Link className="text-blue-700 underline" href={`${base}/tasks`}>
          הוספת משימות
        </Link>
      </EmptyState>
    );
  }

  // הצפוי זהה לכל הכיתה (תלוי רק במועדי המשימות)
  const expected = students[0].expected;
  const avgActual = Math.round(students.reduce((s, x) => s + x.actual, 0) / students.length);
  const behind = students.filter((s) => s.pace === "behind").length;
  const ahead = students.filter((s) => s.pace === "ahead").length;
  const lessonsHeld = lessons.filter((l) => l.lesson_date && l.lesson_date <= today).length;
  const tasksDue = tasks.filter((t) => t.due_date && t.due_date <= today).length;

  const sorted = [...students].sort((a, b) =>
    sort === "name" ? a.full_name.localeCompare(b.full_name, "he") : a.gap - b.gap,
  );

  const dueTasks = tasks.filter((t) => t.due_date && t.due_date <= today);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="סטודנטים" value={students.length} hint={`${behind} בפיגור · ${ahead} מקדימים`} />
        <StatTile
          label="שיעורים שהתקיימו"
          value={`${lessonsHeld}/${lessons.length}`}
          hint={attRate !== null ? `נוכחות ממוצעת: ${attRate}%` : undefined}
        />
        <StatTile label="משימות שמועדן עבר" value={`${tasksDue}/${tasks.length}`} />
        <StatTile label="ממוצע כיתתי בפועל" value={`${avgActual}%`} hint={`צפוי להיום: ${expected}%`} />
      </div>

      <Card title="התקדמות הכיתה" actions={<ProgressLegend />}>
        <ProgressBar actual={avgActual} expected={expected} size="lg" label="ממוצע כיתתי" />
        <p className="mt-3 text-sm text-slate-600">
          בממוצע הכיתה השלימה <strong className="text-slate-900">{avgActual}%</strong> מהמשימות, לעומת{" "}
          <strong className="text-slate-900">{expected}%</strong> שהיו צפויים עד היום (
          {avgActual >= expected ? `${avgActual - expected} נק׳ מעל הצפוי` : `${expected - avgActual} נק׳ מתחת לצפוי`}).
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
              פער מהצפוי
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
        <div className="mb-3">
          <ProgressLegend />
        </div>
        <ul className="divide-y divide-slate-100">
          {sorted.map((s) => (
            <li
              key={s.student_id}
              className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 py-3 sm:grid-cols-[11rem_1fr_9rem_5rem]"
            >
              <Link
                href={`${base}/students/${s.student_id}`}
                className="truncate font-medium text-slate-900 hover:text-blue-800"
              >
                {s.full_name}
              </Link>
              <div className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
                <ProgressBar actual={s.actual} expected={s.expected} label={s.full_name} />
              </div>
              <div className="hidden text-sm text-slate-700 tabular-nums sm:block">
                {s.actual}% <span className="text-slate-400">/ {s.expected}%</span>
                <span className="ms-1 text-xs text-slate-500">
                  ({s.done_tasks}/{s.total_tasks})
                </span>
              </div>
              <div className="col-start-2 row-start-1 justify-self-end sm:col-start-auto sm:row-start-auto">
                <PaceBadge pace={s.pace} />
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-slate-500">
          &quot;בפיגור&quot; = יותר מ-{PACE_THRESHOLD} נקודות אחוז מתחת לצפוי; &quot;מקדים&quot; = יותר מ-
          {PACE_THRESHOLD} מעל. האחוזים משוקללים לפי משקל המשימות.
        </p>
      </Card>

      <Card title="השלמה לפי משימה (משימות שמועדן עבר)">
        {dueTasks.length === 0 ? (
          <EmptyState>עדיין אין משימות שמועד ההגשה שלהן עבר.</EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100">
            {dueTasks.map((t) => {
              const p = pct(t.done_count, students.length);
              return (
                <li
                  key={t.id}
                  className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-2.5 sm:grid-cols-[14rem_1fr_7rem]"
                >
                  <Link href={`${base}/tasks/${t.id}`} className="truncate text-sm font-medium hover:text-blue-800">
                    {t.title}
                    <span className="ms-2 text-xs font-normal text-slate-500 tabular-nums">
                      {formatDate(t.due_date)}
                    </span>
                  </Link>
                  <div
                    className="col-span-2 row-start-2 h-2.5 rounded-full bg-blue-100 sm:col-span-1 sm:row-start-auto"
                    role="meter"
                    aria-valuenow={p}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${t.title}: ${p}% מהסטודנטים השלימו`}
                    title={`${t.done_count} מתוך ${students.length} השלימו`}
                  >
                    <div className="h-2.5 rounded-full bg-blue-700" style={{ width: `${p}%` }} />
                  </div>
                  <div className="col-start-2 row-start-1 text-end text-sm text-slate-700 tabular-nums sm:col-start-auto sm:row-start-auto">
                    {p}%{" "}
                    <span className="text-xs text-slate-500">
                      ({t.done_count}/{students.length})
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
