# Rootwa: Day 2 product build plan

> **Live prototype — updated 2026-12-13** · See **§7.3 Implemented structure** for what ships, **§7.4 Auth** for logins, **docs/AUTH_SETUP.md** for Supabase steps, **§5.6 Payslip upload** and **§5.7 Check-in reminders** for the newest features, and **§12 Demo with logins** for the current demo script. The original Day-2 plan below is preserved as the spec.

> **NextGen Hackacase 2026 · Case 01 "Beyond Borders" · Day 2 product hackathon (1 day)**

> This README is the full plan for the prototype: what we build, the business rules, the stack, the complete Supabase setup (tables, security, demo data), the screens, the demo script and the schedule.
> Case data are fictional. Every price and projection is an assumption built from the case benchmarks. Legal points marked **(to verify)** are not in the case and must be checked with a scrivener or lawyer.

**Contents**
1. What Rootwa is · 2. Day 2 goal · 3. Users · 4. Features · 5. Business rules · 6. Tech stack · 7. Project setup (incl. implemented structure + auth) · 8. Supabase setup (full SQL + auth migration) · 9. How the app uses Supabase · 10. Screens · 11. Demo data · 12. Demo script (with logins) · 13. Definition of done · 14. Metrics · 15. Risks · 16. Team split and schedule · 17. Troubleshooting · 18. After the hackathon · 19. Legal (to verify)

---

## 1. What Rootwa is

**One line:** Rootwa runs the legally required support for foreign SSW workers at small employers and uses it to keep those workers through their first year.

**Core insight:** problems don’t make workers quit; unheard problems do. Rootwa gives workers a safe channel and gives employers one clear action at a time.

| Evidence | Number | Source |
|---|---|---|
| Foreign hires who leave small employers in year one | 35% | Survey A, employers of foreigners (n=168) |
| Cost to replace one foreign worker | ¥0.6–1.2m | Employer estimate, case p. 5 |
| Top recorded exit reasons | Pay or overtime 29%, housing 17%, miscommunication 16% | Tokiwa’s foreign placements, case p. 5 (not SSW-only) |
| Who handles retention after hiring | “Rarely anyone” | Exh. 6 |
| Employers satisfied with their current support provider | 21% | Survey A |
| SSW workers and interns uneasy sharing ID with an unfamiliar platform | 57% | Survey B (n=120) |
| SSW workers and interns who would change employer within two years for higher pay | 73% | Survey B (n=120) |
| Admin hours per foreign worker per month (manufacturing / care) | 6.5 / 8.0 | Survey A |

**Business model (assumptions):**

| Plan | Who pays | Price |
|---|---|---|
| Managed support + retention | SSW employer | ¥24,000 per worker per month |
| Software only | Employer with qualified in-house support staff | ¥3,000 per worker per month |
| Platform licence (Phase 2) | Other support organizations | ¥1,500 per worker per month |
| Campus licence (Phase 2) | Schools | ¥35,000 per campus per month |

**Workers always pay ¥0.**

---

## 2. Day 2 goal

The case asks for a **functional prototype**: a clear customer problem, real working functionality and a main user journey tied to the business model. Static mock-ups are not enough. Simulated data and mock integrations are fine.

**We build one complete loop, end to end:**

```
 (1) Payslip explained      (2) Check-in flags        (3) At-risk list:          (4) "Mark done"
     in her language   ──►      an issue         ──►      one action + cost  ──►     tells the worker
          ▲                                                                                │
          └──────────────── she keeps answering, so the next warning is sharper ◄──────────┘
```

If the judges can watch one worker’s problem travel through all four steps live, Day 2 is a success.

---

## 3. Users and roles

| Role | Device | What they need | Pays? |
|---|---|---|---|
| **Worker** (SSW, e.g. Vietnamese, Indonesian, Nepali) | Phone (mobile web) | Understand pay, raise problems safely, see that someone acted | ¥0, always |
| **Employer manager** (owner or plant manager of a small firm) | Laptop | A short list of who is at risk and what to do; paperwork done | Yes |
| **Support staff member** (Rootwa’s qualified staff, managed plan) | Laptop | Issues workers shared with staff, payslip questions, records to file | Internal |
| **Admin** (demo only) | Laptop | Reset the demo data | Internal |

For the live prototype there are **real logins** via Supabase Auth (email + password). Roles are `worker` / `employer` / `staff` / `admin` stored in `profiles` (see §7.4 + `docs/AUTH_SETUP.md`). There is also a demo role switcher on `/` when not logged in; after login the home page routes you to your dashboard.

---

## 4. Features (MVP for Day 2)

### 4.1 Worker app (free, own language)

| Feature | What it does | Why (evidence) |
|---|---|---|
| **Language picker** | Vietnamese, Indonesian, Nepali, English, Japanese, used on the payslip, check-in and updates tabs, including the check-in’s “Who can see this?”; employer side in Japanese/English | 61% of employers of foreigners have Japanese-only materials (Exh. 6) |
| **Payslip explainer** | This month’s payslip line by line in her language: base pay, overtime hours and pay, each deduction, net pay. Lines that changed are highlighted. Earlier months can be opened with arrows or a month list | Pay or overtime: 29% of recorded exits |
| **“Ask about this line”** | Tap a line to send a question to support staff | Confusion becomes a signal, not a resignation |
| **Check-in (every two weeks)** | 4 questions, about 2 minutes: pay, hours, housing, supervisor. 1–5 face scale and an optional comment | Housing 17%, miscommunication 16% |
| **Visibility choice per answer** | **Only the group trend** · **Support staff** · **My manager** | Honest answers need trust |
| **“What happened” feed** | Shows when someone marked her issue done, with their note | She sees that speaking up works |
| **“Did this help?”** | After an issue is marked done, her next check-in asks yes/no | Measures whether actions work |
| **No ID upload** | The app never asks for a passport or residence card | 57% uneasy sharing ID; APPI (case p. 7) |

