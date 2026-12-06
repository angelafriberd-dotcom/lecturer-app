-- =====================================================================
-- שיתוף כיתה בין מרצות
--  * הבעלים של הכיתה מזמינה מרצה לפי מייל (המרצה חייבת להיות רשומה)
--  * מרצה משותפת רואה ומעדכנת הכול בכיתה, חוץ ממחיקת הכיתה וניהול השיתוף
--  * owner_id בכל הטבלאות = בעלי הכיתה (נקבע אוטומטית), כך שהנתונים
--    לא נמחקים אם מרצה משותפת עוזבת או נמחקת
-- להריץ פעם אחת ב-SQL Editor של Supabase (בטוח להריץ שוב)
-- =====================================================================

create table if not exists public.class_members (
  class_id   uuid not null references public.classes(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  email      text not null,
  added_at   timestamptz not null default now(),
  primary key (class_id, user_id)
);
create index if not exists class_members_user_idx on public.class_members (user_id);

-- ---------- פונקציות עזר (security definer כדי למנוע לולאות RLS) ----------

create or replace function public.is_class_owner(p_class uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from classes where id = p_class and owner_id = auth.uid());
$$;

create or replace function public.can_access_class(p_class uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from classes where id = p_class and owner_id = auth.uid())
      or exists (select 1 from class_members where class_id = p_class and user_id = auth.uid());
$$;

create or replace function public.can_access_student(p_student uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.can_access_class((select class_id from students where id = p_student));
$$;

revoke execute on function public.is_class_owner(uuid), public.can_access_class(uuid),
  public.can_access_student(uuid) from public, anon;
grant execute on function public.is_class_owner(uuid), public.can_access_class(uuid),
  public.can_access_student(uuid) to authenticated;

-- ---------- owner_id = בעלי הכיתה, תמיד ----------

create or replace function public.set_owner_from_class()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.owner_id := (select owner_id from classes where id = new.class_id);
  return new;
end $$;

create or replace function public.set_owner_from_student()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.owner_id := (select c.owner_id from students s join classes c on c.id = s.class_id
                   where s.id = new.student_id);
  return new;
end $$;

drop trigger if exists a_set_owner on public.students;
create trigger a_set_owner before insert on public.students
  for each row execute function public.set_owner_from_class();
drop trigger if exists a_set_owner on public.lessons;
create trigger a_set_owner before insert on public.lessons
  for each row execute function public.set_owner_from_class();
drop trigger if exists a_set_owner on public.tasks;
create trigger a_set_owner before insert on public.tasks
  for each row execute function public.set_owner_from_class();
drop trigger if exists a_set_owner on public.task_progress;
create trigger a_set_owner before insert on public.task_progress
  for each row execute function public.set_owner_from_student();
drop trigger if exists a_set_owner on public.attendance;
create trigger a_set_owner before insert on public.attendance
  for each row execute function public.set_owner_from_student();

-- אי אפשר להעביר בעלות על כיתה (גם לא מרצה משותפת)
create or replace function public.keep_class_owner()
returns trigger language plpgsql as $$
begin
  new.owner_id := old.owner_id;
  return new;
end $$;
drop trigger if exists keep_owner on public.classes;
create trigger keep_owner before update on public.classes
  for each row execute function public.keep_class_owner();

-- ---------- מדיניות הרשאות חדשה ----------

-- כיתות: בעלים + מרצות משותפות רואות ומעדכנות; רק הבעלים יוצרת לעצמה ומוחקת
drop policy if exists "classes: owner full access" on public.classes;
drop policy if exists "classes: select" on public.classes;
drop policy if exists "classes: insert" on public.classes;
drop policy if exists "classes: update" on public.classes;
drop policy if exists "classes: delete" on public.classes;
create policy "classes: select" on public.classes for select to authenticated
  using (owner_id = (select auth.uid()) or public.can_access_class(id));
create policy "classes: insert" on public.classes for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "classes: update" on public.classes for update to authenticated
  using (owner_id = (select auth.uid()) or public.can_access_class(id))
  with check (owner_id = (select auth.uid()) or public.can_access_class(id));
create policy "classes: delete" on public.classes for delete to authenticated
  using (owner_id = (select auth.uid()));

-- סטודנטים / שיעורים / קריטריונים: כל מי שיש לה גישה לכיתה
drop policy if exists "students: owner full access" on public.students;
drop policy if exists "students: class access" on public.students;
create policy "students: class access" on public.students for all to authenticated
  using (public.can_access_class(class_id)) with check (public.can_access_class(class_id));

drop policy if exists "lessons: owner full access" on public.lessons;
drop policy if exists "lessons: class access" on public.lessons;
create policy "lessons: class access" on public.lessons for all to authenticated
  using (public.can_access_class(class_id)) with check (public.can_access_class(class_id));

drop policy if exists "tasks: owner full access" on public.tasks;
drop policy if exists "tasks: class access" on public.tasks;
create policy "tasks: class access" on public.tasks for all to authenticated
  using (public.can_access_class(class_id)) with check (public.can_access_class(class_id));

-- סימוני קריטריונים ונוכחות: לפי הכיתה של הסטודנט
-- (הטריגרים הקיימים מוודאים שהסטודנט והקריטריון/שיעור מאותה כיתה)
drop policy if exists "task_progress: owner full access" on public.task_progress;
drop policy if exists "task_progress: class access" on public.task_progress;
create policy "task_progress: class access" on public.task_progress for all to authenticated
  using (public.can_access_student(student_id)) with check (public.can_access_student(student_id));

drop policy if exists "attendance: owner full access" on public.attendance;
drop policy if exists "attendance: class access" on public.attendance;
create policy "attendance: class access" on public.attendance for all to authenticated
  using (public.can_access_student(student_id)) with check (public.can_access_student(student_id));

-- רשימת השיתוף: הבעלים רואה את כל המשתתפות; מרצה משותפת רואה את עצמה
-- הוספה רק דרך share_class; הסרה — הבעלים, או המרצה עצמה (יציאה מהכיתה)
alter table public.class_members enable row level security;
drop policy if exists "class_members: select" on public.class_members;
drop policy if exists "class_members: delete" on public.class_members;
create policy "class_members: select" on public.class_members for select to authenticated
  using (user_id = (select auth.uid()) or public.is_class_owner(class_id));
create policy "class_members: delete" on public.class_members for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_class_owner(class_id));

-- ---------- הזמנת מרצה לכיתה ----------

create or replace function public.share_class(p_class uuid, p_email text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_user uuid;
  v_email text := lower(trim(p_email));
begin
  if not public.is_class_owner(p_class) then
    raise exception 'רק הבעלים של הכיתה יכולה לשתף אותה';
  end if;
  select id into v_user from auth.users where lower(email) = v_email;
  if v_user is null then
    raise exception 'לא נמצאה מרצה רשומה עם המייל %. יש להוסיף אותה קודם כמשתמשת ב-Supabase (Authentication → Users).', v_email;
  end if;
  if v_user = auth.uid() then
    raise exception 'זו הכתובת שלך — את כבר הבעלים של הכיתה';
  end if;
  insert into class_members (class_id, user_id, email) values (p_class, v_user, v_email)
  on conflict (class_id, user_id) do nothing;
  return v_email;
end $$;

revoke execute on function public.share_class(uuid, text) from public, anon;
grant execute on function public.share_class(uuid, text) to authenticated;

grant select, delete on public.class_members to authenticated;
