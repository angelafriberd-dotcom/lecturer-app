"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import type { ActionState } from "@/components/forms";
import type { TaskStatus } from "@/lib/progress";
import type { AttendanceStatus } from "@/lib/attendance";
import { ABSENCE_SUBJECT, DEFAULT_ABSENCE_MESSAGE, isDemoAddress, isMailConfigured, sendMessage } from "@/lib/mailer";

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

function check(error: { message: string; code?: string } | null) {
  if (error?.code === "PGRST204")
    throw new UserError(
      `חסרה עמודה במסד הנתונים — יש להריץ את קובץ ה-SQL האחרון מ-supabase/migrations (${error.message})`,
    );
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
    // שדה הנוסח קיים רק בטופס ההגדרות
    ...(fd.has("absence_message") ? { absence_message: text(fd, "absence_message") } : {}),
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

// ---------- קריטריונים (טבלת tasks) ----------

function taskFields(fd: FormData) {
  return {
    title: required(fd, "title", "שם הקריטריון"),
    description: text(fd, "description"),
    due_date: text(fd, "due_date"),
  };
}

export async function createTask(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const classId = required(fd, "class_id", "כיתה");
    const { supabase } = await requireUser();
    const fields = { class_id: classId, ...taskFields(fd) };
    // מיקום: בסוף הרשימה
    const { data: last } = await supabase
      .from("tasks")
      .select("position")
      .eq("class_id", classId)
      .order("position", { ascending: false, nullsFirst: false })
      .limit(1);
    if (last) {
      const max = Math.max(0, ...last.map((r) => (r as { position: number | null }).position ?? 0));
      const { error } = await supabase.from("tasks").insert({ ...fields, position: max + 1 });
      check(error);
    } else {
      // עמודת position עוד לא קיימת (0004 לא הורץ)
      const { error } = await supabase.from("tasks").insert(fields);
      check(error);
    }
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
      .eq("id", required(fd, "id", "קריטריון"));
    check(error);
    refresh(classId);
  });
}

/** הזזת קריטריון למעלה/למטה ברשימה (החלפת מקום עם השכן) */
export async function moveTask(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const classId = required(fd, "class_id", "כיתה");
    const id = required(fd, "id", "קריטריון");
    const dir = text(fd, "dir") === "up" ? -1 : 1;
    const { supabase } = await requireUser();
    const { data, error } = await supabase
      .from("tasks")
      .select("id, position")
      .eq("class_id", classId)
      .order("position", { ascending: true, nullsFirst: false })
      .order("created_at");
    check(error);
    const list = (data ?? []) as { id: string; position: number | null }[];
    const i = list.findIndex((t) => t.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    // מספור מחדש 1..n כדי שהסדר יהיה תמיד רציף
    for (let k = 0; k < list.length; k++) {
      if (list[k].position !== k + 1) {
        const { error: e } = await supabase
          .from("tasks")
          .update({ position: k + 1 })
          .eq("id", list[k].id);
        check(e);
      }
    }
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
      .eq("id", required(fd, "id", "קריטריון"));
    check(error);
    refresh(classId);
  });
  if (res) return res;
  if (fd.get("redirect") === "1") redirect(`/classes/${classId}/tasks`);
  return null;
}

// ---------- סימון קריטריון לסטודנט ----------

const STATUSES: TaskStatus[] = ["not_started", "in_progress", "done"];

export async function setTaskStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const classId = required(fd, "class_id", "כיתה");
    const status = text(fd, "status") as TaskStatus;
    if (!STATUSES.includes(status)) throw new UserError("מצב לא חוקי");
    const { supabase } = await requireUser();
    const { error } = await supabase.from("task_progress").upsert({
      student_id: required(fd, "student_id", "סטודנט"),
      task_id: required(fd, "task_id", "קריטריון"),
      status,
    });
    check(error);
    refresh(classId);
  });
}

/** מסמן קריטריון כ"מלא" לכל הסטודנטים בכיתה */
export async function markTaskDoneForAll(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const classId = required(fd, "class_id", "כיתה");
    const taskId = required(fd, "task_id", "קריטריון");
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

/** שומר נוכחות של סטודנט בשיעור (לא שולח מייל — לזה יש כפתור נפרד) */
export async function setAttendance(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const classId = required(fd, "class_id", "כיתה");
    const status = text(fd, "status") as AttendanceStatus;
    if (!ATTENDANCE.includes(status)) throw new UserError("מצב נוכחות לא חוקי");
    const { supabase } = await requireUser();
    const { error } = await supabase.from("attendance").upsert({
      student_id: required(fd, "student_id", "סטודנט"),
      lesson_id: required(fd, "lesson_id", "שיעור"),
      status,
    });
    check(error);
    refresh(classId);
  });
}

