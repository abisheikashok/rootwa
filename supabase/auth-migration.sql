-- ============================================================
-- Rootwa Auth Migration — Supabase Auth + role-based RLS
-- Run this in Supabase SQL Editor (New query → paste → Run)
-- Safe to re-run: uses IF NOT EXISTS / OR REPLACE / DROP IF EXISTS
-- ============================================================

-- ---------- 1) profiles table ----------
create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  role text not null check (role in ('worker','employer','staff','admin')),
  worker_id uuid references workers(id) on delete set null,
  employer_id uuid references employers(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table profiles enable row level security;

-- helper: get role of current user
create or replace function my_role() returns text
language sql security definer set search_path = public as $$
  select role from profiles where user_id = auth.uid()
$$;

-- helper: get worker_id of current user (if worker)
create or replace function my_worker_id() returns uuid
language sql security definer set search_path = public as $$
  select worker_id from profiles where user_id = auth.uid()
$$;

-- helper: get employer_id of current user (if employer)
create or replace function my_employer_id() returns uuid
language sql security definer set search_path = public as $$
  select employer_id from profiles where user_id = auth.uid()
$$;

-- profiles RLS: anyone can read own row; staff/admin can read all; authenticated can insert own row (for signup)
drop policy if exists "profiles own read" on profiles;
create policy "profiles own read" on profiles for select to authenticated
  using (user_id = auth.uid() or my_role() in ('staff','admin'));

drop policy if exists "profiles own insert" on profiles;
create policy "profiles own insert" on profiles for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "profiles own update" on profiles;
create policy "profiles own update" on profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- allow anon to read nothing from profiles
-- (no anon policy = no access)

grant select, insert, update on profiles to authenticated;
grant execute on function my_role() to authenticated, anon;
grant execute on function my_worker_id() to authenticated, anon;
grant execute on function my_employer_id() to authenticated, anon;

-- ---------- 2) Tighten RLS on existing tables ----------
-- Keep demo anon access for backward compat, but add authenticated role-based policies.
-- For a stricter prod setup, drop the "demo read" anon policies after testing.

-- workers: worker sees own row; employer sees own employer's workers; staff/admin see all
drop policy if exists "workers auth read" on workers;
create policy "workers auth read" on workers for select to authenticated
  using (
    -- worker: own row
    id = my_worker_id()
    -- employer: workers of my employer
    or employer_id = my_employer_id()
    -- staff/admin: all
    or my_role() in ('staff','admin')
  );

drop policy if exists "workers auth update" on workers;
create policy "workers auth update" on workers for update to authenticated
  using (id = my_worker_id() or my_role() in ('employer','staff','admin'))
  with check (id = my_worker_id() or my_role() in ('employer','staff','admin'));

-- payslips: worker sees own; employer sees own employer's workers; staff/admin see all
drop policy if exists "payslips auth read" on payslips;
create policy "payslips auth read" on payslips for select to authenticated
  using (
    worker_id = my_worker_id()
    or worker_id in (select id from workers where employer_id = my_employer_id())
    or my_role() in ('staff','admin')
  );

-- payslip_questions: worker sees own; employer/staff see questions for their scope; admin all
drop policy if exists "payslip_questions auth read" on payslip_questions;
create policy "payslip_questions auth read" on payslip_questions for select to authenticated
  using (
    worker_id = my_worker_id()
    or worker_id in (select id from workers where employer_id = my_employer_id())
    or my_role() in ('staff','admin')
  );

drop policy if exists "payslip_questions auth insert" on payslip_questions;
create policy "payslip_questions auth insert" on payslip_questions for insert to authenticated
  with check (worker_id = my_worker_id() or my_role() in ('staff','admin'));

drop policy if exists "payslip_questions auth update" on payslip_questions;
create policy "payslip_questions auth update" on payslip_questions for update to authenticated
  using (
    worker_id = my_worker_id()
    or worker_id in (select id from workers where employer_id = my_employer_id())
    or my_role() in ('staff','admin')
  ) with check (
    worker_id = my_worker_id()
    or worker_id in (select id from workers where employer_id = my_employer_id())
    or my_role() in ('staff','admin')
  );

-- employers / teams: authenticated can read all (needed for names/lookups)
drop policy if exists "employers auth read" on employers;
create policy "employers auth read" on employers for select to authenticated using (true);
drop policy if exists "teams auth read" on teams;
create policy "teams auth read" on teams for select to authenticated using (true);

-- actions: worker sees own; employer sees own employer's workers; staff/admin all
drop policy if exists "actions auth read" on actions;
create policy "actions auth read" on actions for select to authenticated
  using (
    worker_id = my_worker_id()
    or worker_id in (select id from workers where employer_id = my_employer_id())
    or my_role() in ('staff','admin')
  );

-- notifications: worker sees own; staff/admin see all (for debugging), employer sees own employer's workers
drop policy if exists "notifications auth read" on notifications;
create policy "notifications auth read" on notifications for select to authenticated
  using (
    worker_id = my_worker_id()
    or worker_id in (select id from workers where employer_id = my_employer_id())
    or my_role() in ('staff','admin')
  );

drop policy if exists "notifications auth update" on notifications;
create policy "notifications auth update" on notifications for update to authenticated
  using (worker_id = my_worker_id() or my_role() in ('staff','admin'))
  with check (worker_id = my_worker_id() or my_role() in ('staff','admin'));

-- support_records: staff/admin can read all; employer can read own employer's; worker can read own
drop policy if exists "support_records auth read" on support_records;
create policy "support_records auth read" on support_records for select to authenticated
  using (
    worker_id = my_worker_id()
    or worker_id in (select id from workers where employer_id = my_employer_id())
    or my_role() in ('staff','admin')
  );

drop policy if exists "support_records auth insert" on support_records;
create policy "support_records auth insert" on support_records for insert to authenticated
  with check (my_role() in ('staff','admin'));

-- ---------- 3) Views and functions ----------
-- manager_answers / staff_answers / checkin_activity / team_trends are security definer
-- so they keep working regardless of caller's RLS. No change needed.

-- Grant anon/authenticated to keep demo routes working even before login
-- (remove the anon grants in prod if you want strict auth)
grant select on employers, teams, workers, payslips, payslip_questions, actions, notifications, support_records to anon, authenticated;
grant insert on payslip_questions, support_records to anon, authenticated;
grant update on workers, payslip_questions, notifications, support_records to anon, authenticated;

-- profiles already granted above
-- views
grant select on manager_answers, staff_answers, checkin_activity to anon, authenticated;

-- functions
grant execute on function submit_checkin(uuid, jsonb) to anon, authenticated;
grant execute on function mark_done(uuid, text, text, text, text) to anon, authenticated;
grant execute on function answer_helped(uuid, boolean) to anon, authenticated;
grant execute on function team_trends(uuid) to anon, authenticated;
grant execute on function reset_demo() to anon, authenticated;

-- ---------- 4) Optional: restrict reset_demo to admin only ----------
-- Uncomment to enforce on the DB side (recommended for prod):
-- revoke execute on function reset_demo() from anon, authenticated;
-- grant execute on function reset_demo() to authenticated;
-- Then wrap the function body with a role check or add a wrapper.
-- For now we leave it open so the demo reset button keeps working.

