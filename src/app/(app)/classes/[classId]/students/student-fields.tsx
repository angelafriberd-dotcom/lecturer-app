import { Field, inputClass } from "@/components/ui";

export function StudentFields({
  s,
}: {
  s?: { full_name: string; email: string | null; phone: string | null; notes: string | null };
}) {
  return (
    <>
      <Field label="שם מלא *">
        <input name="full_name" required defaultValue={s?.full_name} className={inputClass} />
      </Field>
      <Field label="אימייל">
        <input name="email" type="email" dir="ltr" defaultValue={s?.email ?? ""} className={inputClass} />
      </Field>
      <Field label="טלפון">
        <input name="phone" type="tel" dir="ltr" defaultValue={s?.phone ?? ""} className={inputClass} />
      </Field>
      <Field label="הערות">
        <input name="notes" defaultValue={s?.notes ?? ""} className={inputClass} />
      </Field>
    </>
  );
}
