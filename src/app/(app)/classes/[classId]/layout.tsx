import Link from "next/link";
import { getClass } from "@/lib/data";
import { formatDate } from "@/lib/format";
import { ClassNav } from "./class-nav";

export default async function ClassLayout({ children, params }: LayoutProps<"/classes/[classId]">) {
  const { classId } = await params;
  const cls = await getClass(classId);
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link href="/" className="text-sm text-slate-600 hover:text-slate-900">
          → כל הכיתות
        </Link>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-2xl font-semibold">{cls.name}</h1>
          <div className="flex flex-wrap items-center gap-3">
            {(cls.start_date || cls.end_date) && (
              <span className="text-sm text-slate-600 tabular-nums">
                {formatDate(cls.start_date)} – {formatDate(cls.end_date)}
              </span>
            )}
            {/* קישור רגיל (לא Link) כדי שהדפדפן יוריד את הקובץ */}
            <a
              href={`/classes/${classId}/export`}
              download
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              ⬇ הורדה ל-Excel
            </a>
          </div>
        </div>
        <ClassNav classId={classId} />
      </div>
      {children}
    </div>
  );
}
