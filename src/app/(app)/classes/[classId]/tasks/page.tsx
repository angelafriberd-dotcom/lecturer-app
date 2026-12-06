import Link from "next/link";
import { getStudentProgress, getTasks } from "@/lib/data";
import { createTask, deleteTask, moveTask, updateTask } from "@/app/actions/data";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, EmptyState } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { TaskFields } from "./task-fields";

export const metadata = { title: "קריטריונים" };

export default async function CriteriaPage({ params }: PageProps<"/classes/[classId]/tasks">) {
  const { classId } = await params;
  const [tasks, students] = await Promise.all([getTasks(classId), getStudentProgress(classId)]);

  return (
    <div className="space-y-6">
      <Card title={`קריטריונים לאישור הגשת פרויקט הגמר (${tasks.length})`}>
        <p className="mb-4 text-sm text-slate-600">
          כל הקריטריונים שווים במשקל. &quot;מלא&quot; נספר כקריטריון שלם ו&quot;חלקי&quot; כחצי. סטודנט שכל הקריטריונים
          שלו במצב &quot;מלא&quot; — מאושר להגשה.
        </p>
        {tasks.length === 0 ? (
          <EmptyState>אין עדיין קריטריונים. הוסיפי את הראשון למטה.</EmptyState>
        ) : (
          <ol className="divide-y divide-slate-100">
            {tasks.map((t, i) => (
              <li key={t.id} className="py-2.5">
                <details className="group">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-700 text-xs font-semibold text-white tabular-nums">
                        {i + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium">{t.title}</div>
                        <div className="text-xs text-slate-500 tabular-nums">
                          מלא: {t.done_count}/{students.length} · חלקי: {t.partial_count}
                          {t.due_date && ` · יעד: ${formatDate(t.due_date)}`}
                          {t.description && ` · ${t.description}`}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs text-blue-700 group-open:hidden">עריכה</span>
                    <span className="hidden text-xs text-slate-500 group-open:inline">סגירה</span>
                  </summary>
                  <div className="mt-3 space-y-3 rounded-lg bg-slate-50 p-3">
                    <ActionForm action={updateTask} className="grid items-end gap-3 sm:grid-cols-5">
                      <input type="hidden" name="class_id" value={classId} />
                      <input type="hidden" name="id" value={t.id} />
                      <TaskFields t={t} />
                      <SubmitButton>שמירה</SubmitButton>
                    </ActionForm>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-600">מיקום:</span>
                      <ActionForm action={moveTask}>
                        <input type="hidden" name="class_id" value={classId} />
                        <input type="hidden" name="id" value={t.id} />
                        <input type="hidden" name="dir" value="up" />
                        <SubmitButton variant="secondary" className="!px-2 !py-1 text-xs">
                          ▲ למעלה
                        </SubmitButton>
                      </ActionForm>
                      <ActionForm action={moveTask}>
                        <input type="hidden" name="class_id" value={classId} />
                        <input type="hidden" name="id" value={t.id} />
                        <input type="hidden" name="dir" value="down" />
                        <SubmitButton variant="secondary" className="!px-2 !py-1 text-xs">
                          ▼ למטה
                        </SubmitButton>
                      </ActionForm>
                      <Link
                        href={`/classes/${classId}/tasks/${t.id}`}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs hover:bg-slate-50"
                      >
                        סימון לכל הכיתה
                      </Link>
                      <ActionForm
                        action={deleteTask}
                        confirmMessage={`למחוק את הקריטריון "${t.title}"? הסימונים של כל הסטודנטים בקריטריון הזה יימחקו.`}
                        className="ms-auto"
                      >
                        <input type="hidden" name="class_id" value={classId} />
                        <input type="hidden" name="id" value={t.id} />
                        <SubmitButton variant="danger" className="!px-2 !py-1 text-xs">
                          מחיקה
                        </SubmitButton>
                      </ActionForm>
                    </div>
                  </div>
                </details>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <Card title="הוספת קריטריון">
        <ActionForm action={createTask} className="grid items-end gap-3 sm:grid-cols-5">
          <input type="hidden" name="class_id" value={classId} />
          <TaskFields />
          <SubmitButton>הוספה</SubmitButton>
        </ActionForm>
        <p className="mt-2 text-xs text-slate-500">קריטריון חדש נוסף בסוף הרשימה. אפשר להזיז אותו אחר כך.</p>
      </Card>
    </div>
  );
}
