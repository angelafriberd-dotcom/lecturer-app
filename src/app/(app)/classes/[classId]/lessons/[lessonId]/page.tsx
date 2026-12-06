import Link from "next/link";
import { notFound } from "next/navigation";
import { getAttendance, getLessons, getStudentProgress } from "@/lib/data";
import { markRestPresent, sendAbsenceMail, sendAbsenceMailToAll } from "@/app/actions/data";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, EmptyState, StatTile } from "@/components/ui";
import { AttendancePicker } from "@/components/attendance";
import { summarize } from "@/lib/attendance";
import { formatDate } from "@/lib/format";
import { isMailConfigured } from "@/lib/mailer";

export const metadata = { title: "נוכחות" };

const timeFmt = new Intl.DateTimeFormat("he-IL", {
  timeZone: "Asia/Jerusalem",
  hour: "2-digit",
  minute: "2-digit",
});

export default async function LessonAttendancePage({ params }: PageProps<"/classes/[classId]/lessons/[lessonId]">) {
  const { classId, lessonId } = await params;
  const [lessons, students, attendance] = await Promise.all([
    getLessons(classId),
    getStudentProgress(classId),
    getAttendance(classId),
  ]);
  const lesson = lessons.find((l) => l.id === lessonId);
  if (!lesson) notFound();
  const index = lessons.indexOf(lesson) + 1;

  if (attendance === null) {
    return (
      <EmptyState>
        טבלת הנוכחות עוד לא נוצרה במסד הנתונים. יש להריץ את הקובץ <code>supabase/migrations/0002_attendance.sql</code>{" "}
        ב-SQL Editor של Supabase.
      </EmptyState>
    );
  }

  const records = attendance.filter((a) => a.lesson_id === lessonId);
  const byStudent = new Map(records.map((r) => [r.student_id, r]));
  const sum = summarize(records);
  const unmarked = students.length - records.length;
  const absentNotMailed = records.filter((r) => r.status === "absent" && !r.notified_at).length;
  const mailReady = isMailConfigured();

  return (
    <div className="space-y-6">
      <Link href={`/classes/${classId}/lessons`} className="text-sm text-slate-600 hover:text-slate-900">
        → לרשימת השיעורים
      </Link>

      <div>
        <h2 className="text-lg font-semibold">
          נוכחות · שיעור {index}: {lesson.title}
        </h2>
        <p className="text-sm text-slate-600 tabular-nums">{formatDate(lesson.lesson_date)}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="נוכחים" value={sum.present} />
        <StatTile label="איחורים" value={sum.late} />
        <StatTile label="לא הגיעו" value={sum.absent} />
        <StatTile label="עוד לא סומנו" value={unmarked} />
      </div>

      {!mailReady && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          ✉ שליחת מיילים עוד לא הוגדרה (SMTP_USER ו-SMTP_PASS ב-Vercel). הנוכחות נשמרת כרגיל.
        </p>
      )}

      <Card
        title="סימון נוכחות"
        actions={
          <div className="flex flex-wrap gap-2">
            {mailReady && absentNotMailed > 1 && (
              <ActionForm
                action={sendAbsenceMailToAll}
                confirmMessage={`לשלוח מייל ל-${absentNotMailed} הנעדרים שעוד לא קיבלו?`}
              >
                <input type="hidden" name="class_id" value={classId} />
                <input type="hidden" name="lesson_id" value={lessonId} />
                <SubmitButton variant="secondary" className="text-xs">
                  ✉ מייל לכל הנעדרים ({absentNotMailed})
                </SubmitButton>
              </ActionForm>
            )}
            {unmarked > 0 && (
              <ActionForm action={markRestPresent}>
                <input type="hidden" name="class_id" value={classId} />
                <input type="hidden" name="lesson_id" value={lessonId} />
                <SubmitButton variant="secondary" className="text-xs">
                  סימון כל השאר כנוכחים ({unmarked})
                </SubmitButton>
              </ActionForm>
            )}
          </div>
        }
      >
        <p className="mb-3 text-xs text-slate-500">
          ליד סטודנט שסומן &quot;לא הגיע/ה&quot; יופיע כפתור לשליחת מייל עם בקשה לציין את סיבת החיסור. את הנוסח אפשר
          לשנות בלשונית{" "}
          <Link href={`/classes/${classId}/settings`} className="underline">
            הגדרות
          </Link>
          .
        </p>
        {students.length === 0 ? (
          <EmptyState>אין סטודנטים בכיתה.</EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100">
            {students.map((s) => {
              const r = byStudent.get(s.student_id);
              return (
                <li key={s.student_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <Link
                    href={`/classes/${classId}/students/${s.student_id}`}
                    className="text-sm font-medium hover:text-blue-800"
                  >
                    {s.full_name}
                  </Link>
                  <div className="flex flex-wrap items-center gap-2">
                    {r?.status === "absent" && mailReady && (
                      <ActionForm action={sendAbsenceMail} className="flex flex-wrap items-center gap-2">
                        <input type="hidden" name="class_id" value={classId} />
                        <input type="hidden" name="student_id" value={s.student_id} />
                        <input type="hidden" name="lesson_id" value={lessonId} />
                        {r.notified_at ? (
                          <>
                            <span className="text-xs text-green-800 tabular-nums">
                              ✓ נשלח מייל {timeFmt.format(new Date(r.notified_at))}
                            </span>
                            <SubmitButton variant="secondary" className="!px-2 !py-1 text-xs">
                              שליחה שוב
                            </SubmitButton>
                          </>
                        ) : (
                          <SubmitButton className="!px-2 !py-1 text-xs">✉ שליחת מייל</SubmitButton>
                        )}
                      </ActionForm>
                    )}
                    <AttendancePicker
                      classId={classId}
                      studentId={s.student_id}
                      lessonId={lessonId}
                      current={r?.status ?? null}
                    />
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
