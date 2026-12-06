-- נוסח הודעת החיסור לכל כיתה (ניתן לעריכה בלשונית "הגדרות" של הכיתה).
-- אם ריק — משתמשים בנוסח ברירת המחדל שבקוד.
alter table public.classes add column if not exists absence_message text;
