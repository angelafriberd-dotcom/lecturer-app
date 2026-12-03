import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <h1 className="text-xl font-semibold">הדף לא נמצא</h1>
      <Link href="/" className="text-blue-700 underline">
        חזרה לכיתות שלי
      </Link>
    </main>
  );
}
