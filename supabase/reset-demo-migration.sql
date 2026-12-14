-- ============================================================
-- Rootwa: what "Reset demo data" does
-- Run once in Supabase SQL Editor, AFTER auth-migration.sql and
-- payslip-upload-migration.sql. Safe to run again.
-- Running supabase/schema.sql again restores the old reset: rerun this after it.
--
-- Reset keeps companies, teams, workers and logins. It clears all activity,
-- then reloads sample history (check-ins, team trends, payslips, one payslip
-- question). Linh gets no payslips: they are uploaded during the demo.
-- ============================================================

begin;

create or replace function reset_demo()
returns void language plpgsql security definer set search_path = public as $$
declare
  linh uuid := '00000000-0000-0000-0001-000000000001';
  demo text := '00000000-0000-0000-0001-%';   -- seeded workers only; others get no sample data
  m0 date := date_trunc('month', now())::date;
  m1 date := (date_trunc('month', now()) - interval '1 month')::date;
  v_c uuid;
begin
  -- from the app, admins only (the SQL Editor is not restricted)
  if session_user = 'authenticator' and coalesce(my_role(), '') <> 'admin' then
    raise exception 'Only an admin can reset the demo';
  end if;

  -- no "cascade": an unexpected linked table stops the reset instead of being emptied
  truncate notifications, support_records, actions, checkin_answers, checkins,
           payslip_questions, payslips;

  -- check-in reminders, if that feature is set up
  if to_regclass('public.reminders') is not null then
    execute 'truncate reminders';
  end if;

  -- sample payslips for everyone except Linh, last month and this month
  insert into payslips (worker_id, month, base_pay, overtime_hours, overtime_pay, health_insurance, pension,
                        employment_insurance, income_tax, resident_tax, dorm_rent, utilities, meals)
  select w.id, m.month, 190000, 15, 20625, 9500, 17400, 1300, 3800, 5500, 15000, 4000, 0
  from workers w cross join (values (m1), (m0)) as m(month)
  where w.id::text like demo and w.id <> linh;

  -- Ram: overtime paid without premium. Siti: overtime hours up 47%
  update payslips set overtime_pay = 16500
   where worker_id = '00000000-0000-0000-0001-000000000005' and month = m0;
  update payslips set overtime_hours = 22, overtime_pay = 30250
   where worker_id = '00000000-0000-0000-0001-000000000004' and month = m0;

  -- past check-ins (mostly group_only), which give the team trends
  with c as (
    insert into checkins (worker_id, created_at)
    select id, now() - case
        when id = '00000000-0000-0000-0001-000000000007' then interval '35 days'   -- Tuan: missed
        when id::text ~ '0000000000(13|14|15)$' then interval '7 days'
        else interval '9 days' end
    from workers where id::text like demo and id <> linh
    returning id, worker_id, created_at
  )
  insert into checkin_answers (checkin_id, worker_id, topic, score, visibility, created_at)
  select c.id, c.worker_id, t.topic, 3 + ((right(c.worker_id::text, 2)::int + t.i) % 3), 'group_only', c.created_at
  from c cross join (values ('pay', 0), ('hours', 1), ('housing', 2), ('supervisor', 3)) as t(topic, i);

  -- Budi shares a pay worry with staff only; Hoa's low score stays anonymous
  update checkin_answers set score = 2, visibility = 'staff', comment = 'The tax line is confusing'
   where worker_id = '00000000-0000-0000-0001-000000000003' and topic = 'pay';
  update checkin_answers set score = 2
   where worker_id = '00000000-0000-0000-0001-000000000008' and topic = 'supervisor';

  -- Linh's previous check-in, so the live one shows a change
  if exists (select 1 from workers where id = linh) then
    insert into checkins (worker_id, created_at) values (linh, now() - interval '16 days') returning id into v_c;
    insert into checkin_answers (checkin_id, worker_id, topic, score, visibility, created_at) values
      (v_c, linh, 'pay',        3, 'manager',    now() - interval '16 days'),
      (v_c, linh, 'hours',      4, 'staff',      now() - interval '16 days'),
      (v_c, linh, 'housing',    4, 'manager',    now() - interval '16 days'),
      (v_c, linh, 'supervisor', 4, 'group_only', now() - interval '16 days');
  end if;

  -- Budi's question about income tax
  insert into payslip_questions (payslip_id, worker_id, line_key, text)
  select id, worker_id, 'income_tax', 'Why is this taken from my pay?'
  from payslips where worker_id = '00000000-0000-0000-0001-000000000003' and month = m0;
end $$;

revoke execute on function reset_demo() from public, anon;
grant execute on function reset_demo() to authenticated;

commit;
