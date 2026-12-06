import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { getStudentProgress, getTasks } from "@/lib/data";
import { deleteTask, markTaskDoneForAll, updateTask } from "@/app/actions/data";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, EmptyState } from "@/components/ui";
import { StatusPicker } from "@/components/status-picker";
import { formatDate } from "@/lib/format";
import type { TaskStatus } from "@/lib/progress";
import { TaskFields } from "../task-fields";

export default async function TaskPage({ params }: PageProps<"/classes/[classId]/tasks/[taskId]">) {
  const { classId, taskId } = await params;
  const { supabase } = await requireUser();
  const [tasks, students, { data: statuses }] = await Promise.all([
    getTasks(classId),
    getStudentProgress(classId),
    supabase.from("task_progress").select("student_id, status").eq("task_id", taskId),
  ]);
  const task = tasks.find((t) => t.id === taskId);
  if (!task) notFound();
  const statusOf = new Map((statuses ?? []).map((s) => [s.student_id, s.status as TaskStatus]));

  return (
    <div className="space-y-6">
      <Link href={`/classes/${classId}/tasks`} className="text-sm text-slate-600 hover:text-slate-900">
        → לרשימת הקריטריונים
      </Link>

      <Card
        title={`${task.title} — סימון לכל הכיתה`}
        actions={
          <ActionForm action={markTaskDoneForAll} confirmMessage="לסמן את הקריטריון כ'מלא' לכל הסטודנטים?">
            <input type="hidden" name="class_id" value={classId} />
            <input type="hidden" name="task_id" value={taskId} />
            <SubmitButton variant="secondary" className="text-xs">
              סימון &quot;מלא&quot; לכולם
            </SubmitButton>
          </ActionForm>
        }
      >
        <p className="mb-3 text-sm text-slate-600 tabular-nums">
          {task.due_date && <>יעד: {formatDate(task.due_date)} · </>}
          מלא: {task.done_count} מתוך {students.length} · חלקי: {task.partial_count}
        </p>
        {students.length === 0 ? (
          <EmptyState>אין סטודנטים בכיתה.</EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100">
            {students.map((s) => (
              <li key={s.student_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <Link
                  href={`/classes/${classId}/students/${s.student_id}`}
                  className="text-sm font-medium hover:text-blue-800"
                >
                  {s.full_name}
                </Link>
                <StatusPicker
                  classId={classId}
                  studentId={s.student_id}
                  taskId={taskId}
                  current={statusOf.get(s.student_id) ?? "not_started"}
                />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="עריכת קריטריון">
        <ActionForm action={updateTask} className="grid items-end gap-3 sm:grid-cols-5">
          <input type="hidden" name="class_id" value={classId} />
          <input type="hidden" name="id" value={taskId} />
          <TaskFields t={task} />
          <SubmitButton>שמירה</SubmitButton>
        </ActionForm>
        <ActionForm
          action={deleteTask}
          confirmMessage={`למחוק את "${task.title}"?`}
          className="mt-4 border-t border-slate-100 pt-4"
        >
          <input type="hidden" name="class_id" value={classId} />
          <input type="hidden" name="id" value={taskId} />
          <input type="hidden" name="redirect" value="1" />
          <SubmitButton variant="danger">מחיקת הקריטריון</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