type Supa = Awaited<ReturnType<typeof requireUser>>["supabase"];

/** שולח לסטודנט אחד את הודעת החיסור ומסמן מתי נשלחה */
async function mailOneAbsent(
  supabase: Supa,
  replyTo: string | undefined,
  studentId: string,
  lessonId: string,
  message: string,
) {
  const { data: student } = await supabase.from("students").select("full_name, email").eq("id", studentId).single();
  if (!student?.email) throw new UserError(`ל${student?.full_name ?? "סטודנט"} אין כתובת מייל`);
  if (isDemoAddress(student.email)) throw new UserError("זו כתובת דמו — לא נשלח מייל");
  try {
    await sendMessage({ to: student.email, replyTo, subject: ABSENCE_SUBJECT, text: message });
  } catch (e) {
    throw new UserError(`שליחת המייל נכשלה: ${(e as Error).message}`);
  }
  const { error } = await supabase
    .from("attendance")
    .update({ notified_at: new Date().toISOString() })
    .eq("student_id", studentId)
    .eq("lesson_id", lessonId);
  check(error);
}

async function absenceMessage(supabase: Supa, classId: string) {
  const { data: cls } = await supabase.from("classes").select("*").eq("id", classId).single();
  return ((cls as { absence_message?: string | null } | null)?.absence_message || DEFAULT_ABSENCE_MESSAGE).trim();
}

/** כפתור "שליחת מייל" ליד סטודנט שסומן כחסר */
export async function sendAbsenceMail(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const classId = required(fd, "class_id", "כיתה");
    if (!isMailConfigured()) throw new UserError("שליחת מיילים עוד לא הוגדרה (SMTP_USER ו-SMTP_PASS ב-Vercel)");
    const { supabase, user } = await requireUser();
    const message = await absenceMessage(supabase, classId);
    await mailOneAbsent(
      supabase,
      user.email,
      required(fd, "student_id", "סטודנט"),
      required(fd, "lesson_id", "שיעור"),
      message,
    );
    refresh(classId);
  });
}

/** שליחת מייל לכל מי שסומן "לא הגיע/ה" בשיעור ועוד לא קיבל מייל */
export async function sendAbsenceMailToAll(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const classId = required(fd, "class_id", "כיתה");
    const lessonId = required(fd, "lesson_id", "שיעור");
    if (!isMailConfigured()) throw new UserError("שליחת מיילים עוד לא הוגדרה (SMTP_USER ו-SMTP_PASS ב-Vercel)");
    const { supabase, user } = await requireUser();
    const { data: rows, error } = await supabase
      .from("attendance")
      .select("student_id")
      .eq("lesson_id", lessonId)
      .eq("status", "absent")
      .is("notified_at", null);
    check(error);
    const message = await absenceMessage(supabase, classId);
    const failed: string[] = [];
    for (const r of rows ?? []) {
      try {
        await mailOneAbsent(supabase, user.email, r.student_id, lessonId, message);
      } catch (e) {
        failed.push((e as Error).message);
      }
    }
    refresh(classId);
    if (failed.length) throw new UserError(`חלק מהמיילים לא נשלחו: ${failed.join(" · ")}`);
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

// ---------- שיתוף כיתה ----------

export async function shareClass(_: ActionState, fd: FormData): Promise<ActionState> {
  const classId = required(fd, "class_id", "כיתה");
  return run(async () => {
    const email = required(fd, "email", "מייל של המרצה");
    const { supabase } = await requireUser();
    const { error } = await supabase.rpc("share_class", { p_class: classId, p_email: email });
    if (error?.code === "PGRST202")
      throw new UserError("יש להריץ קודם את הקובץ 0005_class_sharing.sql ב-Supabase");
    if (error?.code === "P0001") throw new UserError(error.message);
    check(error);
    refresh(classId);
  });
}

export async function removeClassMember(_: ActionState, fd: FormData): Promise<ActionState> {
  const classId = required(fd, "class_id", "כיתה");
  const userId = required(fd, "user_id", "מרצה");
  const leaving = fd.get("leave") === "1";
  const res = await run(async () => {
    const { supabase } = await requireUser();
    const { error } = await supabase.from("class_members").delete().eq("class_id", classId).eq("user_id", userId);
    check(error);
    refresh(classId);
  });
  if (res || !leaving) return res;
  revalidatePath("/");
  redirect("/");
}
