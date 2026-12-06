import { requireUser } from "@/lib/supabase/server";
import { changePassword } from "@/app/actions/account";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, Field, inputClass } from "@/components/ui";

export const metadata = { title: "החשבון שלי" };

export default async function AccountPage() {
  const { user } = await requireUser();
  return (
    <div className="mx-auto max-w-lg space-y-6">
      <h1 className="text-2xl font-semibold">החשבון שלי</h1>
      <Card title="שינוי סיסמה">
        <p className="mb-4 text-sm text-slate-600">
          מחוברת בתור <span dir="ltr">{user.email}</span>
        </p>
        <ActionForm action={changePassword} successMessage="הסיסמה עודכנה ✓" className="space-y-3">
          <Field label="סיסמה חדשה (לפחות 8 תווים)">
            <input name="password" type="password" required minLength={8} autoComplete="new-password" className={inputClass} />
          </Field>
          <Field label="אימות הסיסמה החדשה">
            <input name="confirm" type="password" required minLength={8} autoComplete="new-password" className={inputClass} />
          </Field>
          <SubmitButton>שמירת הסיסמה</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
