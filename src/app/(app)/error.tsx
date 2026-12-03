"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
      <h2 className="mb-2 font-semibold text-red-900">משהו השתבש בטעינת הנתונים</h2>
      <p className="mb-4 text-sm text-red-800">בדקי את החיבור ל-Supabase ושהסכמה הורצה, ונסי שוב.</p>
      <button onClick={reset} className="rounded-lg bg-red-700 px-3 py-2 text-sm text-white">
        ניסיון חוזר
      </button>
    </div>
  );
}
