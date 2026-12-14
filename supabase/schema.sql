-- ============================================================
-- Rootwa Day 2 schema · demo data is fictional
-- ============================================================

-- ---------- clean rebuild ----------
drop view if exists manager_answers, staff_answers, checkin_activity cascade;
drop function if exists submit_checkin, mark_done, answer_helped, team_trends, reset_demo cascade;
drop table if exists notifications, support_records, actions, checkin_answers, checkins,
  payslip_questions, payslips, workers, teams, employers cascade;

-- ---------- tables ----------
create table employers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sector text not null check (sector in ('manufacturing','care')),
  region text,
  plan text not null default 'managed' check (plan in ('managed','software'))
);

create table teams (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references employers on delete cascade,
  name text not null
);

create table workers (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references employers on delete cascade,
  team_id uuid references teams on delete set null,
  display_name text not null,
  language text not null default 'en' check (language in ('en','vi','id','ne','ja')),
  nationality text,
  visa_type text not null default 'SSW1',
  visa_expiry_date date,          -- entered by employer; no card images, no card number
  renewal_started boolean not null default false,
  start_date date,
  hourly_rate int not null default 1100
);

create table payslips (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references workers on delete cascade,
  month date not null,
  base_pay int not null,
  overtime_hours numeric not null default 0,
  overtime_pay int not null default 0,
  health_insurance int not null default 0,
  pension int not null default 0,
  employment_insurance int not null default 0,
  income_tax int not null default 0,
  resident_tax int not null default 0,
  dorm_rent int not null default 0,
  utilities int not null default 0,
  meals int not null default 0,
  other int not null default 0,
  net_pay int generated always as (
    base_pay + overtime_pay - health_insurance - pension - employment_insurance
    - income_tax - resident_tax - dorm_rent - utilities - meals - other
  ) stored,
  unique (worker_id, month)
);

create table payslip_questions (
  id uuid primary key default gen_random_uuid(),
  payslip_id uuid not null references payslips on delete cascade,
  worker_id uuid not null references workers on delete cascade,
  line_key text not null,
  text text,
  status text not null default 'open' check (status in ('open','answered')),
  created_at timestamptz not null default now()
);

create table checkins (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references workers on delete cascade,
  created_at timestamptz not null default now()
);

create table checkin_answers (
  id uuid primary key default gen_random_uuid(),
  checkin_id uuid not null references checkins on delete cascade,
  worker_id uuid not null references workers on delete cascade,
  topic text not null check (topic in ('pay','hours','housing','supervisor')),
  score int not null check (score between 1 and 5),
  comment text,
  visibility text not null default 'staff' check (visibility in ('group_only','staff','manager')),
  created_at timestamptz not null default now()
);

create table actions (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references workers on delete cascade,
  issue_type text not null check (issue_type in ('pay','hours','housing','supervisor','missed','visa')),
  suggested_text text,
  note text,
  done_by text,
  done_at timestamptz not null default now(),
  helped boolean
);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references workers on delete cascade,
  kind text not null,              -- 'action_done'
  payload jsonb not null default '{}'::jsonb,   -- {issue_type, note, action_id}
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create table support_records (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references workers on delete cascade,
  period text not null,            -- e.g. '2027-01'
  created_by text,
  created_at timestamptz not null default now()
);

create index on payslips (worker_id, month);
create index on checkin_answers (worker_id, created_at);
create index on actions (worker_id, done_at);
create index on notifications (worker_id, created_at);

-- ---------- row level security ----------
alter table employers         enable row level security;
alter table teams             enable row level security;
alter table workers           enable row level security;
alter table payslips          enable row level security;
alter table payslip_questions enable row level security;
alter table checkins          enable row level security;
alter table checkin_answers   enable row level security;
alter table actions           enable row level security;
alter table notifications     enable row level security;
alter table support_records   enable row level security;

