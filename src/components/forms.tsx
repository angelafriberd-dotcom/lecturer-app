"use client";

import { useActionState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

export type ActionState = { error?: string } | null;
export type FormAction = (state: ActionState, formData: FormData) => Promise<ActionState>;

/** טופס שמריץ Server Action ומציג הודעת שגיאה אם חזרה כזו. */
export function ActionForm({
  action,
  children,
  className,
  confirmMessage,
}: {
  action: FormAction;
  children: ReactNode;
  className?: string;
  confirmMessage?: string;
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form
      action={formAction}
      className={className}
      onSubmit={(e) => {
        if (confirmMessage && !window.confirm(confirmMessage)) e.preventDefault();
      }}
    >
      {children}
      {state?.error && (
        <p role="alert" className="basis-full text-sm text-red-700">
          {state.error}
        </p>
      )}
    </form>
  );
}

const variants = {
  primary: "bg-blue-700 text-white hover:bg-blue-800",
  secondary: "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50",
  danger: "border border-red-200 bg-white text-red-700 hover:bg-red-50",
};

export function SubmitButton({
  children,
  variant = "primary",
  className = "",
  name,
  value,
}: {
  children: ReactNode;
  variant?: keyof typeof variants;
  className?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      className={`rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-60 ${variants[variant]} ${className}`}
    >
      {pending ? "רגע…" : children}
    </button>
  );
}
