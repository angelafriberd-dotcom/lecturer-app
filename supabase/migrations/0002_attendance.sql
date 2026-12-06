-- =====================================================================
-- נוכחות בשיעורים + מייל לנעדרים
-- להריץ פעם אחת ב-Supabase: SQL Editor → New query → Run
-- (אחרי 0001_init.sql, באותו פרויקט)
-- =====================================================================

-- הגדרה לכל כיתה: לשלוח מייל אוטומטי לסטודנט שסומן "לא הגיע"
alter table public.classes
  add column if not exists notify_absence boolean not null default true;

-- נוכחות: שורה אחת לכל סטודנט בכל שיעור
create table if not exists public.attendance (
  student_id  uuid not null references public.students(id) on delete cascade,
  lesson_id   uuid not null references public.lessons(id) on delete cascade,
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  status      text not null check (status in ('present', 'late', 'absent')),
  notified_at timestamptz,          -- מתי נשלח מייל היעדרות (כדי לא לשלוח פעמיים)
  updated_at  timestamptz not null default now(),
  primary key (student_id, lesson_id)
);

create index if not exists attendance_lesson_idx on public.attendance (lesson_id);

-- הסטודנט והשיעור חייבים להיות מאותה כיתה
create or replace function public.check_attendance_same_class()
returns trigger language plpgsql as $$
begin
  if not exists (
    select 1
    from public.students s
    join public.lessons l on l.class_id = s.class_id
    where s.id = new.student_id and l.id = new.lesson_id
  ) then
    raise exception 'הסטודנט והשיעור אינם שייכים לאותה כיתה';
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists attendance_same_class on public.attendance;
create trigger attendance_same_class
  before insert or update on public.attendance
  for each row execute function public.check_attendance_same_class();

-- Row Level Security: כמו בשאר הטבלאות
alter table public.attendance enable row level security;

drop policy if exists "attendance: owner full access" on public.attendance;
create policy "attendance: owner full access" on public.attendance
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.students s
                where s.id = student_id and s.owner_id = (select auth.uid()))
    and exists (select 1 from public.lessons l
                where l.id = lesson_id and l.owner_id = (select auth.uid()))
  );

-- ---------- נתוני דמו: נוכחות לשיעורים שכבר התקיימו ----------
-- מוסיף נוכחות לכיתת דמו (נקראת מתוך seed_demo_class). לא שולח מיילים.
create or replace function public.seed_demo_attendance(p_class uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Asia/Jerusalem')::date;
  r_lesson record;
  r_student record;
  v_rank int;
  v_r numeric;
  -- סיכוי להיעדר לפי מיקום הסטודנט (חלק מהסטודנטים נעדרים יותר)
  v_absence numeric[] := array[
    0.02,0.05,0.05,0.30,0.00, 0.10,0.03,0.35,0.05,0.12,
    0.40,0.08,0.02,0.15,0.05, 0.25,0.03,0.10,0.00,0.20];
begin
  perform setseed(0.17);
  for r_lesson in
    select id from lessons where class_id = p_class and lesson_date <= v_today order by lesson_date
  loop
    v_rank := 0;
    for r_student in
      select id from students where class_id = p_class order by email
    loop
      v_rank := v_rank + 1;
      v_r := random();
      insert into attendance (student_id, lesson_id, status)
      values (
        r_student.id, r_lesson.id,
        case
          when v_r < v_absence[least(v_rank, 20)] then 'absent'
          when v_r < v_absence[least(v_rank, 20)] + 0.10 then 'late'
          else 'present'
        end
      );
    end loop;
  end loop;
end $$;

revoke execute on function public.seed_demo_attendance(uuid) from public, anon;
grant execute on function public.seed_demo_attendance(uuid) to authenticated;
