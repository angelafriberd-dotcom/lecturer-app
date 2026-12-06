import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { getAttendance, getStudentProgress } from "@/lib/data";
import { summarize } from "@/lib/attendance";
import { createStudent, deleteStudent } from "@/app/actions/data";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, EmptyState } from "@/components/ui";
import { ApprovalBadge, ProgressBar } from "@/components/progress";
import { StudentFields } from "./student-fields";

export const metadata = { title: "סטודנטים" };

export default async function StudentsPage({ params }: PageProps<"/classes/[classId]/students">) {
  const { classId } = await params;
  const { supabase } = await requireUser();
  const [{ data: students, error }, progress, attendance] = await Promise.all([
    supabase.from("students").select("id, full_name, email, phone").eq("class_id", classId).order("full_name"),
    getStudentProgress(classId),
    getAttendance(classId),
  ]);
  if (error) throw error;
  const byId = new Map(progress.map((p) => [p.student_id, p]));

  return (
    <div className="space-y-6">
      <Card title={`סטודנטים (${students.length})`}>
        {students.length === 0 ? (
          <EmptyState>אין עדיין סטודנטים בכיתה.</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-sm">
              <thead className="text-start text-xs text-slate-500">
                <tr className="border-b border-slate-200">
                  <th className="py-2 text-start font-medium">שם</th>
                  <th className="py-2 text-start font-medium">אימייל</th>
                  <th className="py-2 text-start font-medium">טלפון</th>
                  <th className="w-40 py-2 text-start font-medium">התקדמות</th>
                  <th className="py-2 text-start font-medium">מצב</th>
                  {attendance && <th className="py-2 text-start font-medium">נוכחות</th>}
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((s) => {
                  const p = byId.get(s.id);
                  return (
                    <tr key={s.id}>
                      <td className="py-2.5 font-medium">
                        <Link href={`/classes/${classId}/students/${s.id}`} className="hover:text-blue-800">
                          {s.full_name}
                        </Link>
                      </td>
                      <td className="py-2.5 text-slate-600" dir="ltr" style={{ textAlign: "right" }}>
                        {s.email ?? "—"}
                      </td>
                      <td className="py-2.5 text-slate-600" dir="ltr" style={{ textAlign: "right" }}>
                        {s.phone ?? "—"}
                      </td>
                      <td className="py-2.5 pe-4">{p && <ProgressBar actual={p.actual} label={s.full_name} />}</td>
                      <td className="py-2.5">
                        {p && <ApprovalBadge approved={p.approved} done={p.done_tasks} total={p.total_tasks} />}
                      </td>
                      {attendance && (
                        <td className="py-2.5 tabular-nums">
                          {(() => {
                            const a = summarize(attendance.filter((r) => r.student_id === s.id));
                            return a.rate === null ? "—" : `${a.rate}%`;
                          })()}
                        </td>
                      )}
                      <td className="py-2.5">
                        <div className="flex justify-end gap-2">
                          <Link
                            href={`/classes/${classId}/students/${s.id}`}
                            className="rounded-lg border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50"
                          >
                            פרטים והתקדמות
                          </Link>
                          <ActionForm action={deleteStudent} confirmMessage={`למחוק את ${s.full_name}?`}>
                            <input type="hidden" name="class_id" value={classId} />
                            <input type="hidden" name="id" value={s.id} />
                            <SubmitButton variant="danger" className="!px-2 !py-1 text-xs">
                              מחיקה
                            </SubmitButton>
                          </ActionForm>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="הוספת סטודנט">
        <ActionForm action={createStudent} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input type="hidden" name="class_id" value={classId} />
          <StudentFields />
          <SubmitButton>הוספה</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