### 4.2 Employer dashboard

| Feature | What it does |
|---|---|
| **At-risk list** | Workers sorted by risk (**High / Medium / Low**, as text plus colour). Each row: name, reasons, issue type, **one suggested action**, **replacement cost at risk ¥0.6–1.2m**, Mark done button |
| **Mark done** | One-line note; the worker is notified in her language |
| **Visa-expiry reminders** | Workers whose permitted stay ends within 90 / 60 / 30 days (date only, no card image) |
| **Team trends** | Average scores by topic, **only for groups of 5+ workers** |
| **Hours saved** | Support records generated × 45 minutes (assumption) |
| **Payslip upload** | Drop in PDF or image payslips, check what the AI read, save. Own workers only (§5.6) |
| **Comment translation** | Shared comments are shown as written, with a machine translation. Screens in Japanese or English |

### 4.3 Support staff console

| Feature | What it does |
|---|---|
| **Shared issues inbox** | Answers workers shared with staff (or with manager), plus payslip questions |
| **Staff risk list** | Same scoring as the employer list, but also counts answers shared only with staff |
| **Support record** | One printable page per worker per period (check-ins, actions, visa date); saved as PDF via the browser. Format **to verify** |
| **Payslip upload** | Same as the employer’s, for any worker |
| **Comment translation** | Comments and payslip questions, in Japanese or English. Questions show which payslip month they are about |

### 4.4 Not in Day 2
LINE integration (use a web link) · real payroll connectors · platform licensing (Phase 2) · campus module (Phase 2) · placement or job listings (needs a licence; never in Phase 1) · any worker payment (never).

---

## 5. Business rules (implement exactly)

### 5.1 Privacy and visibility
1. The worker app **never** asks for or stores ID images. We store only `visa_expiry_date`, entered by the employer.
2. Each answer has `visibility`: `group_only` · `staff` · `manager`. Default `staff`.
3. `group_only` answers are **never** shown with a name and never create a named flag. They only count toward team trends. **Enforced in the database:** nobody can read the answers table directly (section 8).
4. The **manager** sees only `manager` answers. **Staff** see `staff` and `manager` answers.
5. Team trends are shown only when the group has **at least 5 workers** who answered in the last 6 weeks; otherwise “Not enough workers to show a trend privately”. **Enforced in the database** by the `team_trends` function.
6. If a worker scores 1–2 with `group_only`, the app asks gently: “Would you like support staff to help? Only they will see it.”

### 5.2 Payslip explainer (rules, no AI for numbers)
- Always shown: `base_pay`, `overtime_pay` (with `overtime_hours` when known), `health_insurance`, `pension`, `employment_insurance`, `income_tax`, `resident_tax`, `dorm_rent`, `utilities`, `meals`, `other`, `net_pay`.
- Shown only when this month or the compared month has an amount: `position_allowance`, `qualification_allowance`, `housing_allowance`, `family_allowance`, `commute_allowance`, `travel_reimbursement`, `child_support`, `savings`, `union_fee`, `year_end_refund`, `year_end_collection`, `other_adjustment`.
- Each payslip is compared with the one saved before it. The screen says “Last month” only when that is the calendar month before; otherwise it names the month.
- Each line has a fixed plain-language sentence per language, from `lib/i18n/<lang>.json`.
- **Highlights:**
  - Net pay changed by more than 10% vs last month → banner “Your pay changed. Here is why.”
  - Any line changed by more than 10% → highlight it and show the difference in yen.
  - `overtime_pay` differs from `overtime_hours × hourly_rate × OVERTIME_PREMIUM` by more than ¥500 → “Overtime looks different from expected. Ask about it.” Skipped when the payslip does not show overtime hours. (`OVERTIME_PREMIUM = 1.25` is a setting; legal rate **to verify**.)
- Every payslip screen shows **“Explanation, not legal advice.”**
- Explanations, flags, scores and suggested actions come from fixed rules, not AI. AI is used in two places. Payslip upload (`/staff/payslips`, `/employer/[id]/payslips`) reads PDF or image payslips into a form that a person checks before saving. Translation: employer and staff screens show each shared comment or payslip question as written, with a machine translation (aiand.com, `app/api/translate`) underneath. `group_only` comments are never sent.

### 5.3 Risk scoring (deterministic, explainable)
Signals from the last 6 weeks. The **employer list** uses only `manager` answers plus employer-held data; the **staff list** also uses `staff` answers and payslip questions.

| Signal | Points | Issue type | Employer list | Staff list |
|---|---|---|---|---|
| Visible answer scored 1–2 | +3 per topic | that topic | ✓ | ✓ |
| Visible answer dropped by 2+ since the previous one on that topic | +2 | that topic | ✓ | ✓ |
| Net pay dropped more than 10% vs last month | +2 | pay | ✓ | ✓ |
| Overtime pay mismatch (needs overtime hours) | +2 | pay | ✓ | ✓ |
| Overtime hours up more than 30% vs last month | +1 | hours | ✓ | ✓ |
| No check-in for 28+ days | +2 | missed | ✓ | ✓ |
| Visa expiry within 60 days, renewal not started | +2 | visa | ✓ | ✓ |
| Payslip question sent (open) | +1 each, max +3 | pay | – | ✓ |

