-- ============================================================
-- Rootwa payslip upload migration
-- Run once in Supabase SQL Editor, AFTER supabase/schema.sql
-- and supabase/auth-migration.sql. Safe to run again.
-- Running supabase/schema.sql again drops the tables: rerun both migrations after it.
-- ============================================================

begin;

-- ---------- 1) fields found on real Japanese payslips ----------
alter table payslips
  -- earnings
  add column if not exists position_allowance      int not null default 0,  -- 役職手当
  add column if not exists qualification_allowance int not null default 0,  -- 資格手当
  add column if not exists housing_allowance       int not null default 0,  -- 住居手当
  add column if not exists family_allowance        int not null default 0,  -- 家族手当
  add column if not exists commute_allowance       int not null default 0,  -- 通勤手当
  add column if not exists travel_reimbursement    int not null default 0,  -- 立替交通費
  -- deductions
  add column if not exists child_support           int not null default 0,  -- 子育て支援金
  add column if not exists savings                 int not null default 0,  -- 積立金
  add column if not exists union_fee               int not null default 0,  -- 組合費
  -- adjustments
  add column if not exists year_end_refund         int not null default 0,  -- 年末調整還付 (added to pay)
  add column if not exists year_end_collection     int not null default 0,  -- 年末調整徴収 (taken from pay)
  add column if not exists other_adjustment        int not null default 0,  -- その他調整 (+ or -)
  -- attendance (blank when the payslip does not show it)
  add column if not exists days_worked             numeric,                 -- 出勤日数
  add column if not exists days_absent             numeric,                 -- 欠勤日数
  add column if not exists paid_leave_used         numeric,                 -- 有給日数
  add column if not exists paid_leave_left         numeric,                 -- 有給残日数
  -- from the uploaded document
  add column if not exists pay_date                date,                    -- 支払日
  add column if not exists printed_net_pay         int,                     -- 差引支給額 as printed
  -- totals as printed, kept for checking
  add column if not exists printed_taxable_total    int,                    -- 課税支給額合計
  add column if not exists printed_nontaxable_total int,                    -- 非課税支給額合計
  add column if not exists printed_gross_total      int,                    -- 総支給額
  add column if not exists printed_deductions_total int,                    -- 控除額合計
  add column if not exists printed_adjustment_total int;                    -- その他の合計

-- many payslips show overtime pay without the hours
alter table payslips alter column overtime_hours drop not null;

-- take-home pay is calculated, so it must be rebuilt to include the new fields
alter table payslips drop column if exists net_pay;
alter table payslips add column net_pay int generated always as (
    base_pay + overtime_pay + position_allowance + qualification_allowance
    + housing_allowance + family_allowance + commute_allowance + travel_reimbursement
    - health_insurance - pension - employment_insurance - income_tax - resident_tax
    - dorm_rent - utilities - meals - child_support - savings - union_fee - other
    + year_end_refund - year_end_collection + other_adjustment
  ) stored;

-- ---------- 2) employee number (社員No), used to match a file to a worker ----------
alter table workers add column if not exists employee_code text;
create unique index if not exists workers_employee_code on workers (employer_id, employee_code);

-- demo workers get numbers 1024 (Linh) to 1038; the trigger keeps them after "Reset demo data"
create or replace function set_demo_employee_code() returns trigger
language plpgsql as $$
begin
  if new.employee_code is null and new.id::text like '00000000-0000-0000-0001-%' then
    new.employee_code := (1023 + right(new.id::text, 12)::int)::text;
  end if;
  return new;
end $$;

drop trigger if exists demo_employee_code on workers;
create trigger demo_employee_code before insert on workers
  for each row execute function set_demo_employee_code();

update workers set employee_code = (1023 + right(id::text, 12)::int)::text
  where employee_code is null and id::text like '00000000-0000-0000-0001-%';

-- ---------- 3) who may save payslips ----------
-- staff and admin: any worker. employer: own workers only. workers and logged-out users: never.
drop policy if exists "payslips auth insert" on payslips;
create policy "payslips auth insert" on payslips for insert to authenticated
  with check (
    my_role() in ('staff','admin')
    or (my_role() = 'employer' and worker_id in (select id from workers where employer_id = my_employer_id()))
  );

drop policy if exists "payslips auth update" on payslips;
create policy "payslips auth update" on payslips for update to authenticated
  using (
    my_role() in ('staff','admin')
    or (my_role() = 'employer' and worker_id in (select id from workers where employer_id = my_employer_id()))
  )
  with check (
    my_role() in ('staff','admin')
    or (my_role() = 'employer' and worker_id in (select id from workers where employer_id = my_employer_id()))
  );

grant insert, update on payslips to authenticated;

commit;
