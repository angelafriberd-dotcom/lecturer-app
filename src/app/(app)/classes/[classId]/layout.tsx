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
          {(cls.start_date || cls.end_date) && (
            <span className="text-sm text-slate-600 tabular-nums">
              {formatDate(cls.start_date)} – {formatDate(cls.end_date)}
            </span>
          )}
        </div>
        <ClassNav classId={classId} />
      </div>
      {children}
    </div>
  );
}