**Level:** 0–2 Low · 3–5 Medium · 6+ High. The UI always lists the reasons (“Housing 2/5, shared with you · Net pay −14.7%”).
**After Mark done:** signals of the same issue type that existed before the action’s `done_at` stop counting (check-in answers, payslip changes, visa reminder, missed check-in), so the flag clears until a new signal arrives. A newer answer or payslip raises it again; a missed check-in returns after 28 days. The visa date stays on the Visa tab. Open payslip questions are cleared only by a support staff action.

### 5.4 One suggested action
Use the issue type with the most points:

| Issue type | Suggested action |
|---|---|
| pay | “Sit down for 10 minutes and walk through this month’s payslip together.” |
| housing | “Visit the dorm this week and fix the item raised.” |
| supervisor | “Have a short one-to-one with a bilingual colleague or support staff.” |
| hours | “Review next month’s shift plan with the worker.” |
| missed | “Ask support staff to check in personally.” |
| visa | “Start the renewal paperwork with the support staff member.” |

Every row also shows **replacement cost at risk: ¥0.6–1.2m** (employer estimate, case p. 5).

### 5.5 Hard rules from the case
Workers and students never pay. No placement in Phase 1. Nothing depends on a partner’s funding, exclusivity or guaranteed purchases.

### 5.6 Payslip upload (staff and employers, never workers)
1. Open **Upload payslips** on the employer or staff screen (`/employer/[id]/payslips`, `/staff/payslips`).
2. Add PDF, PNG, JPEG or WebP files. Each PDF page is read as one payslip (first 20 pages).
3. The AI (aiand.com, `app/api/parse-payslip`) reads each page into a form. Images are resized in the browser; a PDF’s text is sent along with its page image. The app does not store the files.
4. The worker is matched by employee number (社員No). Demo workers are 1024 (Linh) to 1038.
5. A person checks every field: 支給, 控除, その他, 勤怠, pay date, pay month and take-home pay.
6. If the lines do not add up to the printed take-home pay or to a printed total, the screen turns red and saving needs an extra tick.
7. Saving replaces any payslip already stored for that worker and month. The worker sees it straight away.

**Use sample payslip** loads Linh’s two fictional payslips (last month and this month) without the AI. Saving still needs a connection. The same two files are in `testdata/`, dated November and December 2026.

Do not upload ID documents. Use fictional data only (see §8.2).

### 5.7 Check-in reminders (simulated)
No real messages are sent. **Check-in reminders** on `/admin` previews what a worker would see on their phone when the two-week check-in is due:
- **Send reminders now** creates the messages for the demo.
- The phone shows one worker’s messages in order, in their language; a dropdown switches workers. Linh is shown first if they have messages.
- Up to three messages per check-in, each with a **Start check-in** button that opens the worker’s check-in tab.
- **Reset demo data** clears the messages, so send them again after a reset.

---

## 6. Tech stack (chosen for a 1-day build)

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** | Worker app, dashboards and server code in one project |
| Database | **Supabase (Postgres + Data API + RLS)** | No backend to write; privacy rules enforced in the database |
| Styling | **Tailwind CSS + shadcn/ui** | Professional components fast. Rootwa orange `#FF810F`, cream `#FFFAF2`, Oswald headings |
| Languages | **JSON file per language** (`en`, `vi`, `id`, `ne`, `ja`) | Payslip text is fixed wording; no i18n library |
| PDF | **Print page + browser “Save as PDF”** | No PDF library |
| Deploy | **Vercel** | Live link for judges in minutes |

Not used: Prisma (Supabase does that job), a separate backend, native mobile apps. The only AI API is aiand.com, for payslip reading and comment translation.

---

## 7. Project setup

### 7.1 Create the app
To run this repository, use `npm install` then `npm run dev`. The commands below are how it was first created.

```bash
npx create-next-app@latest rootwa-app --ts --tailwind --app --eslint --use-npm
cd rootwa-app
npm install @supabase/supabase-js
npm install pdfjs-dist                 # reads PDF payslips in the browser
npx shadcn@latest init
npx shadcn@latest add button card badge table tabs dialog textarea select
```

### 7.2 Environment file `rootwa-app/.env.local`
```bash
NEXT_PUBLIC_SUPABASE_URL=https://mwcrahwayrgrtuujwlnr.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_Ao-oG_KQa8nvggYvPeeI3Q_1geng6lr
```
- Payslip reading and comment translation need `AI_API_KEY` (from aiand.com). It is a secret: no `NEXT_PUBLIC_` prefix, never in git, and add it on Vercel too.
- The **publishable key** is designed to sit in browser code; RLS protects the data.
- **Never** put the **secret / service-role key** or the database password in the code, in this README or in chat. The app does not need them.
- `.env.local` is already in `.gitignore`. On Vercel, add the same variables under **Project → Settings → Environment Variables**.

### 7.3 Implemented folder structure (ships)

