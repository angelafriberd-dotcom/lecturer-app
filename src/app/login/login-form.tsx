"use client";

import { useActionState, useState } from "react";
import { login, signup, type AuthState } from "./actions";
import { SubmitButton } from "@/components/forms";
import { Field, inputClass } from "@/components/ui";

export function LoginForm({ confirmError }: { confirmError: boolean }) {
  const [mode, setMode] = useState<"login" | "signup">("login");

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1 text-sm" role="tablist">
        {(["login", "signup"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`rounded-md py-2 font-medium ${mode === m ? "bg-white shadow-sm text-slate-900" : "text-slate-600"}`}
          >
            {m === "login" ? "התחברות" : "הרשמה"}
          </button>
        ))}
      </div>

      <AuthForm key={mode} mode={mode} confirmError={confirmError} />
    </div>
  );
}

function AuthForm({ mode, confirmError }: { mode: "login" | "signup"; confirmError: boolean }) {
  const [state, action] = useActionState<AuthState, FormData>(mode === "login" ? login : signup, null);
  return (
    <form action={action} className="space-y-4">
      <Field label="אימייל">
        <input name="email" type="email" required autoComplete="email" dir="ltr" className={inputClass} />
      </Field>
      <Field label="סיסמה">
        <input
          name="password"
          type="password"
          required
          minLength={mode === "signup" ? 8 : undefined}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          dir="ltr"
          className={inputClass}
        />
      </Field>
      {confirmError && !state && <p className="text-sm text-red-700">קישור האימות לא תקין או שפג תוקפו. נסי שוב.</p>}
      {state?.error && (
        <p role="alert" className="text-sm text-red-700">
          {state.error}
        </p>
      )}
      {state?.message && <p className="text-sm text-green-800">{state.message}</p>}
      <SubmitButton className="w-full">{mode === "login" ? "כניסה" : "יצירת חשבון"}</SubmitButton>
    </form>
  );
}
