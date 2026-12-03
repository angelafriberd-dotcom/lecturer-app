const dateFmt = new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "numeric", year: "2-digit" });

export function formatDate(d: string | null | undefined) {
  if (!d) return "—";
  // תאריך מ-Postgres בפורמט YYYY-MM-DD; מוסיפים שעה כדי לא לזוז יום בגלל אזור זמן
  return dateFmt.format(new Date(d + "T12:00:00"));
}

/** התאריך של היום לפי שעון ישראל, בפורמט YYYY-MM-DD */
export function todayIL() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());
}