```
rootwa/
├─ .env.local                  ← Supabase env (gitignored)
├─ middleware.ts               ← protects /worker, /employer, /staff, /admin → /auth/login
├─ supabase/
│  ├─ (schema SQL)             ← kept in §8.3 of this README
│  ├─ auth-migration.sql       ← profiles + role-based RLS (see §8.5)
│  └─ payslip-upload-migration.sql ← extra payslip fields, employee numbers (see §8.5)
├─ testdata/                   ← two fictional sample payslips
├─ docs/
│  └─ AUTH_SETUP.md            ← step-by-step Supabase Auth setup
├─ lib/
│  ├─ supabase.ts              ← browser client (cookie-based via @supabase/ssr)
│  ├─ supabase-server.ts       ← server client (cookies)
│  ├─ auth.ts                  ← getProfile(), signOut(), homeForRole()
│  ├─ role-guard.ts            ← guardRole() — enforces role + own-id checks
│  ├─ payslip.ts               ← explain + highlight rules (5.2)
│  ├─ payslip-fields.ts        ← payslip items, totals, AI instructions (5.6)
│  ├─ file-pages.ts            ← PDF/image → page images, in the browser
│  ├─ sample-payslips.ts       ← figures behind “Use sample payslip”
│  ├─ console-i18n.ts          ← Japanese/English for employer and staff screens
│  ├─ risk.ts                  ← scoring (5.3) + suggested action (5.4)
│  ├─ config.ts                ← OVERTIME_PREMIUM, thresholds, demo ids
│  ├─ i18n.ts                  ← t(lang, key, vars?)
│  └─ i18n/en.json vi.json id.json ne.json ja.json
├─ components/
│  ├─ PayslipUpload.tsx        ← upload and review screen
│  ├─ TranslatedComment.tsx    ← comment with machine translation
│  └─ NudgeInbox.tsx           ← phone preview of check-in reminders (admin, §5.7)
└─ app/
   ├─ api/parse-payslip/route.ts ← AI reads one payslip page
   ├─ api/translate/route.ts     ← AI translates one comment or question
   ├─ layout.tsx               ← Oswald header + AuthHeader (email/role + Log out)
   ├─ page.tsx                 ← role switcher (anon) / role banner + auto-redirect (authed)
   ├─ auth/login/page.tsx      ← login form (email + password, ?next= aware)
   ├─ auth/signup/page.tsx     ← signup + profile creation
   ├─ employer/[id]/payslips/page.tsx, staff/payslips/page.tsx ← payslip upload
   ├─ worker/[id]/page.tsx + client.tsx  ← Payslip · Check-in · What happened (role-guarded)
   ├─ employer/[id]/page.tsx + client.tsx← At-risk · Visa · Team trends (role-guarded)
   ├─ staff/page.tsx + client.tsx        ← Inbox · Risk list (role-guarded)
   ├─ staff/record/[workerId]/page.tsx + client.tsx ← printable support record
   ├─ admin/page.tsx           ← Reset demo + check-in reminders (admin-guarded)
   └─ error.tsx / worker/[id]/error.tsx  ← error boundaries
```

### 7.4 Auth (logins)

Roles: `worker` (sees own `/worker/[worker_id]`), `employer` (sees own `/employer/[employer_id]` + `manager_answers`), `staff` (sees `/staff` + `staff_answers` + all questions), `admin` (sees `/admin` + full access). `group_only` never shows a name — enforced by DB views + no direct read on `checkins`/`checkin_answers`.

Auth is via Supabase Auth (email + password, `@supabase/ssr` cookie session). `profiles` links `auth.users.id` → `role` + `worker_id`/`employer_id`. See `supabase/auth-migration.sql` and `docs/AUTH_SETUP.md` for the full Supabase steps (Auth Providers → disable Confirm email → run SQL → create 4 demo users → add 3 `profiles` rows).

Common issues: “No profile found” after login = add the `profiles` row for that user’s UID; `“linh@demo.local” is invalid` = use `linh.demo@gmail.com` or disable email confirmation; repeated `profiles` insert RLS error = create the profile manually in Table Editor while `Confirm email` is ON.

### 7.5 `lib/supabase.ts`
```ts
import { createBrowserClient } from "@supabase/ssr";

export const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);
```

### 7.6 `lib/config.ts`
```ts
export const OVERTIME_PREMIUM = 1.25;        // to verify
export const PAY_CHANGE_ALERT = 0.10;        // 10%
export const MIN_GROUP_SIZE = 5;             // also enforced in SQL
export const MISSED_CHECKIN_DAYS = 28;
export const VISA_WARN_DAYS = [90, 60, 30];
export const MINUTES_SAVED_PER_RECORD = 45;  // assumption
export const DEMO = {
  employer: "00000000-0000-0000-0000-0000000000e1",
  careHome: "00000000-0000-0000-0000-0000000000e2",
  linh:     "00000000-0000-0000-0001-000000000001",
};
```

---

## 8. Supabase setup

### 8.1 Project settings (already chosen)
- ✅ Enable Data API
- ✅ Grant API access to new tables automatically
- ✅ Enable RLS on new tables automatically

### 8.2 How security works in this demo
- **RLS is on for every table.** A table returns nothing unless a policy allows it.
- Ordinary reference data (employers, teams, workers, payslips) is readable by the demo user (`anon`).
- **Check-in answers cannot be read directly by anyone.** They go in only through the `submit_checkin` function, and come out only through:
  - `manager_answers` view: `manager` answers only
  - `staff_answers` view: `staff` + `manager` answers
  - `team_trends()` function: averages, only for groups of 5+
- So `group_only` answers can **never** be read with a name, even by someone calling the API directly.
- The views and functions run with the owner’s rights (`security definer`) so they can read the locked table. Supabase’s Security Advisor will warn about this; it is intentional here.
- Without logins, the manager/staff split is enforced by the screens, not the database. Section 18 shows the policies to add with Supabase Auth.
- **Known gap:** even with logins, ordinary tables such as `payslips` can still be read without logging in, by anyone who has the publishable key. Fine for fictional demo data; restrict these reads before any real payslip is saved.

### 8.3 Full SQL: `supabase/schema.sql`
Open **Supabase → SQL Editor → New query**, paste everything below, click **Run**. It is safe to run again: it drops and rebuilds everything and reloads the demo data.

```sql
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
```

### 8.4 Check that it worked
Run these in the SQL Editor:
```sql
select display_name, visa_expiry_date - current_date as visa_days from workers order by 2;   -- 15 rows
select * from team_trends('00000000-0000-0000-0000-0000000000e1');  -- Line A, Line B, Whole company
select * from team_trends('00000000-0000-0000-0000-0000000000e2');  -- 0 rows (only 3 workers)
select * from manager_answers;  -- only Linh's 'manager' answers
```
Then confirm the lock: `checkin_answers` has rows in the **Table Editor**, but `supabase.from("checkin_answers").select()` from the app returns `[]`.

