import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

/** לקוח Supabase לשימוש בקומפוננטות שרת וב-Server Actions. פועל בשם המשתמש המחובר (RLS חל עליו). */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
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
