"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import type { ActionState } from "@/components/forms";
import type { TaskStatus } from "@/lib/progress";
import type { AttendanceStatus } from "@/lib/attendance";
import { isDemoAddress, isMailConfigured, sendAbsenceEmail } from "@/lib/mailer";

// ---------- עזרים ----------

function text(fd: FormData, key: string) {
  const v = fd.get(key);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}

function required(fd: FormData, key: string, label: string) {
  const v = text(fd, key);
  if (!v) throw new UserError(`יש למלא ${label}`);
  return v;
}

class UserError extends Error {}

/** מריץ פעולה ומחזיר שגיאה ידידותית בעברית במקום לקרוס */
async function run(fn: () => Promise<void>): Promise<ActionState> {
  try {
    await fn();
    return null;
  } catch (e) {
    if (e instanceof UserError) return { error: e.message };
    throw e; // כולל redirect() — חייב לעבור הלאה
  }
}

function check(error: { message: string } | null) {
  if (error) throw new UserError(`השמירה נכשלה: ${error.message}`);
}

function refresh(classId: string) {
  revalidatePath(`/classes/${classId}`, "layout");
}

// ---------- כיתות ----------

function classFields(fd: FormData) {
  const start_date = text(fd, "start_date");
  const end_date = text(fd, "end_date");
  if (start_date && end_date && end_date < start_date)
    throw new UserError("תאריך הסיום חייב להיות באותו יום או אחרי תאריך ההתחלה");
  return {
    name: required(fd, "name", "שם כיתה"),
    description: text(fd, "description"),
    start_date,
    end_date,
    // תיבת הסימון קיימת רק בטופס ההגדרות; בטופס יצירה נשארת ברירת המחדל (פעיל)
    ...(fd.has("notify_absence_field") ? { notify_absence: fd.get("notify_absence") === "on" } : {}),
  };
}

export async function createClass(_: ActionState, fd: FormData): Promise<ActionState> {
  let id = "";
  const res = await run(async () => {
    const { supabase } = await requireUser();
    const { data, error } = await supabase.from("classes").insert(classFields(fd)).select("id").single();
    check(error);
    id = data!.id;
  });
  if (res) return res;
  revalidatePath("/");
  redirect(`/classes/${id}`);
}

export async function updateClass(_: ActionState, fd: FormData): Promise<ActionState> {
  const classId = required(fd, "class_id", "כיתה");
  return run(async () => {
    const { supabase } = await requireUser();
    const { error } = await supabase.from("classes").update(classFields(fd)).eq("id", classId);
    check(error);
    refresh(classId);
    revalidatePath("/");
  });
}

export async function deleteClass(_: ActionState, fd: FormData): Promise<ActionState> {
  const res = await run(async () => {
    const { supabase } = await requireUser();
    const { error } = await supabase
      .from("classes")
      .delete()
      .eq("id", required(fd, "class_id", "כיתה"));
    check(error);
  });
  if (res) return res;
  revalidatePath("/");
  redirect("/");
}

export async function seedDemoClass(): Promise<ActionState> {
  let id = "";
  const res = await run(async () => {
    const { supabase } = await requireUser();
    const { data, error } = await supabase.rpc("seed_demo_class");
    check(error);
    id = data as string;
    // נוכחות לדמו (אם הורץ 0002_attendance.sql). לא שולח מיילים.
    const { error: attErr } = await supabase.rpc("seed_demo_attendance", { p_class: id });
    if (attErr && attErr.code !== "PGRST202") check(attErr);
  });
  if (res) return res;
  revalidatePath("/");
  redirect(`/classes/${id}`);
}

// ---------- סטודנטים ----------

function studentFields(fd: FormData) {
  return {
    full_name: required(fd, "full_name", "שם מלא"),
    email: text(fd, "email"),
    phone: text(fd, "phone"),
    notes: text(fd, "notes"),
  };
}

export async function createStudent(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const classId = required(fd, "class_id", "כיתה");
    const { supabase } = await requireUser();
    const { error } = await supabase.from("students").insert({ class_id: classId, ...studentFields(fd) });
    check(error);
    refresh(classId);
  });
}