---

### 8.5 Auth migration: `supabase/auth-migration.sql`
Run this after §8.3 to add the `profiles` table and role-based policies. Follow `docs/AUTH_SETUP.md` step by step. Running §8.3 again drops and rebuilds the tables, so run the auth migration again afterwards.

Then run `supabase/payslip-upload-migration.sql`, which adds the extra payslip fields, employee numbers and permission to save payslips. It is safe to run again, and must be run again whenever this file changes or §8.3 is rerun.

Then run `supabase/reset-demo-migration.sql`. It changes **Reset demo data** to keep companies, teams, workers and logins, clear all activity, and reload the sample history without Linh’s payslips (they are uploaded during the demo). Only admins can run it from the app. Rerun it after §8.3.

The check-in reminder preview on `/admin` needs a `reminders` table and a `send_due_reminders` function. Their SQL is not in this repository yet.

---

## 9. How the app uses Supabase

| Screen action | Call |
|---|---|
| Load worker | `supabase.from("workers").select("*, teams(name), employers(name)").eq("id", id).single()` |
| Payslips (all months, newest first) | `supabase.from("payslips").select("*").eq("worker_id", id).order("month", { ascending: false })` |
| Read an uploaded page | `POST /api/parse-payslip` with `{ image, text }` (logged-in staff, admin or employer) |
| Save a checked payslip | `supabase.from("payslips").upsert(row, { onConflict: "worker_id,month" })` (`net_pay` is calculated by the database) |
| Translate a comment | `POST /api/translate` |
| Ask about a line | `supabase.from("payslip_questions").insert({ payslip_id, worker_id, line_key, text })` |
| Submit check-in | `supabase.rpc("submit_checkin", { p_worker: id, p_answers: [{ topic, score, comment, visibility }] })` |
| Worker feed | `supabase.from("notifications").select("*").eq("worker_id", id).order("created_at", { ascending: false })` |
| “Did this help?” | `supabase.rpc("answer_helped", { p_action, p_helped })` |
| Send reminders (demo) | `supabase.rpc("send_due_reminders", { p_demo: true })` |
| Reminder preview | `supabase.from("reminders").select("id, seq, sent_at, workers(id, display_name, language)")` |
| Change language | `supabase.from("workers").update({ language }).eq("id", id)` |
| Employer workers | `supabase.from("workers").select("*").eq("employer_id", eid)` |
| Employer answers | `supabase.from("manager_answers").select("*").eq("employer_id", eid)` |
| Staff answers | `supabase.from("staff_answers").select("*")` |
| Last check-in | `supabase.from("checkin_activity").select("*")` |
| Past actions | `supabase.from("actions").select("*")` |
| Mark done | `supabase.rpc("mark_done", { p_worker, p_issue, p_suggested, p_note, p_by: "Manager" })` |
| Team trends | `supabase.rpc("team_trends", { p_employer: eid })` (empty = show privacy message) |
| Support record | read the above for one worker, then `supabase.from("support_records").insert({ worker_id, period, created_by })` and `window.print()` |
| Reset demo | `supabase.rpc("reset_demo")` |

**Live updates (nice to have):** in **Database → Publications**, add `notifications` to `supabase_realtime`. Then Linh’s phone updates the moment the manager clicks Mark done:
```ts
supabase.channel("feed")
  .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications",
       filter: `worker_id=eq.${id}` }, () => reloadFeed())
  .subscribe();
```
Fallback: refresh every 3 seconds.

