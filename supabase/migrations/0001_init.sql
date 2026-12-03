-- =====================================================================
-- שלב א׳ — סכמת מסד הנתונים
-- להריץ פעם אחת ב-Supabase: Dashboard → SQL Editor → New query → Run
-- =====================================================================
-- עקרון האבטחה: כל שורה בכל טבלה שייכת למרצה אחד (owner_id = המשתמש המחובר).
-- Row Level Security מבטיח שמרצה רואה ומשנה רק את הנתונים שלו, גם אם מישהו
-- ינסה לגשת ישירות ל-API של Supabase עם המפתח הציבורי.
-- =====================================================================

-- ---------- טבלאות ----------

-- כיתה / קורס
create table public.classes (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null check (length(trim(name)) > 0),
  description text,
  start_date  date,
  end_date    date,
  created_at  timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);

-- סטודנטים (כל סטודנט משויך לכיתה אחת)
create table public.students (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  class_id    uuid not null references public.classes(id) on delete cascade,
  full_name   text not null check (length(trim(full_name)) > 0),
  email       text,
  phone       text,
  notes       text,
  created_at  timestamptz not null default now()
);

-- שיעורים
create table public.lessons (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  class_id    uuid not null references public.classes(id) on delete cascade,
  title       text not null check (length(trim(title)) > 0),
  description text,
  lesson_date date,
  created_at  timestamptz not null default now()
);

-- משימות (אפשר לשייך לשיעור, לא חובה)
-- weight = משקל המשימה בחישוב האחוזים (ברירת מחדל 1 = כל המשימות שוות)
create table public.tasks (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  class_id    uuid not null references public.classes(id) on delete cascade,
  lesson_id   uuid references public.lessons(id) on delete set null,
  title       text not null check (length(trim(title)) > 0),
  description text,
  due_date    date,
  weight      numeric(6,2) not null default 1 check (weight > 0),
  created_at  timestamptz not null default now()
);

-- מצב משימה לכל סטודנט
create table public.task_progress (
  student_id  uuid not null references public.students(id) on delete cascade,
  task_id     uuid not null references public.tasks(id) on delete cascade,
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  status      text not null default 'not_started'
              check (status in ('not_started', 'in_progress', 'done')),
  updated_at  timestamptz not null default now(),
  primary key (student_id, task_id)
);

-- אינדקסים לשאילתות הנפוצות
create index on public.classes (owner_id);
create index on public.students (class_id);
create index on public.lessons (class_id, lesson_date);
create index on public.tasks (class_id, due_date);
create index on public.tasks (lesson_id);
create index on public.task_progress (task_id);

-- ---------- שלמות נתונים ----------
-- משימה יכולה להיות משויכת רק לשיעור מאותה כיתה,
-- ומצב משימה נרשם רק לסטודנט ולמשימה מאותה כיתה.

create or replace function public.check_task_lesson_class()
returns trigger language plpgsql as $$
begin
  if new.lesson_id is not null and not exists (
    select 1 from public.lessons l where l.id = new.lesson_id and l.class_id = new.class_id
  ) then
    raise exception 'השיעור שנבחר אינו שייך לכיתה של המשימה';
  end if;
  return new;
end $$;

create trigger tasks_lesson_same_class
  before insert or update on public.tasks
  for each row execute function public.check_task_lesson_class();

create or replace function public.check_progress_same_class()
returns trigger language plpgsql as $$
begin
  if not exists (
    select 1
    from public.students s
    join public.tasks t on t.class_id = s.class_id
    where s.id = new.student_id and t.id = new.task_id
  ) then
    raise exception 'הסטודנט והמשימה אינם שייכים לאותה כיתה';
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger task_progress_same_class
  before insert or update on public.task_progress
  for each row execute function public.check_progress_same_class();

-- ---------- Row Level Security ----------

alter table public.classes       enable row level security;
alter table public.students      enable row level security;
alter table public.lessons       enable row level security;
alter table public.tasks         enable row level security;
alter table public.task_progress enable row level security;

-- כיתות: המרצה רואה ומנהל רק את הכיתות שלו
create policy "classes: owner full access" on public.classes
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- סטודנטים / שיעורים / משימות: רק של המרצה, ורק לתוך כיתה שלו
create policy "students: owner full access" on public.students
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.classes c
                where c.id = class_id and c.owner_id = (select auth.uid()))
  );

create policy "lessons: owner full access" on public.lessons
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.classes c
                where c.id = class_id and c.owner_id = (select auth.uid()))
  );

create policy "tasks: owner full access" on public.tasks
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.classes c
                where c.id = class_id and c.owner_id = (select auth.uid()))
  );

create policy "task_progress: owner full access" on public.task_progress
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.students s
                where s.id = student_id and s.owner_id = (select auth.uid()))
    and exists (select 1 from public.tasks t
                where t.id = task_id and t.owner_id = (select auth.uid()))
  );

-- ---------- תצוגת התקדמות ----------
-- לכל סטודנט: משקל כולל, משקל "צפוי" (משימות שמועד ההגשה שלהן עבר, לפי שעון ישראל)
-- ומשקל "בפועל" (משימות שסומנו כהושלמו).
-- security_invoker = true → התצוגה כפופה ל-RLS של המשתמש ששואל.

