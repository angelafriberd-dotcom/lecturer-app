import "server-only";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

/** לקוח Supabase לשימוש בקומפוננטות שרת וב-Server Actions. פועל בשם המשתמש המחובר (RLS חל עליו). */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // נקרא מתוך קומפוננטת שרת — אין בעיה, ה-proxy מרענן את הסשן.
        }
      },
    },
  });
}

/** מחזיר את המרצה המחובר, או מפנה לדף ההתחברות. */
export async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  return { supabase, user: data.user };
}