### 9.1 `lib/risk.ts` (core logic)
The original sketch. The file in `lib/` is current and follows §5.3.
```ts
import { OVERTIME_PREMIUM, PAY_CHANGE_ALERT, MISSED_CHECKIN_DAYS } from "./config";

export type Issue = "pay" | "hours" | "housing" | "supervisor" | "missed" | "visa";
type Answer = { topic: Issue; score: number; created_at: string; comment?: string | null };
type Payslip = { overtime_hours: number; overtime_pay: number; net_pay: number };
type Action = { issue_type: Issue; done_at: string };

export const ACTION_TEXT: Record<Issue, string> = {
  pay: "Sit down for 10 minutes and walk through this month’s payslip together.",
  housing: "Visit the dorm this week and fix the item raised.",
  supervisor: "Have a short one-to-one with a bilingual colleague or support staff.",
  hours: "Review next month’s shift plan with the worker.",
  missed: "Ask support staff to check in personally.",
  visa: "Start the renewal paperwork with the support staff member.",
};

export function scoreWorker(p: {
  answers: Answer[];               // manager_answers (employer) or staff_answers (staff)
  thisMonth?: Payslip; lastMonth?: Payslip; hourlyRate: number;
  lastCheckinAt?: string; visaExpiry?: string; renewalStarted: boolean;
  actions: Action[]; openQuestions?: number;   // questions only on the staff list
}) {
  const sixWeeksAgo = Date.now() - 42 * 864e5;
  const doneAfter = (issue: Issue, at: string) =>
    p.actions.some(a => a.issue_type === issue && new Date(a.done_at) > new Date(at));
  const pts: Record<string, number> = {};
  const reasons: string[] = [];
  const add = (issue: Issue, n: number, why: string) => { pts[issue] = (pts[issue] ?? 0) + n; reasons.push(why); };

  // answers: latest and previous per topic
  const byTopic: Record<string, Answer[]> = {};
  p.answers.filter(a => +new Date(a.created_at) > sixWeeksAgo)
    .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
    .forEach(a => (byTopic[a.topic] ??= []).push(a));
  for (const [topic, list] of Object.entries(byTopic)) {
    const [latest, prev] = list;
    if (doneAfter(topic as Issue, latest.created_at)) continue;
    if (latest.score <= 2) add(topic as Issue, 3, `${topic} ${latest.score}/5`);
    if (prev && prev.score - latest.score >= 2) add(topic as Issue, 2, `${topic} dropped ${prev.score}→${latest.score}`);
  }

  // payroll
  const t = p.thisMonth, l = p.lastMonth;
  if (t && l && (l.net_pay - t.net_pay) / l.net_pay > PAY_CHANGE_ALERT)
    add("pay", 2, `Net pay −${(((l.net_pay - t.net_pay) / l.net_pay) * 100).toFixed(1)}%`);
  if (t && Math.abs(t.overtime_pay - t.overtime_hours * p.hourlyRate * OVERTIME_PREMIUM) > 500)
    add("pay", 2, "Overtime pay differs from expected");
  if (t && l && l.overtime_hours > 0 && (t.overtime_hours - l.overtime_hours) / l.overtime_hours > 0.3)
    add("hours", 1, `Overtime up ${Math.round(((t.overtime_hours - l.overtime_hours) / l.overtime_hours) * 100)}%`);

  // engagement and visa
  if (!p.lastCheckinAt || Date.now() - +new Date(p.lastCheckinAt) > MISSED_CHECKIN_DAYS * 864e5)
    add("missed", 2, "No check-in for 4+ weeks");
  if (p.visaExpiry && !p.renewalStarted) {
    const days = Math.ceil((+new Date(p.visaExpiry) - Date.now()) / 864e5);
    if (days <= 60) add("visa", 2, `Visa ends in ${days} days`);
  }
  if (p.openQuestions) add("pay", Math.min(p.openQuestions, 3), `${p.openQuestions} payslip question(s)`);

  const points = Object.values(pts).reduce((s, n) => s + n, 0);
  const issue = (Object.entries(pts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null) as Issue | null;
  const level = points >= 6 ? "High" : points >= 3 ? "Medium" : "Low";
  return { points, level, reasons, issue, action: issue ? ACTION_TEXT[issue] : null };
}
```

### 9.2 `lib/i18n/en.json` (structure; copy for `vi`, `id`, `ne`, `ja`)
An excerpt of the original sketch. The files in `lib/i18n/` are current.
```json
{
  "payslip": {
    "title": "My payslip",
    "changed": "Your pay changed. Here is why.",
    "notAdvice": "Explanation, not legal advice.",
    "ask": "Ask about this line",
    "otMismatch": "Overtime looks different from expected. Ask about it.",
    "lines": {
      "base_pay": "Base pay: your normal monthly pay.",
      "overtime_pay": "Overtime: extra pay for hours beyond your normal hours.",
      "health_insurance": "Health insurance: pays most of your doctor and hospital costs.",
      "pension": "Pension: money for retirement. You may get some back when you leave Japan.",
      "employment_insurance": "Employment insurance: support if you lose your job.",
      "income_tax": "Income tax: tax to the national government on this month’s pay.",
      "resident_tax": "Resident tax: tax to your city, based on last year’s income.",
      "dorm_rent": "Dorm rent: money for your room, taken from your pay.",
      "utilities": "Utilities: electricity, gas and water for your room.",
      "meals": "Meals: food provided by the company.",
      "other": "Other deductions: ask support staff what this is.",
      "net_pay": "Take-home pay: the money paid into your bank account."
    }
  },
  "checkin": {
    "title": "Two-minute check-in",
    "topics": { "pay": "My pay", "hours": "My working hours", "housing": "My housing", "supervisor": "My supervisor" },
    "visibility": { "group_only": "Only the group trend", "staff": "Support staff", "manager": "My manager" },
    "offerHelp": "Would you like support staff to help? Only they will see it.",
    "helped": "Did this help?",
    "thanks": "Thank you. Your answers help keep your workplace good."
  },
  "feed": {
    "title": "What happened",
    "actionDone": "Your {issue} feedback was acted on: “{note}”"
  },
  "common": { "free": "Free. No ID needed.", "send": "Send", "yes": "Yes", "no": "No" }
}
```
Pension-refund and tax wording is general (**to verify**). Vietnamese, Indonesian and Nepali translations must be checked by a native speaker before the demo.

---

## 10. Screens

| # | Route | Role | Key elements | Data |
|---|---|---|---|---|
| H | `/` | All | Role switcher when logged out; role card and redirect when logged in | – |
| W1 | `/worker/[id]` · header | Worker | Language picker; “Free. No ID needed.” | workers |
| W2 | Payslip tab | Worker | Month arrows and list, change banner, line-by-line text, changed lines highlighted with ±¥, “Ask about this line”, “Explanation, not legal advice” | payslips, payslip_questions |
| W3 | Check-in tab | Worker | 4 topics × 5 faces, comment, visibility toggle per answer, help offer for low group-only scores, “Did this help?” | rpc submit_checkin, actions |
| W4 | What happened tab | Worker | Notifications in her language | notifications |
| E1 | `/employer/[id]` · At-risk | Manager | Rows sorted by points: level text + colour, reasons, one action, ¥0.6–1.2m, Mark done dialog | workers, payslips, manager_answers, checkin_activity, actions |
| E2 | Visa tab | Manager | 90/60/30-day list | workers |
| E3 | Team trends tab | Manager | Topic averages per team; privacy message when empty | rpc team_trends |
| S1 | `/staff` | Staff | Inbox (staff_answers + open questions), staff risk list, “Answer” and “Mark done” | staff_answers, payslip_questions |
| S2 | `/staff/record/[workerId]` | Staff | Printable support record + Print button | several |
| U1 | `/employer/[id]/payslips`, `/staff/payslips` | Manager, Staff | File drop, sample button, review form, total checks, confirm and save | workers, payslips |
| A1 | `/admin` | Admin | “Reset demo data”; check-in reminders shown as a phone conversation | rpc reset_demo, send_due_reminders |

