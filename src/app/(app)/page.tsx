import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { createClass, seedDemoClass } from "@/app/actions/data";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, EmptyState, Field, inputClass } from "@/components/ui";
import { formatDate } from "@/lib/format";

export const metadata = { title: "הכיתות שלי" };

export default async function HomePage() {
  const { supabase, user } = await requireUser();
  const { data: classes, error } = await supabase
    .from("classes")
    .select("id, owner_id, name, description, start_date, end_date, students(count)")
    .order("created_at", { ascending: false });
  if (error) throw error;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">הכיתות שלי</h1>
        <ActionForm action={seedDemoClass}>
          <SubmitButton variant="secondary">יצירת כיתת דמו (20 סטודנטים)</SubmitButton>
        </ActionForm>
      </div>

      {classes.length === 0 ? (
        <EmptyState>
          עדיין אין כיתות. צרי כיתה חדשה למטה, או לחצי על &quot;יצירת כיתת דמו&quot; כדי לראות איך זה נראה.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {classes.map((c) => (
            <li key={c.id}>
              <Link
                href={`/classes/${c.id}`}
                className="block h-full rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-300 hover:shadow"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-slate-900">{c.name}</span>
                  {c.owner_id !== user.id && (
                    <span className="shrink-0 rounded-full bg-violet-50 px-2 py-0.5 text-xs text-violet-700">משותפת איתך</span>
                  )}
                </div>
                {c.description && <p className="mt-1 line-clamp-2 text-sm text-slate-600">{c.description}</p>}
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span>{(c.students as unknown as { count: number }[])[0]?.count ?? 0} סטודנטים</span>
                  {(c.start_date || c.end_date) && (
                    <span className="tabular-nums">
                      {formatDate(c.start_date)} – {formatDate(c.end_date)}
                    </span>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Card title="כיתה חדשה">
        <ActionForm action={createClass} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="שם הכיתה *" className="sm:col-span-2">
            <input name="name" required className={inputClass} placeholder="לדוגמה: מבוא לתכנות — קבוצה א׳" />
          </Field>
          <Field label="תאריך התחלה">
            <input name="start_date" type="date" className={inputClass} />
          </Field>
          <Field label="תאריך סיום">
            <input name="end_date" type="date" className={inputClass} />
          </Field>
          <Field label="תיאור" className="sm:col-span-2 lg:col-span-3">
            <input name="description" className={inputClass} />
          </Field>
          <div className="flex items-end">
            <SubmitButton className="w-full">יצירת כיתה</SubmitButton>
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}
