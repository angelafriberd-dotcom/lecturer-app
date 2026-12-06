import { notFound } from "next/navigation";
import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { getAttendance, getLessons, getStudentProgress, getTasks } from "@/lib/data";
import { AttendanceChart } from "@/components/attendance";
import { deleteStudent, updateStudent } from "@/app/actions/data";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, EmptyState } from "@/components/ui";
import { ApprovalBadge, PaceBadge, ProgressBar, ProgressLegend } from "@/components/progress";
import { StatusPicker } from "@/components/status-picker";
import { formatDate, todayIL } from "@/lib/format";
import type { TaskStatus } from "@/lib/progress";
import { StudentFields } from "../student-fields";

export default async function StudentPage({ params }: PageProps<"/classes/[classId]/students/[studentId]">) {
  const { classId, studentId } = await params;
  const { supabase } = await requireUser();
  const [{ data: student }, { data: statuses }, progress, tasks, lessons, attendance] = await Promise.all([
    supabase
      .from("students")
      .select("id, full_name, email, phone, notes")
      .eq("id", studentId)
      .eq("class_id", classId)
      .maybeSingle(),
    supabase.from("task_progress").select("task_id, status").eq("student_id", studentId),
    getStudentProgress(classId),
    getTasks(classId),
    getLessons(classId),
    getAttendance(classId),
  ]);
  if (!student) notFound();
  const p = progress.find((x) => x.student_id === studentId)!;
  const statusOf = new Map((statuses ?? []).map((s) => [s.task_id, s.status as TaskStatus]));
  const today = todayIL();
  const hasTargets = tasks.some((t) => t.due_date);

  return (
    <div className="space-y-6">
      <Link href={`/classes/${classId}/students`} className="text-sm text-slate-600 hover:text-slate-900">
        → לרשימת הסטודנטים
      </Link>

      <Card
        title={student.full_name}
        actions={
          <div className="flex gap-1">
            {hasTargets && !p.approved && <PaceBadge pace={p.pace} />}
            <ApprovalBadge approved={p.approved} done={p.done_tasks} total={p.total_tasks} />
          </div>
        }
      >
        <ProgressBar
          actual={p.actual}
          expected={hasTargets ? p.expected : undefined}
          size="lg"
          label={student.full_name}
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-700">
          <span className="tabular-nums">
            התקדמות <strong>{p.actual}%</strong>
            {hasTargets && (
              <>
                {" "}
                · צפוי <strong>{p.expected}%</strong>
              </>
            )}{" "}
            · מלא {p.done_tasks} · חלקי {p.partial_tasks ?? 0} · מתוך {p.total_tasks} קריטריונים
          </span>
          <ProgressLegend withExpected={hasTargets} />
        </div>
      </Card>

      {attendance && (
        <Card title="נוכחות בשיעורים">
          <AttendanceChart
            lessons={lessons.filter((l) => l.lesson_date && l.lesson_date <= today)}
            records={attendance.filter((a) => a.student_id === studentId)}
          />
        </Card>
      )}

      <Card title="קריטריונים">
        {tasks.length === 0 ? (
          <EmptyState>לא הוגדרו קריטריונים בכיתה.</EmptyState>
        ) : (
          <ol className="divide-y divide-slate-100">
            {tasks.map((t, i) => {
              const status = statusOf.get(t.id) ?? "not_started";
              const overdue = t.due_date && t.due_date <= today && status !== "done";
              return (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div className="flex gap-2">
                    <span className="w-5 shrink-0 text-end text-sm font-semibold text-blue-800 tabular-nums">
                      {i + 1}.
                    </span>
                    <div>
                      <div className="text-sm font-medium">{t.title}</div>
                      {t.due_date && (
                        <div className="text-xs text-slate-500 tabular-nums">
                          יעד: {formatDate(t.due_date)}
                          {overdue && <span className="ms-2 font-medium text-red-700">● תאריך היעד עבר</span>}
                        </div>
                      )}
                    </div>
                  </div>
                  <StatusPicker classId={classId} studentId={studentId} taskId={t.id} current={status} />
                </li>
              );
            })}
          </ol>
        )}
      </Card>

      <Card title="עריכת פרטים">
        <ActionForm action={updateStudent} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input type="hidden" name="class_id" value={classId} />
          <input type="hidden" name="id" value={studentId} />
          <StudentFields s={student} />
          <SubmitButton>שמירה</SubmitButton>
        </ActionForm>
        <ActionForm
          action={deleteStudent}
          confirmMessage={`למחוק את ${student.full_name}? כל נתוני ההתקדמות שלו יימחקו.`}
          className="mt-4 border-t border-slate-100 pt-4"
        >
          <input type="hidden" name="class_id" value={classId} />
          <input type="hidden" name="id" value={studentId} />
          <input type="hidden" name="redirect" value="1" />
          <SubmitButton variant="danger">מחיקת הסטודנט</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