**Design:** worker screens are mobile-first (large tap targets, one question per card); employer and staff screens are desktop. Never use colour alone: every risk badge says High / Medium / Low.

---

## 11. Demo data (all fictional)
Loaded when §8.3 is run, and reloaded by **Reset demo data**, with one difference: after a reset Linh has no payslips until they are uploaded.
A reset also clears payslips added by upload, questions asked and check-ins made during a demo, Mark done actions, notifications, support records and reminders. It needs `supabase/reset-demo-migration.sql` (§8.5).

| Who | Situation | What it demonstrates |
|---|---|---|
| **Linh** (Vietnamese, Line A) | Net pay ¥168,800 → ¥144,050 (−14.7%): dorm rent +¥8,000, utilities +¥3,000, overtime 20h → 10h. Visa ends in 55 days. Last check-in: housing 4/5 shared with manager | The hero journey. **Medium (4 points) before the demo → High (9 points) after her check-in** |
| Budi (Indonesian) | Pay 2/5 shared with **staff only**; asked about income tax | Shows in the staff inbox, **not** on the employer list |
| Hoa (Vietnamese, Line B) | Supervisor 2/5, **group_only** | Lowers the Line B trend, but her name never appears anywhere |
| Ram (Nepali) | Overtime paid without premium | Overtime mismatch flag (Low) |
| Siti (Indonesian) | Overtime +47%, visa in 40 days | Medium |
| Tuan (Vietnamese) | Last check-in 35 days ago | “No check-in for 4+ weeks” (Low) |
| Demo Care Home | 3 workers; Lan’s visa ends in 45 days | **Team trends hidden** (fewer than 5); visa reminder |

Linh’s points after the live check-in (housing 2/5 shared with manager): housing 2/5 (+3) · housing dropped 4→2 (+2) · net pay −14.7% (+2) · visa in 55 days (+2) = **9, High**. Suggested action: “Visit the dorm this week and fix the item raised.”

---

## 12. The 3-minute demo script

Before going on stage: **Admin → Reset demo data**. Open two windows side by side: Linh’s phone view and the Demo Precision manager view.

1. **Manager view (logged in as `manager@demo.local`), quickly:** Linh is **Low**: only the visa ending soon.
2. **Staff (logged in as `staff@demo.local`):** **Upload payslips**, drop in the two files from `testdata/`, confirm both are green and save. Linh becomes **Medium** (net pay −14.7%, visa). If the AI or Wi-Fi is slow, use **Use sample payslip**.
3. **Linh’s phone (logged in as `linh@demo.local`, Vietnamese):** open the payslip. Banner “Your pay changed. Here is why.” Take-home pay ¥162,338 → ¥138,451, overtime pay ¥50,000 → ¥27,500, explained in Vietnamese. Tap **Ask about this line** on overtime.
4. **Check-in:** housing 2/5, comment “10 people share one kitchen”, visibility **My manager**. Supervisor answer: **Only the group trend**. Submit.
5. **Manager view refreshes:** Linh is now **High**. Reasons: housing 2/5, dropped 4→2, net pay −14.7%, visa. One action: “Visit the dorm this week and fix the item raised.” Replacement cost at risk ¥0.6–1.2m. Point out that her supervisor answer is **not visible**.
6. **Mark done:** note “Second kitchen ordered; visit Friday.”
7. **Linh’s phone:** the notification appears in Vietnamese. Her next check-in will ask “Did this help?”
8. **Staff console:** Linh’s overtime question and Budi’s tax question are in the inbox. Open Linh’s **support record** and click Print.
9. **Privacy proof:** Demo Care Home → Team trends shows “Not enough workers to show a trend privately.”

**Optional:** as admin, press **Send reminders now** to show the message Linh would get on their phone every two weeks.

**Closing line:** “She got confused, we explained. She had a problem, she told us safely. The boss got one clear action, fixed it, and she saw it. That is how Rootwa keeps workers.”

**Backup:** record a 2-minute screen video of this script the evening before, in case the Wi-Fi fails.

---

## 13. Definition of done

- [ ] `schema.sql` runs cleanly; section 8.4 checks pass.
- [ ] Worker can switch language and see her payslip explained line by line, changed lines highlighted.
- [ ] Overtime mismatch and >10% changes are flagged by rules, not AI.
- [ ] Worker completes a 4-question check-in with visibility per answer, via `submit_checkin`.
- [ ] `checkin_answers` returns `[]` when queried directly from the app.
- [ ] `group_only` answers never appear with a name; staff-only answers never appear for the manager.
- [ ] Team trends hidden for groups under 5 (care home shows the privacy message).
- [ ] At-risk list shows level as text, reasons, one action and ¥0.6–1.2m.
- [ ] Mark done notifies the worker in her language; the flag clears; “Did this help?” appears.
- [ ] Visa reminders at 90/60/30 days.
- [ ] Support record page prints.
- [ ] No screen asks for ID; nothing charges a worker.
- [ ] Deployed on Vercel with a working public link; reset button works.

---

## 14. Metrics (what the pilot measures)

