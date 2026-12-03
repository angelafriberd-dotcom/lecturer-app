import { LoginForm } from "./login-form";

export const metadata = { title: "התחברות" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="mb-1 text-xl font-semibold text-slate-900">מעקב התקדמות כיתתי</h1>
        <p className="mb-6 text-sm text-slate-600">כניסה למרצים</p>
        <LoginForm confirmError={error === "confirm"} />
      </div>
    </main>
  );
}
