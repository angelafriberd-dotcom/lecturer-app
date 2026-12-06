import { getClass } from "@/lib/data";
import { deleteClass, updateClass } from "@/app/actions/data";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, Field, inputClass } from "@/components/ui";
import { DEFAULT_ABSENCE_MESSAGE } from "@/lib/mailer";

export const metadata = { title: "הגדרות כיתה" };

export default async function SettingsPage({ params }: PageProps<"/classes/[classId]/settings">) {
  const { classId } = await params;
  const cls = await getClass(classId);
  return (
    <div className="space-y-6">
      <Card title="פרטי הכיתה">
        <ActionForm action={updateClass} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input type="hidden" name="class_id" value={classId} />
          <Field label="שם הכיתה *" className="sm:col-span-2">
            <input name="name" required defaultValue={cls.name} className={inputClass} />
          </Field>
          <Field label="תאריך התחלה">
            <input name="start_date" type="date" defaultValue={cls.start_date ?? ""} className={inputClass} />
          </Field>
          <Field label="תאריך סיום">
            <input name="end_date" type="date" defaultValue={cls.end_date ?? ""} className={inputClass} />
          </Field>
          <Field label="תיאור" className="sm:col-span-2 lg:col-span-3">
            <input name="description" defaultValue={cls.description ?? ""} className={inputClass} />
          </Field>
          <Field
            label="נוסח מייל החיסור (נשלח בלחיצה על ✉ ליד סטודנט שלא הגיע)"
            className="sm:col-span-2 lg:col-span-3"
          >
            <textarea
              name="absence_message"
              rows={3}
              defaultValue={cls.absence_message ?? DEFAULT_ABSENCE_MESSAGE}
              className={inputClass}
            />
          </Field>
          <SubmitButton>שמירה</SubmitButton>
        </ActionForm>
      </Card>
      <Card title="מחיקת הכיתה">
        <p className="mb-3 text-sm text-slate-600">
          המחיקה כוללת את כל הסטודנטים, השיעורים, הקריטריונים, הנוכחות ונתוני ההתקדמות של הכיתה, ולא ניתן לבטל אותה.
        </p>
        <ActionForm action={deleteClass} confirmMessage={`למחוק לצמיתות את "${cls.name}" וכל הנתונים שלה?`}>
          <input type="hidden" name="class_id" value={classId} />
          <SubmitButton variant="danger">מחיקת הכיתה</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