-- demo policies (no login yet). checkins / checkin_answers get NO policies on purpose.
create policy "demo read"   on employers         for select to anon, authenticated using (true);
create policy "demo read"   on teams             for select to anon, authenticated using (true);
create policy "demo read"   on workers           for select to anon, authenticated using (true);
create policy "demo update" on workers           for update to anon, authenticated using (true) with check (true);
create policy "demo read"   on payslips          for select to anon, authenticated using (true);
create policy "demo read"   on payslip_questions for select to anon, authenticated using (true);
create policy "demo ask"    on payslip_questions for insert to anon, authenticated with check (true);
create policy "demo answer" on payslip_questions for update to anon, authenticated using (true) with check (true);
create policy "demo read"   on actions           for select to anon, authenticated using (true);
create policy "demo read"   on notifications     for select to anon, authenticated using (true);
create policy "demo seen"   on notifications     for update to anon, authenticated using (true) with check (true);
create policy "demo read"   on support_records   for select to anon, authenticated using (true);
create policy "demo add"    on support_records   for insert to anon, authenticated with check (true);

-- ---------- privacy views (owner rights, bypass RLS on purpose) ----------
create view manager_answers with (security_invoker = false) as
  select a.id, a.worker_id, w.employer_id, a.topic, a.score, a.comment, a.created_at
  from checkin_answers a join workers w on w.id = a.worker_id
  where a.visibility = 'manager';

create view staff_answers with (security_invoker = false) as
  select a.id, a.worker_id, w.employer_id, a.topic, a.score, a.comment, a.visibility, a.created_at
  from checkin_answers a join workers w on w.id = a.worker_id
  where a.visibility in ('staff','manager');

create view checkin_activity with (security_invoker = false) as
  select worker_id, max(created_at) as last_checkin_at, count(*) as checkins
  from checkins group by worker_id;

grant select on manager_answers, staff_answers, checkin_activity to anon, authenticated;

