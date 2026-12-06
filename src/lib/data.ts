import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { withPercents, type ProgressRow } from "@/lib/progress";
import type { AttendanceRecord, AttendanceStatus } from "@/lib/attendance";

/** טוען כיתה של המרצה המחובר (RLS מחזיר רק כיתות שלו; אחרת 404) */
export const getClass = cache(async (classId: string) => {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("classes").select("*").eq("id", classId).maybeSingle();
  if (!data) notFound();
  return data;
});

export const getStudentProgress = cache(async (classId: string) => {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("student_progress")
    .select("*")
    .eq("class_id", classId)
    .order("full_name");
  if (error) throw error;
  return (data as ProgressRow[]).map(withPercents);
});

export const getLessons = cache(async (classId: string) => {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("lessons")
    .select("id, title, description, lesson_date")
    .eq("class_id", classId)
    .order("lesson_date", { ascending: true, nullsFirst: false })
    .order("created_at");
  if (error) throw error;
  return data;
});

export const getTasks = cache(async (classId: string) => {
  const { supabase } = await requireUser();
  const cols = "id, title, description, due_date, weight, lesson_id, lessons(title), task_progress(status)";
  // סדר הקריטריונים לפי position (0004_criteria.sql); אם העמודה עוד לא קיימת — לפי תאריך
  let res: { data: unknown; error: { code?: string; message: string } | null } = await supabase
    .from("tasks")
    .select(`${cols}, position`)
    .eq("class_id", classId)
    .order("position", { ascending: true, nullsFirst: false })
    .order("created_at");
  if (res.error?.code === "42703") {
    res = await supabase
      .from("tasks")
      .select(cols)
      .eq("class_id", classId)
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at");
  }
  if (res.error) throw res.error;
  return (res.data as unknown as Record<string, unknown>[]).map((t) => {
    const progress = t.task_progress as { status: string }[];
    return {
      id: t.id as string,
      title: t.title as string,
      description: t.description as string | null,
      due_date: t.due_date as string | null,
      lesson_id: t.lesson_id as string | null,
      position: (t.position as number | null | undefined) ?? null,
      weight: Number(t.weight),
      lesson_title: (t.lessons as { title: string } | null)?.title ?? null,
      done_count: progress.filter((p) => p.status === "done").length,
      partial_count: progress.filter((p) => p.status === "in_progress").length,
    };
  });
});

/** כל סימוני הנוכחות בכיתה. אם טבלת הנוכחות עוד לא נוצרה (0002 לא הורץ) — מחזיר null */
export const getAttendance = cache(async (classId: string) => {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("attendance")
    .select("student_id, lesson_id, status, notified_at, lessons!inner(class_id)")
    .eq("lessons.class_id", classId);
  if (error) {
    if (error.code === "PGRST205" || error.code === "42P01") return null;
    throw error;
  }
  return data.map(({ student_id, lesson_id, status, notified_at }) => ({
    student_id,
    lesson_id,
    status: status as AttendanceStatus,
    notified_at: notified_at as string | null,
  })) satisfies AttendanceRecord[];
});

/** מרצות משותפות לכיתה. null = טבלת השיתוף עוד לא קיימת (לא הורץ 0005) */
export const getClassMembers = cache(async (classId: string) => {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("class_members")
    .select("user_id, email, added_at")
    .eq("class_id", classId)
    .order("added_at");
  if (error) {
    if (error.code === "PGRST205" || error.code === "42P01") return null;
    throw error;
  }
  return data;
});
