import { getClass, getClassMembers } from "@/lib/data";
import { deleteClass, removeClassMember, shareClass, updateClass } from "@/app/actions/data";
import { requireUser } from "@/lib/supabase/server";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, Field, inputClass } from "@/components/ui";
import { DEFAULT_ABSENCE_MESSAGE } from "@/lib/mailer";

export const metadata = { title: "הגדרות כיתה" };

export default async function SettingsPage({ params }: PageProps<"/classes/[classId]/settings">) {
  const { classId } = await params;
  const [cls, members, { user }] = await Promise.all([getClass(classId), getClassMembers(classId), requireUser()]);
  const isOwner = cls.owner_id === user.id;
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
      <Card title="שיתוף הכיתה עם מרצות נוספות">
        {members === null ? (
          <p className="text-sm text-slate-600">
            כדי להפעיל שיתוף יש להריץ ב-Supabase את הקובץ <span dir="ltr">0005_class_sharing.sql</span>.
          </p>
        ) : isOwner ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              מרצה משותפת רואה ומעדכנת הכול בכיתה: סטודנטים, נוכחות, קריטריונים וסימונים. רק את יכולה למחוק את הכיתה
              ולנהל את השיתוף. המרצה צריכה להיות רשומה קודם כמשתמשת (Supabase ← Authentication ← Users).
            </p>
            {members.length > 0 && (
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {members.map((m) => (
                  <li key={m.user_id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                    <span dir="ltr">{m.email}</span>
                    <ActionForm action={removeClassMember} confirmMessage={`להפסיק את השיתוף עם ${m.email}?`}>
                      <input type="hidden" name="class_id" value={classId} />
                      <input type="hidden" name="user_id" value={m.user_id} />
                      <SubmitButton variant="danger">הסרה</SubmitButton>
                    </ActionForm>
                  </li>
                ))}
              </ul>
            )}
            <ActionForm action={shareClass} className="flex flex-wrap items-end gap-3">
              <input type="hidden" name="class_id" value={classId} />
              <Field label="מייל של המרצה" className="min-w-64 flex-1">
                <input name="email" type="email" required dir="ltr" className={inputClass} />
              </Field>
              <SubmitButton>שיתוף</SubmitButton>
            </ActionForm>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">הכיתה הזאת שותפה איתך על ידי מרצה אחרת.</p>
            <ActionForm action={removeClassMember} confirmMessage="לצאת מהכיתה? היא תיעלם מהרשימה שלך (הנתונים נשארים).">
              <input type="hidden" name="class_id" value={classId} />
              <input type="hidden" name="user_id" value={user.id} />
              <input type="hidden" name="leave" value="1" />
              <SubmitButton variant="secondary">יציאה מהכיתה</SubmitButton>
            </ActionForm>
          </div>
        )}
      </Card>
      {isOwner && (
        <Card title="מחיקת הכיתה">
          <p className="mb-3 text-sm text-slate-600">
            המחיקה כוללת את כל הסטודנטים, השיעורים, הקריטריונים, הנוכחות ונתוני ההתקדמות של הכיתה, ולא ניתן לבטל אותה.
          </p>
          <ActionForm action={deleteClass} confirmMessage={`למחוק לצמיתות את "${cls.name}" וכל הנתונים שלה?`}>
            <input type="hidden" name="class_id" value={classId} />
            <SubmitButton variant="danger">מחיקת הכיתה</SubmitButton>
          </ActionForm>
        </Card>
      )}
    </div>
  );
}
