import Link from "next/link";
import { getAttendance, getLessons, getTasks } from "@/lib/data";
import { summarize } from "@/lib/attendance";
import { createLesson, deleteLesson, updateLesson } from "@/app/actions/data";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, EmptyState, Field, inputClass } from "@/components/ui";
import { formatDate, todayIL } from "@/lib/format";

export const metadata = { title: "שיעורים" };

function LessonFields({ l }: { l?: { title: string; lesson_date: string | null; description: string | null } }) {
  return (
    <>
      <Field label="כותרת *" className="sm:col-span-2">
        <input name="title" required defaultValue={l?.title} className={inputClass} />
      </Field>
      <Field label="תאריך">
        <input name="lesson_date" type="date" defaultValue={l?.lesson_date ?? ""} className={inputClass} />
      </Field>
      <Field label="תיאור / נושאים" className="sm:col-span-2">
        <input name="description" defaultValue={l?.description ?? ""} className={inputClass} />
      </Field>
    </>
  );
}

export default async function LessonsPage({ params }: PageProps<"/classes/[classId]/lessons">) {
  const { classId } = await params;
  const [lessons, tasks, attendance] = await Promise.all([
    getLessons(classId),
    getTasks(classId),
    getAttendance(classId),
  ]);
  const today = todayIL();

  return (
    <div className="space-y-6">
      <Card title={`שיעורים (${lessons.length})`}>
        {lessons.length === 0 ? (
          <EmptyState>אין עדיין שיעורים.</EmptyState>
        ) : (
          <ol className="divide-y divide-slate-100">
            {lessons.map((l, i) => {
              const lessonTasks = tasks.filter((t) => t.lesson_id === l.id);
              const held = l.lesson_date && l.lesson_date <= today;
              return (
                <li key={l.id} className="py-3">
                  <details className="group">
                    <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                            held ? "bg-blue-700 text-white" : "bg-slate-100 text-slate-600"
                          }`}
                          title={held ? "התקיים" : "עתידי"}
                        >
                          {i + 1}
                        </span>
                        <div>
                          <div className="text-sm font-medium">{l.title}</div>
                          <div className="text-xs text-slate-500 tabular-nums">
                            {formatDate(l.lesson_date)}
                            {lessonTasks.length > 0 && ` · ${lessonTasks.length} משימות`}
                            {l.description && ` · ${l.description}`}
                          </div>
                        </div>
                      </div>
                      <Link
                        href={`/classes/${classId}/lessons/${l.id}`}
                        className="rounded-lg border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50"
                      >
                        נוכחות
                        {attendance &&
                          (() => {
                            const sum = summarize(attendance.filter((a) => a.lesson_id === l.id));
                            return sum.marked > 0 ? ` · ${sum.present + sum.late}/${sum.marked}` : "";
                          })()}
                      </Link>
                      <span className="text-xs text-blue-700 group-open:hidden">עריכה</span>
                      <span className="hidden text-xs text-slate-500 group-open:inline">סגירה</span>
                    </summary>
                    <div className="mt-3 rounded-lg bg-slate-50 p-3">
                      <ActionForm action={updateLesson} className="grid items-end gap-3 sm:grid-cols-6">
                        <input type="hidden" name="class_id" value={classId} />
                        <input type="hidden" name="id" value={l.id} />
                        <LessonFields l={l} />
                        <SubmitButton>שמירה</SubmitButton>
                      </ActionForm>
                      <ActionForm
                        action={deleteLesson}
                        confirmMessage={`למחוק את "${l.title}"? המשימות של השיעור יישארו, בלי שיוך לשיעור.`}
                        className="mt-3"
                      >
                        <input type="hidden" name="class_id" value={classId} />
                        <input type="hidden" name="id" value={l.id} />
                        <SubmitButton variant="danger" className="!py-1 text-xs">
                          מחיקת השיעור
                        </SubmitButton>
                      </ActionForm>
                    </div>
                  </details>
                </li>
              );
            })}
          </ol>
        )}
      </Card>

      <Card title="הוספת שיעור">
        <ActionForm action={createLesson} className="grid items-end gap-3 sm:grid-cols-6">
          <input type="hidden" name="class_id" value={classId} />
          <LessonFields />
          <SubmitButton>הוספה</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
