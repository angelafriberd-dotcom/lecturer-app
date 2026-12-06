import { getClass } from "@/lib/data";
import { deleteClass, updateClass } from "@/app/actions/data";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, Field, inputClass } from "@/components/ui";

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
          <label className="flex items-center gap-2 text-sm sm:col-span-2 lg:col-span-3">
            <input type="hidden" name="notify_absence_field" value="1" />
            <input
              type="checkbox"
              name="notify_absence"
              defaultChecked={cls.notify_absence !== false}
              className="h-4 w-4 accent-blue-700"
            />
            שליחת מייל אוטומטית לסטודנט שסומן &quot;לא הגיע/ה&quot; לשיעור
          </label>
          <SubmitButton>שמירה</SubmitButton>
        </ActionForm>
      </Card>
      <Card title="מחיקת הכיתה">
        <p className="mb-3 text-sm text-slate-600">
          המחיקה כוללת את כל הסטודנטים, השיעורים, המשימות ונתוני ההתקדמות של הכיתה, ולא ניתן לבטל אותה.
        </p>
        <ActionForm action={deleteClass} confirmMessage={`למחוק לצמיתות את "${cls.name}" וכל הנתונים שלה?`}>
          <input type="hidden" name="class_id" value={classId} />
          <SubmitButton variant="danger">מחיקת הכיתה</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