create or replace view public.student_progress
with (security_invoker = true) as
select
  s.id        as student_id,
  s.class_id,
  s.full_name,
  count(t.id)::int                                                           as total_tasks,
  (count(t.id) filter (where tp.status = 'done'))::int                       as done_tasks,
  coalesce(sum(t.weight), 0)                                                 as total_weight,
  coalesce(sum(t.weight) filter (
    where t.due_date <= (now() at time zone 'Asia/Jerusalem')::date), 0)     as expected_weight,
  coalesce(sum(t.weight) filter (where tp.status = 'done'), 0)               as done_weight
from public.students s
left join public.tasks t          on t.class_id = s.class_id
left join public.task_progress tp on tp.task_id = t.id and tp.student_id = s.id
group by s.id;

grant select on public.student_progress to authenticated;

-- ---------- נתוני דמו ----------
-- יוצרת עבור המרצה המחובר כיתת דמו עם 20 סטודנטים, 12 שיעורים, 16 משימות
-- והתקדמות מגוונת (מקדימים / בקצב / בפיגור). אפשר להריץ שוב — כל הרצה יוצרת כיתה חדשה.
-- נקראת מכפתור "צור כיתת דמו" באפליקציה.

create or replace function public.seed_demo_class()
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_owner    uuid := auth.uid();
  v_today    date := (now() at time zone 'Asia/Jerusalem')::date;
  v_start    date := v_today - 52;          -- הקורס התחיל לפני כ-7 שבועות
  v_class    uuid;
  v_lesson   uuid;
  v_task     uuid;
  v_students uuid[] := '{}';
  v_sid      uuid;
  v_names    text[] := array[
    'נועה כהן','איתי לוי','מאיה מזרחי','יונתן פרץ','תמר ביטון',
    'עומר אברהם','שירה פרידמן','דניאל אזולאי','יעל שלום','אורי דהן',
    'רוני גולן','אדם חדד','ליה אוחיון','עידו כץ','הילה רוזנברג',
    'אמיר נסים','מיכל ברק','יוסף עמר','נגה שפירא','אלון טל'];
  -- "חריצות" לכל סטודנט: הסיכוי להשלים משימה שמועדה עבר
  v_diligence numeric[] := array[
    0.98,0.95,0.92,0.60,1.00, 0.88,0.96,0.45,0.93,0.82,
    0.35,0.90,0.97,0.75,0.94, 0.55,0.96,0.86,1.00,0.70];
  v_topics   text[] := array[
    'מבוא ותיאום ציפיות','משתנים וטיפוסים','תנאים ולולאות','פונקציות',
    'מערכים ואובייקטים','עבודה עם DOM','אירועים','קריאות רשת (fetch)',
    'אסינכרוניות ו-Promises','מבוא ל-React','State ו-Props','פרויקט מסכם'];
  i int;
  j int;
  v_due date;
  v_r numeric;
  v_status text;
begin
  if v_owner is null then
    raise exception 'יש להתחבר לפני יצירת נתוני דמו';
  end if;

  perform setseed(0.42);  -- תוצאות זהות בכל הרצה

  insert into classes (name, description, start_date, end_date)
  values ('כיתת דמו — פיתוח ווב', 'כיתה לדוגמה שנוצרה אוטומטית', v_start, v_start + 7 * 11)
  returning id into v_class;

  for i in 1..20 loop
    insert into students (class_id, full_name, email)
    values (v_class, v_names[i], 'student' || i || '@example.com')
    returning id into v_sid;
    v_students := v_students || v_sid;
  end loop;

  -- 12 שיעורים שבועיים; לכל שיעור משימה עם הגשה שבוע אחרי,
  -- ולשיעורים 3, 6, 9, 12 גם משימה שנייה (תרגיל מסכם, משקל 2)
  for i in 1..12 loop
    insert into lessons (class_id, title, lesson_date)
    values (v_class, 'שיעור ' || i || ': ' || v_topics[i], v_start + 7 * (i - 1))
    returning id into v_lesson;

    insert into tasks (class_id, lesson_id, title, due_date, weight)
    values (v_class, v_lesson, 'תרגיל בית ' || i, v_start + 7 * i, 1);

    if i % 3 = 0 then
      insert into tasks (class_id, lesson_id, title, due_date, weight)
      values (v_class, v_lesson, 'תרגיל מסכם ' || (i / 3), v_start + 7 * i + 3, 2);
    end if;
  end loop;

  -- מצב משימות לכל סטודנט
  for v_task, v_due in
    select t.id, t.due_date from tasks t where t.class_id = v_class order by t.due_date
  loop
    for j in 1..20 loop
      v_r := random();
      v_status := null;
      if v_due <= v_today then
        -- משימות שמועדן עבר: הושלם לפי החריצות, אחרת לפעמים "בתהליך"
        if v_r < v_diligence[j] then v_status := 'done';
        elsif v_r < v_diligence[j] + 0.15 then v_status := 'in_progress';
        end if;
      elsif v_due <= v_today + 14 then
        -- משימות עתידיות קרובות: החרוצים מקדימים
        if v_diligence[j] >= 0.9 and v_r < 0.6 then v_status := 'done';
        elsif v_r < 0.3 then v_status := 'in_progress';
        end if;
      end if;

      if v_status is not null then
        insert into task_progress (student_id, task_id, status)
        values (v_students[j], v_task, v_status);
      end if;
    end loop;
  end loop;

  return v_class;
end $$;

revoke execute on function public.seed_demo_class() from public, anon;
grant execute on function public.seed_demo_class() to authenticated;
