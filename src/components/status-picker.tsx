import { setTaskStatus } from "@/app/actions/data";
import { ActionForm, SubmitButton } from "@/components/forms";
import { TASK_STATUS_LABELS, type TaskStatus } from "@/lib/progress";

const ACTIVE: Record<TaskStatus, string> = {
  not_started: "!bg-slate-700 !text-white !border-slate-700",
  in_progress: "!bg-amber-100 !text-amber-900 !border-amber-300",
  done: "!bg-green-700 !text-white !border-green-700",
};

/** שלושה כפתורים: לא התחיל / בתהליך / הושלם — הנוכחי מודגש */
export function StatusPicker({
  classId,
  studentId,
  taskId,
  current,
}: {
  classId: string;
  studentId: string;
  taskId: string;
  current: TaskStatus;
}) {
  return (
    <ActionForm action={setTaskStatus} className="flex flex-wrap gap-1">
      <input type="hidden" name="class_id" value={classId} />
      <input type="hidden" name="student_id" value={studentId} />
      <input type="hidden" name="task_id" value={taskId} />
      {(Object.keys(TASK_STATUS_LABELS) as TaskStatus[]).map((s) => (
        <SubmitButton
          key={s}
          name="status"
          value={s}
          variant="secondary"
          className={`!px-2 !py-1 text-xs ${current === s ? ACTIVE[s] : ""}`}
        >
          {s === "done" ? "✓ " : s === "in_progress" ? "½ " : ""}
          {TASK_STATUS_LABELS[s]}
        </SubmitButton>
      ))}
    </ActionForm>
  );
}
