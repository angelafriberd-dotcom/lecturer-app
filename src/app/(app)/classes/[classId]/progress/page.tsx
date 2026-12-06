import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { getStudentProgress, getTasks } from "@/lib/data";
import { setTaskStatus } from "@/app/actions/data";
import { ActionForm } from "@/components/forms";
import { Card, EmptyState } from "@/components/ui";
import { ApprovalBadge } from "@/components/progress";
import { CriteriaCellButton, CriteriaLegend } from "@/components/criteria-cell";
import type { TaskStatus } from "@/lib/progress";

export const metadata = { title: "סימון התקדמות" };

export default async function ProgressMatrixPage({ params }: PageProps<"/classes/[classId]/progress">) {
  const { classId } = await params;
  const { supabase } = await requireUser();
  const [students, tasks, { data: statuses, error }] = await Promise.all([
    getStudentProgress(classId),
    getTasks(classId),
    supabase
      .from("task_progress")
      .select("student_id, task_id, status, tasks!inner(class_id)")
      .eq("tasks.class_id", classId),
  ]);
  if (error) throw error;
  const statusOf = new Map((statuses ?? []).map((s) => [`${s.student_id}:${s.task_id}`, s.status as TaskStatus]));
  const base = `/classes/${classId}`;

  if (tasks.length === 0 || students.length === 0) {
    return (
      <EmptyState>
        כדי לסמן התקדמות צריך סטודנטים וקריטריונים.{" "}
        <Link className="text-blue-700 underline" href={`${base}/tasks`}>
          הגדרת קריטריונים
        </Link>
        {" · "}
        <Link className="text-blue-700 underline" href={`${base}/students`}>
          הוספת סטודנטים
        </Link>
      </EmptyState>
    );
  }

  return (
    <div className="space-y-4">
      <Card title="הקריטריונים">
        <ol className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {tasks.map((t, i) => (
            <li key={t.id} className="flex gap-2">
              <span className="w-5 shrink-0 text-end font-semibold text-blue-800 tabular-nums">{i + 1}.</span>
              <span>{t.title}</span>
            </li>
          ))}
        </ol>
      </Card>

      <Card title="סימון התקדמות" actions={<CriteriaLegend />}>
        <p className="mb-3 text-xs text-slate-500">
          לחיצה על משבצת משנה את המצב: ריק ← ½ חלקי ← ✓ מלא ← ריק. השמירה מיידית.
        </p>
        <div className="-mx-4 overflow-x-auto px-4 sm:-mx-5 sm:px-5">
          <table className="border-separate border-spacing-1 text-sm">
            <thead>
              <tr>
                <th className="sticky start-0 z-10 bg-white py-1 pe-3 text-start text-xs font-medium text-slate-500">
                  סטודנט/ית
                </th>
                {tasks.map((t, i) => (
                  <th
                    key={t.id}
                    title={t.title}
                    className="w-9 text-center text-xs font-semibold text-blue-800 tabular-nums"
                  >
                    {i + 1}
                  </th>
                ))}
                <th className="ps-3 text-start text-xs font-medium text-slate-500">התקדמות</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.student_id}>
                  <th
                    scope="row"
                    className="sticky start-0 z-10 max-w-40 truncate bg-white py-1 pe-3 text-start font-medium whitespace-nowrap"
                  >
                    <Link href={`${base}/students/${s.student_id}`} className="hover:text-blue-800">
                      {s.full_name}
                    </Link>
                  </th>
                  {tasks.map((t, i) => (
                    <td key={t.id} className="p-0">
                      <ActionForm action={setTaskStatus}>
                        <input type="hidden" name="class_id" value={classId} />
                        <input type="hidden" name="student_id" value={s.student_id} />
                        <input type="hidden" name="task_id" value={t.id} />
                        <CriteriaCellButton
                          current={statusOf.get(`${s.student_id}:${t.id}`) ?? "not_started"}
                          title={`${s.full_name} · ${i + 1}. ${t.title}`}
                        />
                      </ActionForm>
                    </td>
                  ))}
                  <td className="ps-3 whitespace-nowrap">
                    <span className="me-2 font-semibold tabular-nums">{s.actual}%</span>
                    <ApprovalBadge approved={s.approved} done={s.done_tasks} total={s.total_tasks} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