-- ---------- functions ----------
-- worker submits a check-in: [{topic, score, comment, visibility}, ...]
create function submit_checkin(p_worker uuid, p_answers jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  insert into checkins (worker_id) values (p_worker) returning id into v_id;
  insert into checkin_answers (checkin_id, worker_id, topic, score, comment, visibility)
  select v_id, p_worker, a->>'topic', (a->>'score')::int,
         nullif(trim(a->>'comment'), ''), coalesce(a->>'visibility', 'staff')
  from jsonb_array_elements(p_answers) a;
  return v_id;
end $$;

-- manager / staff marks an action done → worker notified (one transaction)
create function mark_done(p_worker uuid, p_issue text, p_suggested text, p_note text, p_by text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  insert into actions (worker_id, issue_type, suggested_text, note, done_by)
  values (p_worker, p_issue, p_suggested, p_note, p_by) returning id into v_id;
  insert into notifications (worker_id, kind, payload)
  values (p_worker, 'action_done', jsonb_build_object('issue_type', p_issue, 'note', p_note, 'action_id', v_id));
  return v_id;
end $$;

-- worker answers "Did this help?"
create function answer_helped(p_action uuid, p_helped boolean)
returns void language sql security definer set search_path = public as $$
  update actions set helped = p_helped where id = p_action;
$$;

-- team trends: only groups with 5+ workers who answered in the last 6 weeks
create function team_trends(p_employer uuid)
returns table (group_name text, topic text, avg_score numeric, workers int)
language sql security definer set search_path = public as $$
  with recent as (
    select a.worker_id, a.topic, a.score, w.team_id
    from checkin_answers a join workers w on w.id = a.worker_id
    where w.employer_id = p_employer and a.created_at > now() - interval '42 days'
  )
  select t.name, r.topic, round(avg(r.score), 1), count(distinct r.worker_id)::int
  from recent r join teams t on t.id = r.team_id
  group by t.name, r.topic
  having count(distinct r.worker_id) >= 5
  union all
  select 'Whole company', r.topic, round(avg(r.score), 1), count(distinct r.worker_id)::int
  from recent r
  group by r.topic
  having count(distinct r.worker_id) >= 5
$$;

-- ---------- demo data (all fictional) ----------
create function reset_demo()
returns void language plpgsql security definer set search_path = public as $$
declare
  e1 uuid := '00000000-0000-0000-0000-0000000000e1';
  e2 uuid := '00000000-0000-0000-0000-0000000000e2';
  ta uuid := '00000000-0000-0000-0000-0000000000b1';
  tb uuid := '00000000-0000-0000-0000-0000000000b2';
  tc uuid := '00000000-0000-0000-0000-0000000000b3';
  linh uuid := '00000000-0000-0000-0001-000000000001';
  m0 date := date_trunc('month', now())::date;
  m1 date := (date_trunc('month', now()) - interval '1 month')::date;
  v_c uuid;
begin
  truncate notifications, support_records, actions, checkin_answers, checkins,
           payslip_questions, payslips, workers, teams, employers cascade;

  insert into employers (id, name, sector, region, plan) values
    (e1, 'Demo Precision Co.', 'manufacturing', 'Aichi', 'managed'),
    (e2, 'Demo Care Home',     'care',          'Gifu',  'managed');

  insert into teams (id, employer_id, name) values
    (ta, e1, 'Line A'), (tb, e1, 'Line B'), (tc, e2, 'Floor 1');

  insert into workers (id, employer_id, team_id, display_name, language, nationality, visa_expiry_date, start_date) values
    ('00000000-0000-0000-0001-000000000001', e1, ta, 'Linh',   'vi', 'Vietnam',   current_date + 55,  current_date - 150),
    ('00000000-0000-0000-0001-000000000002', e1, ta, 'Minh',   'vi', 'Vietnam',   current_date + 300, current_date - 400),
    ('00000000-0000-0000-0001-000000000003', e1, ta, 'Budi',   'id', 'Indonesia', current_date + 250, current_date - 200),
    ('00000000-0000-0000-0001-000000000004', e1, ta, 'Siti',   'id', 'Indonesia', current_date + 40,  current_date - 320),
    ('00000000-0000-0000-0001-000000000005', e1, ta, 'Ram',    'ne', 'Nepal',     current_date + 200, current_date - 90),
    ('00000000-0000-0000-0001-000000000006', e1, ta, 'Sita',   'ne', 'Nepal',     current_date + 320, current_date - 60),
    ('00000000-0000-0000-0001-000000000007', e1, ta, 'Tuan',   'vi', 'Vietnam',   current_date + 180, current_date - 240),
    ('00000000-0000-0000-0001-000000000008', e1, tb, 'Hoa',    'vi', 'Vietnam',   current_date + 270, current_date - 130),
    ('00000000-0000-0000-0001-000000000009', e1, tb, 'Agus',   'id', 'Indonesia', current_date + 150, current_date - 210),
    ('00000000-0000-0000-0001-000000000010', e1, tb, 'Dewi',   'id', 'Indonesia', current_date + 210, current_date - 75),
    ('00000000-0000-0000-0001-000000000011', e1, tb, 'Bikash', 'ne', 'Nepal',     current_date + 330, current_date - 45),
    ('00000000-0000-0000-0001-000000000012', e1, tb, 'Anjali', 'ne', 'Nepal',     current_date + 120, current_date - 280),
    ('00000000-0000-0000-0001-000000000013', e2, tc, 'Maya',   'ne', 'Nepal',     current_date + 90,  current_date - 100),
    ('00000000-0000-0000-0001-000000000014', e2, tc, 'Rina',   'id', 'Indonesia', current_date + 260, current_date - 180),
    ('00000000-0000-0000-0001-000000000015', e2, tc, 'Lan',    'vi', 'Vietnam',   current_date + 45,  current_date - 330);

  -- standard payslip for everyone, last month and this month
  insert into payslips (worker_id, month, base_pay, overtime_hours, overtime_pay, health_insurance, pension,
                        employment_insurance, income_tax, resident_tax, dorm_rent, utilities, meals)
  select w.id, m.month, 190000, 15, 20625, 9500, 17400, 1300, 3800, 5500, 15000, 4000, 0
  from workers w cross join (values (m1), (m0)) as m(month);

  -- Linh: rent and utilities up, overtime down → net pay ¥168,800 → ¥144,050 (−14.7%)
  update payslips set base_pay = 200000, overtime_hours = 20, overtime_pay = 27500, health_insurance = 10000,
         pension = 18300, employment_insurance = 1400, income_tax = 4000, resident_tax = 6000,
         dorm_rent = 15000, utilities = 4000
   where worker_id = linh and month = m1;
  update payslips set base_pay = 200000, overtime_hours = 10, overtime_pay = 13750, health_insurance = 10000,
         pension = 18300, employment_insurance = 1400, income_tax = 4000, resident_tax = 6000,
         dorm_rent = 23000, utilities = 7000
   where worker_id = linh and month = m0;
  -- Ram: overtime paid without premium → mismatch flag
  update payslips set overtime_pay = 16500
   where worker_id = '00000000-0000-0000-0001-000000000005' and month = m0;
  -- Siti: overtime hours up 47%
  update payslips set overtime_hours = 22, overtime_pay = 30250
   where worker_id = '00000000-0000-0000-0001-000000000004' and month = m0;

  -- past check-ins for everyone except Linh (mostly group_only)
  with c as (
    insert into checkins (worker_id, created_at)
    select id, now() - case
        when id = '00000000-0000-0000-0001-000000000007' then interval '35 days'   -- Tuan: missed
        when employer_id = e2 then interval '7 days'
        else interval '9 days' end
    from workers where id <> linh
    returning id, worker_id, created_at
  )
  insert into checkin_answers (checkin_id, worker_id, topic, score, visibility, created_at)
  select c.id, c.worker_id, t.topic, 3 + ((right(c.worker_id::text, 2)::int + t.i) % 3), 'group_only', c.created_at
  from c cross join (values ('pay', 0), ('hours', 1), ('housing', 2), ('supervisor', 3)) as t(topic, i);

  -- Budi shares a pay worry with staff only
  update checkin_answers set score = 2, visibility = 'staff', comment = 'The tax line is confusing'
   where worker_id = '00000000-0000-0000-0001-000000000003' and topic = 'pay';
  -- Hoa: low supervisor score, group_only → must NEVER appear with her name
  update checkin_answers set score = 2
   where worker_id = '00000000-0000-0000-0001-000000000008' and topic = 'supervisor';

  -- Linh's previous check-in, 16 days ago (housing 4/5, shared with manager)
  insert into checkins (worker_id, created_at) values (linh, now() - interval '16 days') returning id into v_c;
  insert into checkin_answers (checkin_id, worker_id, topic, score, visibility, created_at) values
    (v_c, linh, 'pay',        3, 'manager',    now() - interval '16 days'),
    (v_c, linh, 'hours',      4, 'staff',      now() - interval '16 days'),
    (v_c, linh, 'housing',    4, 'manager',    now() - interval '16 days'),
    (v_c, linh, 'supervisor', 4, 'group_only', now() - interval '16 days');

  -- Budi asked about income tax this month
  insert into payslip_questions (payslip_id, worker_id, line_key, text)
  select id, worker_id, 'income_tax', 'Why is this taken from my pay?'
  from payslips where worker_id = '00000000-0000-0000-0001-000000000003' and month = m0;
end $$;

-- demo only: lets the app call these. Remove reset_demo's grant before real use.
grant execute on function submit_checkin(uuid, jsonb), mark_done(uuid, text, text, text, text),
  answer_helped(uuid, boolean), team_trends(uuid), reset_demo() to anon, authenticated;

select reset_demo();
