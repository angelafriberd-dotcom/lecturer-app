"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function ClassNav({ classId }: { classId: string }) {
  const pathname = usePathname();
  const base = `/classes/${classId}`;
  const tabs = [
    { href: base, label: "דשבורד" },
    { href: `${base}/progress`, label: "סימון התקדמות" },
    { href: `${base}/students`, label: "סטודנטים" },
    { href: `${base}/lessons`, label: "שיעורים ונוכחות" },
    { href: `${base}/tasks`, label: "קריטריונים" },
    { href: `${base}/settings`, label: "הגדרות" },
  ];
  return (
    <nav className="-mb-px flex gap-1 overflow-x-auto border-b border-slate-200">
      {tabs.map((t) => {
        const active = t.href === base ? pathname === base : pathname.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${
              active ? "border-blue-700 text-blue-800" : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