export async function updateStudent(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const classId = required(fd, "class_id", "כיתה");
    const { supabase } = await requireUser();
    const { error } = await supabase
      .from("students")
      .update(studentFields(fd))
      .eq("id", required(fd, "id", "סטודנט"));
    check(error);
    refresh(classId);
  });
}

export async function deleteStudent(_: ActionState, fd: FormData): Promise<ActionState> {
  const classId = required(fd, "class_id", "כיתה");
  const res = await run(async () => {
    const { supabase } = await requireUser();
    const { error } = await supabase
      .from("students")
      .delete()
      .eq("id", required(fd, "id", "סטודנט"));
    check(error);
    refresh(classId);
  });
  if (res) return res;
  if (fd.get("redirect") === "1") redirect(`/classes/${classId}/students`);
  return null;
}

// ---------- שיעורים ----------

function lessonFields(fd: FormData) {
  return {
    title: required(fd, "title", "כותרת"),
    description: text(fd, "description"),
    lesson_date: text(fd, "lesson_date"),
  };
}

export async function createLesson(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const classId = required(fd, "class_id", "כיתה");
    const { supabase } = await requireUser();
    const { error } = await supabase.from("lessons").insert({ class_id: classId, ...lessonFields(fd) });
    check(error);
    refresh(classId);
  });
}

export async function updateLesson(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const classId = required(fd, "class_id", "כיתה");
    const { supabase } = await requireUser();
    const { error } = await supabase
      .from("lessons")
      .update(lessonFields(fd))
      .eq("id", required(fd, "id", "שיעור"));
    check(error);
    refresh(classId);
  });
}

export async function deleteLesson(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const classId = required(fd, "class_id", "כיתה");
    const { supabase } = await requireUser();
    const { error } = await supabase
      .from("lessons")
      .delete()
      .eq("id", required(fd, "id", "שיעור"));
    check(error);
    refresh(classId);
  });
}

// ---------- משימות ----------

function taskFields(fd: FormData) {
  const weight = Number(text(fd, "weight") ?? "1");
  if (!Number.isFinite(weight) || weight <= 0) throw new UserError("המשקל חייב להיות מספר גדול מ-0");
  return {
    title: required(fd, "title", "כותרת"),
    description: text(fd, "description"),
    due_date: text(fd, "due_date"),
    lesson_id: text(fd, "lesson_id"),
    weight,
  };
}

export async function createTask(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const classId = required(fd, "class_id", "כיתה");
    const { supabase } = await requireUser();
    const { error } = await supabase.from("tasks").insert({ class_id: classId, ...taskFields(fd) });
    check(error);
    refresh(classId);
  });
}

export async function updateTask(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const classId = required(fd, "class_id", "כיתה");
    const { supabase } = await requireUser();
    const { error } = await supabase
      .from("tasks")
      .update(taskFields(fd))
      .eq("id", required(fd, "id", "משימה"));
    check(error);
    refresh(classId);
  });
}

export async function deleteTask(_: ActionState, fd: FormData): Promise<ActionState> {
  const classId = required(fd, "class_id", "כיתה");
  const res = await run(async () => {
    const { supabase } = await requireUser();
    const { error } = await supabase
      .from("tasks")
      .delete()
      .eq("id", required(fd, "id", "משימה"));
    check(error);
    refresh(classId);
  });
  if (res) return res;
  if (fd.get("redirect") === "1") redirect(`/classes/${classId}/tasks`);
  return null;
}

// ---------- סימון מצב משימה לסטודנט ----------

const STATUSES: TaskStatus[] = ["not_started", "in_progress", "done"];

export async function setTaskStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const classId = required(fd, "class_id", "כיתה");
    const status = text(fd, "status") as TaskStatus;
    if (!STATUSES.includes(status)) throw new UserError("מצב לא חוקי");
    const { supabase } = await requireUser();
    const { error } = await supabase.from("task_progress").upsert({
      student_id: required(fd, "student_id", "סטודנט"),
      task_id: required(fd, "task_id", "משימה"),
      status,
    });
    check(error);
    refresh(classId);
  });
}

