"use client";

import { createContext, startTransition, useActionState, useContext, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

export type ActionState = { error?: string } | null;
export type FormAction = (state: ActionState, formData: FormData) => Promise<ActionState>;

const PendingContext = createContext(false);

/** האם הטופס שעוטף את הרכיב נמצא כרגע בשליחה */
export function useFormPending() {
  const { pending } = useFormStatus();
  return useContext(PendingContext) || pending;
}

/**
 * טופס שמריץ Server Action ומציג הודעת שגיאה אם חזרה כזו.
 * בשגיאה הטופס שומר את מה שהוקלד; בהצלחה הוא מתאפס.
 */
export function ActionForm({
  action,
  children,
  className,
  confirmMessage,
  successMessage,
}: {
  action: FormAction;
  children: ReactNode;
  className?: string;
  confirmMessage?: string;
  /** הודעה שמוצגת אחרי שמירה מוצלחת (רשות) */
  successMessage?: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, dispatch, pending] = useActionState<(ActionState & { ok?: boolean }) | null, FormData>(
    async (_prev, fd) => {
      const result = await action(null, fd);
      if (result?.error) return result;
      formRef.current?.reset();
      return { ok: true };
    },
    null,
  );

  return (
    <form
      ref={formRef}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (confirmMessage && !window.confirm(confirmMessage)) return;
        const submitter = (e.nativeEvent as SubmitEvent).submitter;
        const fd = new FormData(e.currentTarget, submitter);
        startTransition(() => dispatch(fd));
      }}
    >
      <PendingContext value={pending}>{children}</PendingContext>
      {state?.error && (
        <p role="alert" className="basis-full text-sm text-red-700">
          {state.error}
        </p>
      )}
      {state?.ok && successMessage && !pending && (
        <p role="status" className="basis-full text-sm text-green-700">
          {successMessage}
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
  const { pending: nativePending } = useFormStatus();
  const pending = useContext(PendingContext) || nativePending;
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
