import { createClient } from "@/lib/supabase/server";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/env";
import { isMailConfigured } from "@/lib/mailer";

export const dynamic = "force-dynamic";
export const metadata = { title: "בדיקת מערכת" };

type Check = { label: string; ok: boolean; detail: string };

// דף אבחון: מראה לאיזה פרויקט Supabase האפליקציה מחוברת ומה עובד.
// לא מציג סודות — רק את הכתובת הציבורית ותחילת המפתח הציבורי.
async function runChecks(): Promise<Check[]> {
  const checks: Check[] = [];
  checks.push({
    label: "כתובת Supabase מוגדרת",
    ok: !!SUPABASE_URL,
    detail: SUPABASE_URL || "חסר המשתנה NEXT_PUBLIC_SUPABASE_URL ב-Vercel",
  });
  checks.push({
    label: "מפתח ציבורי מוגדר",
    ok: !!SUPABASE_KEY,
    detail: SUPABASE_KEY
      ? `מתחיל ב-${SUPABASE_KEY.slice(0, 15)}…`
      : "חסר NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (או ANON_KEY) ב-Vercel",
  });
  // רק שמות של משתנים — לא ערכים — כדי לזהות טעויות כתיב (רווח, אותיות קטנות וכו')
  const smtpLike = Object.keys(process.env).filter((k) => /smtp|mail/i.test(k));
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  checks.push({
    label: "שליחת מיילים מוגדרת",
    ok: isMailConfigured(),
    detail: isMailConfigured()
      ? `נשלח מ-${user} · סיסמה באורך ${pass!.length} תווים${pass!.length !== 16 ? " (סיסמת אפליקציה של Gmail היא 16 תווים, בלי רווחים)" : ""}`
      : `SMTP_USER: ${user ? "קיים" : "חסר"} · SMTP_PASS: ${pass ? "קיים" : "חסר"} · משתנים דומים שנמצאו: ${
          smtpLike.length ? smtpLike.map((k) => `"${k}"`).join(", ") : "אין"
        }`,
  });
  checks.push({
    label: "גרסת האתר",
    ok: true,
    detail: `${process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "מקומי"} · ${process.env.VERCEL_ENV ?? ""}`,
  });
  if (!SUPABASE_URL || !SUPABASE_KEY) return checks;

  try {
    const supabase = await createClient();
    const { error } = await supabase.from("classes").select("id").limit(1);
    checks.push({
      label: "טבלאות מסד הנתונים קיימות (קוד ה-SQL הורץ)",
      ok: !error,
      detail: error ? `${error.code ?? ""} ${error.message}` : "תקין",
    });

    const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } });
    const settings = res.ok ? await res.json() : null;
    checks.push({
      label: "שירות ההתחברות זמין",
      ok: res.ok,
      detail: res.ok ? "תקין" : `HTTP ${res.status}`,
    });
    if (settings) {
      checks.push({
        label: "אימות מייל כבוי (Confirm email)",
        ok: settings.mailer_autoconfirm === true,
        detail: settings.mailer_autoconfirm ? "כבוי — הרשמה מחברת מיד" : "פעיל — ההרשמה דורשת לחיצה על קישור במייל",
      });
      checks.push({
        label: "הרשמה עם מייל מאופשרת",
        ok: settings.external?.email === true && settings.disable_signup !== true,
        detail: settings.disable_signup ? "ההרשמה חסומה בהגדרות" : "תקין",
      });
    }

    const { data } = await supabase.auth.getUser();
    checks.push({
      label: "מחוברת כרגע",
      ok: !!data.user,
      detail: data.user ? `${data.user.email}` : "לא מחוברת",
    });

    // אותן שאילתות שהדפים באפליקציה מריצים
    const queries: [string, PromiseLike<{ error: { code?: string; message: string } | null }>][] = [
      ["טבלת כיתות + ספירת סטודנטים", supabase.from("classes").select("id, name, students(count)").limit(1)],
      ["טבלת סטודנטים", supabase.from("students").select("id, full_name, email, phone, notes").limit(1)],
      ["טבלת שיעורים", supabase.from("lessons").select("id, title, description, lesson_date").limit(1)],
      [
        "טבלת קריטריונים",
        supabase
          .from("tasks")
          .select("id, title, description, due_date, weight, lesson_id, lessons(title), task_progress(status)")
          .limit(1),
      ],
      ["טבלת סימוני קריטריונים", supabase.from("task_progress").select("task_id, status").limit(1)],
      ["תצוגת התקדמות (student_progress)", supabase.from("student_progress").select("*").limit(1)],
      ["טבלת נוכחות (0002_attendance.sql)", supabase.from("attendance").select("status, notified_at").limit(1)],
      ["נוסח מייל חיסור (0003_absence_message.sql)", supabase.from("classes").select("absence_message").limit(1)],
      ["סדר קריטריונים וחלקי (0004_criteria.sql)", supabase.from("tasks").select("position").limit(1)],
      ["חישוב חלקי (0004_criteria.sql)", supabase.from("student_progress").select("partial_tasks").limit(1)],
      ["שיתוף כיתות (0005_class_sharing.sql)", supabase.from("class_members").select("user_id, email").limit(1)],
    ];
    for (const [label, q] of queries) {
      const { error } = await q;
      checks.push({
        label,
        ok: !error,
        detail: error ? `${error.code ?? ""} ${error.message}` : "תקין",
      });
    }
  } catch (e) {
    checks.push({ label: "חיבור ל-Supabase", ok: false, detail: String(e) });
  }
  return checks;
}

export default async function StatusPage() {
  const checks = await runChecks();
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 p-4">
      <h1 className="mb-4 text-xl font-semibold">בדיקת מערכת</h1>
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
        {checks.map((c) => (
          <li key={c.label} className="flex items-start gap-3 p-3">
            <span aria-hidden className={c.ok ? "text-green-700" : "text-red-700"}>
              {c.ok ? "✓" : "✗"}
            </span>
            <div>
              <div className="text-sm font-medium">{c.label}</div>
              <div className="text-xs break-all text-slate-600" dir="auto">
                {c.detail}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
