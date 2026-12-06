import "server-only";
import nodemailer from "nodemailer";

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

/** נוסח ברירת המחדל להודעת חיסור (אם לא נקבע נוסח אחר בהגדרות הכיתה) */
export const DEFAULT_ABSENCE_MESSAGE =
  "צהריים טובים, השיעור תכנון נוף התחיל. במידה והינך לא מגיע/ה לשיעור יש לציין את סיבת החיסור: מחלה/מילואים/אחר.";

export const ABSENCE_SUBJECT = "השיעור התחיל — נא לעדכן סיבת חיסור";

export function messageHtml(text: string) {
  const body = esc(text)
    .split(/\n{2,}/)
    .map((para) => `<p>${para.replace(/\n/g, "<br>")}</p>`)
    .join("");
  return `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#0f172a">${body}</div>`;
}

export async function sendMessage(p: { to: string; replyTo?: string | null; subject: string; text: string }) {
  const fromName = process.env.MAIL_FROM_NAME ?? "המרצה";
  await transport().sendMail({
    from: { name: fromName, address: process.env.SMTP_USER! },
    to: p.to,
    replyTo: p.replyTo ?? undefined,
    subject: p.subject,
    text: p.text,
    html: messageHtml(p.text),
  });
}
