import Link from "next/link";
import { getLessons, getStudentProgress, getTasks } from "@/lib/data";
import { createTask } from "@/app/actions/data";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, EmptyState } from "@/components/ui";
import { formatDate, todayIL } from "@/lib/format";
import { pct } from "@/lib/progress";
import { TaskFields } from "./task-fields";

export const metadata = { title: "משימות" };

export default async function TasksPage({ params }: PageProps<"/classes/[classId]/tasks">) {
  const { classId } = await params;
  const [tasks, lessons, students] = await Promise.all([
    getTasks(classId),
    getLessons(classId),
    getStudentProgress(classId),
  ]);
  const today = todayIL();

  return (
    <div className="space-y-6">
      <Card title={`משימות (${tasks.length})`}>
        {tasks.length === 0 ? (
          <EmptyState>אין עדיין משימות.</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-sm">
              <thead className="text-xs text-slate-500">
                <tr className="border-b border-slate-200">
                  <th className="py-2 text-start font-medium">משימה</th>
                  <th className="py-2 text-start font-medium">שיעור</th>
                  <th className="py-2 text-start font-medium">הגשה</th>
                  <th className="py-2 text-start font-medium">משקל</th>
                  <th className="py-2 text-start font-medium">השלימו</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.map((t) => {
                  const past = t.due_date && t.due_date <= today;
                  return (
                    <tr key={t.id}>
                      <td className="py-2.5 font-medium">
                        <Link href={`/classes/${classId}/tasks/${t.id}`} className="hover:text-blue-800">
                          {t.title}
                        </Link>
                      </td>
                      <td className="py-2.5 text-slate-600">{t.lesson_title ?? "—"}</td>
                      <td className={`py-2.5 tabular-nums ${past ? "text-slate-900" : "text-slate-500"}`}>
                        {formatDate(t.due_date)}
                      </td>
                      <td className="py-2.5 tabular-nums">{t.weight}</td>
                      <td className="py-2.5 tabular-nums">
                        {t.done_count}/{students.length}{" "}
                        <span className="text-xs text-slate-500">({pct(t.done_count, students.length)}%)</span>
                      </td>
                      <td className="py-2.5 text-end">
                        <Link
                          href={`/classes/${classId}/tasks/${t.id}`}
                          className="rounded-lg border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50"
                        >
                          סימון ועריכה
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="הוספת משימה">
        <ActionForm action={createTask} className="grid items-end gap-3 sm:grid-cols-6">
          <input type="hidden" name="class_id" value={classId} />
          <TaskFields lessons={lessons} />
          <SubmitButton>הוספה</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
