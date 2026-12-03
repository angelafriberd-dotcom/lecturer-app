import { Field, inputClass } from "@/components/ui";

export function TaskFields({
  t,
  lessons,
}: {
  t?: { title: string; due_date: string | null; weight: number; lesson_id: string | null; description: string | null };
  lessons: { id: string; title: string }[];
}) {
  return (
    <>
      <Field label="כותרת *" className="sm:col-span-2">
        <input name="title" required defaultValue={t?.title} className={inputClass} />
      </Field>
      <Field label="מועד הגשה">
        <input name="due_date" type="date" defaultValue={t?.due_date ?? ""} className={inputClass} />
      </Field>
      <Field label="משקל">
        <input name="weight" type="number" min="0.1" step="0.1" defaultValue={t?.weight ?? 1} className={inputClass} />
      </Field>
      <Field label="שיעור" className="sm:col-span-2">
        <select name="lesson_id" defaultValue={t?.lesson_id ?? ""} className={inputClass}>
          <option value="">ללא שיוך</option>
          {lessons.map((l) => (
            <option key={l.id} value={l.id}>
              {l.title}
            </option>
          ))}
        </select>
      </Field>
      <Field label="תיאור" className="sm:col-span-5">
        <input name="description" defaultValue={t?.description ?? ""} className={inputClass} />
      </Field>
    </>
  );
}
