"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type AuthState = { error?: string; message?: string } | null;

function creds(fd: FormData) {
  return {
    email: String(fd.get("email") ?? "").trim(),
    password: String(fd.get("password") ?? ""),
  };
}

export async function login(_: AuthState, fd: FormData): Promise<AuthState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(creds(fd));
  if (error) {
    if (error.message.includes("Email not confirmed"))
      return { error: "כתובת המייל עדיין לא אומתה. בדקי את תיבת הדואר." };
    if (error.code === "invalid_credentials")
      return { error: "מייל או סיסמה שגויים. אם עוד לא נרשמת — עברי ללשונית \"הרשמה\"." };
    return { error: `ההתחברות נכשלה: ${error.message}` };
  }
  redirect("/");
}

export async function signup(_: AuthState, fd: FormData): Promise<AuthState> {
  const { email, password } = creds(fd);
  if (password.length < 8) return { error: "הסיסמה צריכה להכיל לפחות 8 תווים" };
  const supabase = await createClient();
  const h = await headers();
  const origin = h.get("origin") ?? `https://${h.get("host")}`;
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${origin}/auth/confirm` },
  });
  if (error) return { error: `ההרשמה נכשלה: ${error.message}` };
  if (data.session) redirect("/"); // אימות מייל כבוי ב-Supabase → מחוברים מיד
  return { message: "נשלח אלייך מייל לאימות. לחצי על הקישור ואז התחברי." };
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
