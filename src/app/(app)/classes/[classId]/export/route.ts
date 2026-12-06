import ExcelJS from "exceljs";
import { requireUser } from "@/lib/supabase/server";
import { getAttendance, getClass, getLessons, getStudentProgress, getTasks } from "@/lib/data";
import { ATTENDANCE_LABELS, summarize } from "@/lib/attendance";
import { formatDate, todayIL } from "@/lib/format";

export const dynamic = "force-dynamic";

const TASK_MARK: Record<string, string> = { done: "מלא", in_progress: "חלקי" };
const HEADER_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };

function sheet(wb: ExcelJS.Workbook, name: string, header: string[], rows: (string | number | null)[][]) {
  const ws = wb.addWorksheet(name, { views: [{ rightToLeft: true, state: "frozen", ySplit: 1, xSplit: 1 }] });
  ws.addRow(header);
  rows.forEach((r) => ws.addRow(r));
  const head = ws.getRow(1);
  head.font = { bold: true };
  head.fill = HEADER_FILL;
  head.alignment = { wrapText: true, vertical: "middle" };
  ws.columns.forEach((col, i) => {
    const widest = Math.max(...[header[i], ...rows.map((r) => r[i])].map((v) => String(v ?? "").length));
    col.width = Math.min(Math.max(widest + 2, 8), i === 0 ? 30 : 22);
  });
  return ws;
}

export async function GET(_req: Request, { params }: RouteContext<"/classes/[classId]/export">) {
  const { classId } = await params;
  const { supabase } = await requireUser();
  const cls = await getClass(classId);
  const [progress, tasks, lessons, attendance, studentsRes, marksRes] = await Promise.all([
    getStudentProgress(classId),
    getTasks(classId),
    getLessons(classId),
    getAttendance(classId),
    supabase.from("students").select("id, full_name, email, phone, notes").eq("class_id", classId).order("full_name"),
    supabase
      .from("task_progress")
      .select("student_id, task_id, status, tasks!inner(class_id)")
      .eq("tasks.class_id", classId),
  ]);
  if (studentsRes.error) throw studentsRes.error;
  if (marksRes.error) throw marksRes.error;

  const students = studentsRes.data;
  const progressOf = new Map(progress.map((p) => [p.student_id, p]));
  const markOf = new Map(marksRes.data.map((m) => [`${m.student_id}:${m.task_id}`, m.status]));
  const att = attendance ?? [];
  const attOf = new Map(att.map((a) => [`${a.student_id}:${a.lesson_id}`, a.status]));

  const wb = new ExcelJS.Workbook();
  wb.created = new Date();

  // 1. סיכום לכל סטודנט
  sheet(
    wb,
    "סיכום",
    ["שם", "מייל", "טלפון", "התקדמות %", "קריטריונים מלאים", "חלקיים", "מאושר להגשה", "נוכחות %", "נוכח/ת", "איחור", "לא הגיע/ה", "הערות"],
    students.map((s) => {
      const p = progressOf.get(s.id);
      const a = summarize(att.filter((r) => r.student_id === s.id));
      return [
        s.full_name,
        s.email,
        s.phone,
        p ? Math.round(p.actual) : null,
        p?.done_tasks ?? 0,
        p?.partial_tasks ?? 0,
        p?.approved ? "כן" : "לא",
        a.rate,
        a.present,
        a.late,
        a.absent,
        s.notes,
      ];
    }),
  );

  // 2. קריטריונים: סטודנט × קריטריון
  sheet(
    wb,
    "קריטריונים",
    ["שם", ...tasks.map((t, i) => `${i + 1}. ${t.title}`)],
    students.map((s) => [s.full_name, ...tasks.map((t) => TASK_MARK[markOf.get(`${s.id}:${t.id}`) ?? ""] ?? "")]),
  ).getRow(1).height = 45;

  // 3. נוכחות: סטודנט × שיעור
  sheet(
    wb,
    "נוכחות",
    ["שם", ...lessons.map((l) => (l.lesson_date ? formatDate(l.lesson_date) : l.title))],
    students.map((s) => [
      s.full_name,
      ...lessons.map((l) => {
        const st = attOf.get(`${s.id}:${l.id}`);
        return st ? ATTENDANCE_LABELS[st] : "";
      }),
    ]),
  );

  // 4. רשימות
  sheet(
    wb,
    "שיעורים",
    ["תאריך", "כותרת", "תיאור"],
    lessons.map((l) => [l.lesson_date ? formatDate(l.lesson_date) : "", l.title, l.description]),
  );
  sheet(
    wb,
    "רשימת קריטריונים",
    ["#", "קריטריון", "תיאור", "מלא", "חלקי"],
    tasks.map((t, i) => [i + 1, t.title, t.description, t.done_count, t.partial_count]),
  );

  const buf = await wb.xlsx.writeBuffer();
  const safeName = cls.name.replace(/[\\/:*?"<>|]/g, "").trim() || "class";
  const filename = `${safeName} ${todayIL()}.xlsx`;
  return new Response(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="class.xlsx"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "no-store",
    },
  });
}
