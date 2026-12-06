import { Field, inputClass } from "@/components/ui";

export function TaskFields({ t }: { t?: { title: string; due_date: string | null; description: string | null } }) {
  return (
    <>
      <Field label="שם הקריטריון *" className="sm:col-span-3">
        <input name="title" required defaultValue={t?.title} className={inputClass} />
      </Field>
      <Field label="תאריך יעד (רשות)">
        <input name="due_date" type="date" defaultValue={t?.due_date ?? ""} className={inputClass} />
      </Field>
      <Field label="הערה / פירוט (רשות)" className="sm:col-span-4">
        <input name="description" defaultValue={t?.description ?? ""} className={inputClass} />
      </Field>
    </>
  );
}
