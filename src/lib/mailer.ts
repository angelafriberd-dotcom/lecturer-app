import "server-only";
import nodemailer from "nodemailer";
import { formatDate } from "@/lib/format";

// שליחת מיילים דרך SMTP. ברירת המחדל: Gmail עם "סיסמת אפליקציה" (חינם, עד ~500 מיילים ביום).
// משתני סביבה (ב-Vercel → Settings → Environment Variables):
//   SMTP_USER  — כתובת ה-Gmail ששולחת (למשל my.name@gmail.com)
//   SMTP_PASS  — סיסמת האפליקציה של Gmail (16 אותיות)
//   SMTP_HOST / SMTP_PORT — רשות, לספק אחר (ברירת מחדל smtp.gmail.com / 465)
//   MAIL_FROM_NAME — רשות, שם השולח שיוצג (ברירת מחדל: "המרצה")

export function isMailConfigured() {
  return !!(process.env.SMTP_USER && process.env.SMTP_PASS);
}

function transport() {
  const port = Number(process.env.SMTP_PORT ?? 465);
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST ?? "smtp.gmail.com",
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

/** כתובות דמו (example.com) לא מקבלות מייל אמיתי */
export function isDemoAddress(email: string) {
  return /@example\.(com|org|net)$/i.test(email.trim());
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function absenceEmail(p: {
  studentName: string;
  className: string;
  lessonTitle: string;
  lessonDate: string | null;
}) {
  const firstName = p.studentName.trim().split(/\s+/)[0];
  const when = p.lessonDate ? ` (${formatDate(p.lessonDate)})` : "";
  const subject = `לא ראינו אותך בשיעור: ${p.lessonTitle}`;
  const text =
    `היי ${firstName},\n\n` +
    `שמנו לב שלא הגעת היום לשיעור "${p.lessonTitle}"${when} בקורס "${p.className}".\n` +
    `חשוב לנו שלא תפספס/י — אם צריך עזרה בהשלמת החומר, אפשר פשוט להשיב למייל הזה.\n\n` +
    `להתראות בשיעור הבא!`;
  const html = `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#0f172a">
<p>היי ${esc(firstName)},</p>
<p>שמנו לב שלא הגעת היום לשיעור <strong>${esc(p.lessonTitle)}</strong>${esc(when)} בקורס <strong>${esc(p.className)}</strong>.</p>
<p>חשוב לנו שלא תפספס/י — אם צריך עזרה בהשלמת החומר, אפשר פשוט להשיב למייל הזה.</p>
<p>להתראות בשיעור הבא!</p>
</div>`;
  return { subject, text, html };
}

export async function sendAbsenceEmail(p: {
  to: string;
  replyTo?: string | null;
  studentName: string;
  className: string;
  lessonTitle: string;
  lessonDate: string | null;
}) {
  const { subject, text, html } = absenceEmail(p);
  const fromName = process.env.MAIL_FROM_NAME ?? "המרצה";
  await transport().sendMail({
    from: { name: fromName, address: process.env.SMTP_USER! },
    to: p.to,
    replyTo: p.replyTo ?? undefined,
    subject,
    text,
    html,
  });
}
