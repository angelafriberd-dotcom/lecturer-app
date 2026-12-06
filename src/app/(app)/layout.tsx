import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { logout } from "@/app/login/actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();
  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/" className="font-semibold text-slate-900">
            מעקב התקדמות כיתתי
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <Link href="/account" className="rounded-lg px-2 py-1 text-slate-600 hover:bg-slate-100" title="החשבון שלי">
              <span className="hidden sm:inline" dir="ltr">
                {user.email}
              </span>
              <span className="sm:hidden">החשבון שלי</span>
            </Link>
            <form action={logout}>
              <button className="rounded-lg px-2 py-1 text-slate-700 hover:bg-slate-100">יציאה</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
    </>
  );
}