| KPI | Type | How the app measures it | Target (assumption) |
|---|---|---|---|
| Paid worker-seats | Commercial | Workers per paying employer | 1,000 managed by Year 3 |
| Monthly churn | Commercial | Seats cancelled ÷ seats at start of month | ≤ 2% (alarm at 3%) |
| Check-in response rate | Pilot gate | Check-ins ÷ check-ins due | ≥ 60% |
| Flags acted on within 14 days | Pilot gate | Actions done ÷ flags raised | ≥ 50% |
| “Did this help?” = yes | Product | `actions.helped` | Track |
| Admin hours saved | Pricing proof | Support records × 45 min | ≥ 2.5 h per worker-month |
| 90-day retention | Social | Still employed at day 90 | ≥ 80% (baseline 69%, Tokiwa foreign placements) |
| Year-one retention | Social | Still employed at month 12 | ≥ 75% (baseline 65%, Survey A) |

---

## 15. Risks to keep in mind while building

| Risk | Build response |
|---|---|
| Workers don’t answer | 2-minute check-in; payslip gives a monthly reason to open the app |
| Managers don’t act | One action only; cost at risk shown; Mark done visible to the worker |
| Payroll on paper or Excel | Staff or employers upload PDFs or photos and check them (§5.6) |
| Re-identification in small teams | 5+ rule enforced in SQL |
| Wrong pay explanation | Rules only; premium is a setting; “Explanation, not legal advice” |
| Demo fails live | Reset button, backup video, test on the venue Wi-Fi |
| ESD final rules change | Record formats and reminder rules kept configurable |

---

## 16. Team split and schedule

| Member | Builds |
|---|---|
| A | Worker app: language picker, payslip explainer (`lib/payslip.ts`), ask-a-line, i18n files |
| B | Check-in flow (visibility, help offer, “Did this help?”), worker feed, team trends tab |
| C | Employer dashboard: `lib/risk.ts`, at-risk list, Mark done dialog, visa tab |
| D | Supabase (`schema.sql`), project setup, `.env.local`, staff console, support record, admin reset, Vercel deploy, demo script |

| Time | Goal |
|---|---|
| 0:00–1:00 | D runs `schema.sql` and creates the app; everyone pulls it; empty app deployed to Vercel |
| 1:00–4:00 | In parallel: A payslip, B check-in, C risk + at-risk list, D staff console |
| 4:00–5:30 | Join the loop: check-in → at-risk list → Mark done → worker feed |
| 5:30–6:30 | Visa tab, team trends, support record, styling in Rootwa colours |
| 6:30–end | Native-speaker check of translations, rehearse the demo script, record backup video. **Code freeze 1 hour before judging** |

---

## 17. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Query returns `[]` but the table has rows | RLS has no policy for that table | Expected for `checkin_answers` and `checkins`. For other tables, check that the section 8.3 policies ran |
| `permission denied for view` | Missing grant | Re-run the `grant select on manager_answers ...` line |
| `permission denied for function` | Missing execute grant | Re-run the final `grant execute ...` line |
| `Could not find the function ... in the schema cache` | Wrong argument names | Use exactly `p_worker`, `p_answers`, `p_issue`, `p_suggested`, `p_note`, `p_by`, `p_action`, `p_helped`, `p_employer` |
| Security Advisor warns “security definer view” | Intentional (section 8.2) | Leave it for the demo; see section 18 |
| Env variables undefined | `.env.local` not loaded | Restart `npm run dev`; on Vercel add the variables and redeploy |
| Saving an uploaded payslip fails on a missing column | The upload migration is missing or old | Run `supabase/payslip-upload-migration.sql` again |
| “The file could not be read automatically” | No `AI_API_KEY`, no connection, or the AI timed out | Check `.env.local` and restart, or type the figures in |
| Saved payslip is not the one the worker sees first | A newer month exists | Check the pay month on the review screen |
| Reset leaves no profiles (“No profile found”) | The reset migration has not been run, so the old reset ran | Run `supabase/reset-demo-migration.sql`, then add the `profiles` rows again (`docs/AUTH_SETUP.md`) |
| Reminder phone is empty | No reminders sent since the last reset | Press **Send reminders now** on `/admin` |
| Payslip months look wrong | Seed months are relative to the day you ran it | Run **Reset demo data** on demo day; for uploaded payslips, set the pay month on the review screen |

---

## 18. After the hackathon (not for Day 2)

- **Logins are now live** (email + password, see §7.4, §8.5 and `docs/AUTH_SETUP.md`). The original sketch was: Supabase Auth (email magic link). Add a `profiles` table (`user_id`, `role`, `employer_id`, `worker_id`) and replace the demo policies, for example:
  ```sql
  create policy "worker reads own payslips" on payslips for select to authenticated
    using (worker_id = (select worker_id from profiles where user_id = auth.uid()));
  create policy "manager reads own workers" on workers for select to authenticated
    using (employer_id = (select employer_id from profiles where user_id = auth.uid() and role = 'manager'));
  ```
  Make `manager_answers` and `staff_answers` filter by the caller’s role, and **remove** `reset_demo` and its grant.
- **LINE** login and messages; **payroll system connectors**; a separate, access-controlled store for any records the support organization must hold (**to verify**), never in the worker app.
- Phase 2: platform licence for other support organizations; campus module.

---

## 19. Legal and compliance notes (to verify)

Not in the case pack; confirm with an administrative scrivener or lawyer before launch:
- Requirements to become a registered support organization, and staff qualifications.
- Staff caps per support staff member (we plan at 42 workers).
- Required format and frequency of SSW support records and check-ins.
- Which residence-card data a support organization must hold, and how (APPI covers passports and residence cards: case p. 7).
- Statutory overtime premium used by the payslip rules (`OVERTIME_PREMIUM`).
- Pension-refund and tax wording in the payslip explanations.

*Sources: Case 01 pack (Exh. 1–10, Surveys A and B, case p. 5 and p. 7), WS2 business design workshop. All companies, people and figures in the case and in the demo data are fictional.*
