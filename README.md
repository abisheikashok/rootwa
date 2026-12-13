# Rootwa: Day 2 product build plan

> **Live prototype — updated 2026-12-12** · See **§7.3 Implemented structure** for what ships, **§7.4 Auth** for logins, **docs/AUTH_SETUP.md** for Supabase steps, and **§12 Demo with logins** for the current demo script. The original Day-2 plan below is preserved as the spec.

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
| **Language picker** | Vietnamese, Indonesian, Nepali, English; employer side in Japanese/English | 61% of employers of foreigners have Japanese-only materials (Exh. 6) |
| **Payslip explainer** | This month’s payslip line by line in her language: base pay, overtime hours and pay, each deduction, net pay. Lines that changed are highlighted | Pay or overtime: 29% of recorded exits |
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

### 4.3 Support staff console

| Feature | What it does |
|---|---|
| **Shared issues inbox** | Answers workers shared with staff (or with manager), plus payslip questions |
| **Staff risk list** | Same scoring as the employer list, but also counts answers shared only with staff |
| **Support record** | One printable page per worker per period (check-ins, actions, visa date); saved as PDF via the browser. Format **to verify** |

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
- Lines: `base_pay`, `overtime_pay` (with `overtime_hours`), `health_insurance`, `pension`, `employment_insurance`, `income_tax`, `resident_tax`, `dorm_rent`, `utilities`, `meals`, `other`, `net_pay`.
- Each line has a fixed plain-language sentence per language, from `lib/i18n/<lang>.json`.
- **Highlights:**
  - Net pay changed by more than 10% vs last month → banner “Your pay changed. Here is why.”
  - Any line changed by more than 10% → highlight it and show the difference in yen.
  - `overtime_pay` differs from `overtime_hours × hourly_rate × OVERTIME_PREMIUM` by more than ¥500 → “Overtime looks different from expected. Ask about it.” (`OVERTIME_PREMIUM = 1.25` is a setting; legal rate **to verify**.)
- Every payslip screen shows **“Explanation, not legal advice.”**
- No AI anywhere in the prototype: all explanations, flags and scores come from fixed rules. Free-text comments are shown in the language they were written in.

### 5.3 Risk scoring (deterministic, explainable)
Signals from the last 6 weeks. The **employer list** uses only `manager` answers plus employer-held data; the **staff list** also uses `staff` answers and payslip questions.

| Signal | Points | Issue type | Employer list | Staff list |
|---|---|---|---|---|
| Visible answer scored 1–2 | +3 per topic | that topic | ✓ | ✓ |
| Visible answer dropped by 2+ since the previous one on that topic | +2 | that topic | ✓ | ✓ |
| Net pay dropped more than 10% vs last month | +2 | pay | ✓ | ✓ |
| Overtime pay mismatch | +2 | pay | ✓ | ✓ |
| Overtime hours up more than 30% vs last month | +1 | hours | ✓ | ✓ |
| No check-in for 28+ days | +2 | missed | ✓ | ✓ |
| Visa expiry within 60 days, renewal not started | +2 | visa | ✓ | ✓ |
| Payslip question sent (open) | +1 each, max +3 | pay | – | ✓ |

**Level:** 0–2 Low · 3–5 Medium · 6+ High. The UI always lists the reasons (“Housing 2/5, shared with you · Net pay −14.7%”).
**After Mark done:** answer signals older than the action’s `done_at` for the same issue type stop counting, so the flag clears until a new signal arrives.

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

Not used: Prisma (Supabase does that job), a separate backend, native mobile apps, AI APIs.

---

## 7. Project setup

### 7.1 Create the app
```bash
npx create-next-app@latest rootwa-app --ts --tailwind --app --eslint --use-npm
cd rootwa-app
npm install @supabase/supabase-js
npx shadcn@latest init
npx shadcn@latest add button card badge table tabs dialog textarea select
```

### 7.2 Environment file `rootwa-app/.env.local`
```bash
NEXT_PUBLIC_SUPABASE_URL=https://mwcrahwayrgrtuujwlnr.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_Ao-oG_KQa8nvggYvPeeI3Q_1geng6lr
```
- The **publishable key** is designed to sit in browser code; RLS protects the data.
- **Never** put the **secret / service-role key** or the database password in the code, in this README or in chat. The app does not need them.
- `.env.local` is already in `.gitignore`. On Vercel, add the same variables under **Project → Settings → Environment Variables**.

### 7.3 Implemented folder structure (ships)

```
rootwa/
├─ .env.local                  ← Supabase env (gitignored)
├─ middleware.ts               ← protects /worker, /employer, /staff, /admin → /auth/login
├─ supabase/
│  ├─ schema.sql               ← original schema (see §8.3)
│  └─ auth-migration.sql       ← profiles + role-based RLS (see §8.5)
├─ docs/
│  └─ AUTH_SETUP.md            ← step-by-step Supabase Auth setup
├─ lib/
│  ├─ supabase.ts              ← browser client (cookie-based via @supabase/ssr)
│  ├─ supabase-server.ts       ← server client (cookies)
│  ├─ auth.ts                  ← getProfile(), signOut(), homeForRole()
│  ├─ role-guard.ts            ← guardRole() — enforces role + own-id checks
│  ├─ payslip.ts               ← explain + highlight rules (5.2)
│  ├─ risk.ts                  ← scoring (5.3) + suggested action (5.4)
│  ├─ config.ts                ← OVERTIME_PREMIUM, thresholds, demo ids
│  ├─ i18n.ts                  ← t(lang, key, vars?)
│  └─ i18n/en.json vi.json id.json ne.json ja.json
└─ app/
   ├─ layout.tsx               ← Oswald header + AuthHeader (email/role + Log out)
   ├─ page.tsx                 ← role switcher (anon) / role banner + auto-redirect (authed)
   ├─ auth/login/page.tsx      ← login form (email + password, ?next= aware)
   ├─ auth/signup/page.tsx     ← signup + profile creation
   ├─ worker/[id]/page.tsx + client.tsx  ← Payslip · Check-in · What happened (role-guarded)
   ├─ employer/[id]/page.tsx + client.tsx← At-risk · Visa · Team trends (role-guarded)
   ├─ staff/page.tsx + client.tsx        ← Inbox · Risk list (role-guarded)
   ├─ staff/record/[workerId]/page.tsx + client.tsx ← printable support record
   ├─ admin/page.tsx           ← Reset demo (admin-guarded)
   └─ error.tsx / worker/[id]/error.tsx  ← error boundaries
```

### 7.4 Auth (logins)

Roles: `worker` (sees own `/worker/[worker_id]`), `employer` (sees own `/employer/[employer_id]` + `manager_answers`), `staff` (sees `/staff` + `staff_answers` + all questions), `admin` (sees `/admin` + full access). `group_only` never shows a name — enforced by DB views + no direct read on `checkins`/`checkin_answers`.

Auth is via Supabase Auth (email + password, `@supabase/ssr` cookie session). `profiles` links `auth.users.id` → `role` + `worker_id`/`employer_id`. See `supabase/auth-migration.sql` and `docs/AUTH_SETUP.md` for the full Supabase steps (Auth Providers → disable Confirm email → run SQL → create 4 demo users → add 3 `profiles` rows).

Common issues: “No profile found” after login = add the `profiles` row for that user’s UID; `“linh@demo.local” is invalid` = use `linh.demo@gmail.com` or disable email confirmation; repeated `profiles` insert RLS error = create the profile manually in Table Editor while `Confirm email` is ON.