/** מסמן משימה כ"הושלם" לכל הסטודנטים בכיתה */
export async function markTaskDoneForAll(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const classId = required(fd, "class_id", "כיתה");
    const taskId = required(fd, "task_id", "משימה");
    const { supabase } = await requireUser();
    const { data: students, error: e1 } = await supabase.from("students").select("id").eq("class_id", classId);
    check(e1);
    if (!students?.length) return;
    const { error } = await supabase
      .from("task_progress")
      .upsert(students.map((s) => ({ student_id: s.id, task_id: taskId, status: "done" })));
    check(error);
    refresh(classId);
  });
}

// ---------- נוכחות ----------

const ATTENDANCE: AttendanceStatus[] = ["present", "late", "absent"];

/**
 * שומר נוכחות של סטודנט בשיעור.
 * סימון "לא הגיע/ה" שולח לסטודנט מייל — פעם אחת בלבד לכל שיעור,
 * ורק אם ההגדרה פעילה בכיתה, יש לסטודנט מייל, ושליחת מיילים הוגדרה.
 */
export async function setAttendance(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const classId = required(fd, "class_id", "כיתה");
    const studentId = required(fd, "student_id", "סטודנט");
    const lessonId = required(fd, "lesson_id", "שיעור");
    const status = text(fd, "status") as AttendanceStatus;
    if (!ATTENDANCE.includes(status)) throw new UserError("מצב נוכחות לא חוקי");

    const { supabase, user } = await requireUser();
    const { data: row, error } = await supabase
      .from("attendance")
      .upsert({ student_id: studentId, lesson_id: lessonId, status })
      .select("notified_at")
      .single();
    check(error);
    refresh(classId);

    if (status !== "absent" || row?.notified_at) return;

    const [{ data: student }, { data: lesson }, { data: cls }] = await Promise.all([
      supabase.from("students").select("full_name, email").eq("id", studentId).single(),
      supabase.from("lessons").select("title, lesson_date").eq("id", lessonId).single(),
      supabase.from("classes").select("name, notify_absence").eq("id", classId).single(),
    ]);
    if (!cls?.notify_absence || !student?.email || isDemoAddress(student.email) || !isMailConfigured()) return;

    try {
      await sendAbsenceEmail({
        to: student.email,
        replyTo: user.email,
        studentName: student.full_name,
        className: cls.name,
        lessonTitle: lesson?.title ?? "השיעור",
        lessonDate: lesson?.lesson_date ?? null,
      });
    } catch (e) {
      throw new UserError(`הנוכחות נשמרה, אבל שליחת המייל נכשלה: ${(e as Error).message}`);
    }
    const { error: e2 } = await supabase
      .from("attendance")
      .update({ notified_at: new Date().toISOString() })
      .eq("student_id", studentId)
      .eq("lesson_id", lessonId);
    check(e2);
    refresh(classId);
  });
}

/** מסמן "נוכח/ת" לכל מי שעוד לא סומן בשיעור (לא משנה סימונים קיימים) */
export async function markRestPresent(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const classId = required(fd, "class_id", "כיתה");
    const lessonId = required(fd, "lesson_id", "שיעור");
    const { supabase } = await requireUser();
    const [{ data: students, error: e1 }, { data: marked, error: e2 }] = await Promise.all([
      supabase.from("students").select("id").eq("class_id", classId),
      supabase.from("attendance").select("student_id").eq("lesson_id", lessonId),
    ]);
    check(e1);
    check(e2);
    const done = new Set((marked ?? []).map((m) => m.student_id));
    const rows = (students ?? [])
      .filter((s) => !done.has(s.id))
      .map((s) => ({ student_id: s.id, lesson_id: lessonId, status: "present" }));
    if (rows.length === 0) return;
    const { error } = await supabase.from("attendance").insert(rows);
    check(error);
    refresh(classId);
  });
}
