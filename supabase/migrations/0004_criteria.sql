-- =====================================================================
-- קריטריונים (שלבי התקדמות) במקום משימות
--  * סדר קבוע לכל קריטריון (position)
--  * "חלקי" נספר כחצי באחוז ההתקדמות
-- להריץ פעם אחת ב-SQL Editor של Supabase (אפשר גם יותר מפעם אחת)
-- =====================================================================

alter table public.tasks add column if not exists position int;

-- מספור ראשוני לקריטריונים קיימים לפי הסדר הנוכחי
update public.tasks t
set position = sub.rn
from (
  select id, row_number() over (partition by class_id order by due_date nulls last, created_at) as rn
  from public.tasks
) sub
where t.id = sub.id and t.position is null;

create index if not exists tasks_class_position_idx on public.tasks (class_id, position);

-- תצוגת ההתקדמות: "מלא" = משקל מלא, "חלקי" = חצי משקל.
-- done_tasks = מספר הקריטריונים במצב מלא; partial_tasks = במצב חלקי (עמודה חדשה בסוף)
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
  coalesce(sum(t.weight * case tp.status when 'done' then 1
                                         when 'in_progress' then 0.5
                                         else 0 end), 0)                     as done_weight,
  (count(t.id) filter (where tp.status = 'in_progress'))::int                as partial_tasks
from public.students s
left join public.tasks t          on t.class_id = s.class_id
left join public.task_progress tp on tp.task_id = t.id and tp.student_id = s.id
group by s.id;

grant select on public.student_progress to authenticated;
