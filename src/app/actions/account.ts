"use server";

import { requireUser } from "@/lib/supabase/server";
import type { ActionState } from "@/components/forms";

export async function changePassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const password = String(fd.get("password") ?? "");
  const confirm = String(fd.get("confirm") ?? "");
  if (password.length < 8) return { error: "הסיסמה צריכה להכיל לפחות 8 תווים" };
  if (password !== confirm) return { error: "שתי הסיסמאות אינן זהות" };
  const { supabase } = await requireUser();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { error: "זו הסיסמה הנוכחית — בחרי סיסמה אחרת" };
    if (error.code === "weak_password") return { error: "הסיסמה חלשה מדי — נסי סיסמה ארוכה יותר" };
    return { error: `העדכון נכשל: ${error.message}` };
  }
  return null;
}
