"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import type { ActionState } from "@/components/forms";
import type { TaskStatus } from "@/lib/progress";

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
