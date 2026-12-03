import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { withPercents, type ProgressRow } from "@/lib/progress";

/** טוען כיתה של המרצה המחובר (RLS מחזיר רק כיתות שלו; אחרת 404) */
export const getClass = cache(async (classId: string) => {
  const { supabase } = await requireUser();
  const { data } = await supabase
    .from("classes")
    .select("id, name, description, start_date, end_date")
    .eq("id", classId)
    .maybeSingle();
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
  const { data, error } = await supabase
    .from("tasks")
    .select("id, title, description, due_date, weight, lesson_id, lessons(title), task_progress(status)")
    .eq("class_id", classId)
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at");
  if (error) throw error;
  return data.map((t) => ({
    ...t,
    weight: Number(t.weight),
    lesson_title: (t.lessons as unknown as { title: string } | null)?.title ?? null,
    done_count: (t.task_progress as { status: string }[]).filter((p) => p.status === "done").length,
  }));
});
