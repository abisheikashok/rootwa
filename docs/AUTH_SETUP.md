# Rootwa — Supabase Auth setup (step by step)

This is the only file you need to follow to turn on logins. Do it in order.

---

## 0) What this gives you

- 4 roles: **worker**, **employer** (manager), **staff**, **admin**
- Each role sees a different app: workers never see the employer dashboard, managers never see `staff`-only answers, etc.
- `group_only` answers still never show a name — enforced in the DB.
- Real logins via Supabase Auth (email + password). No custom token code.

---

## 1) Supabase dashboard — Auth settings (2 min)

1. Open your Supabase project → **Authentication → Providers**.
2. Leave **Email** enabled. Turn off any other provider you don't need.
3. Go to **Authentication → URL Configuration**.
   - **Site URL:** `http://localhost:3000` (for local dev). After you deploy, change to your Vercel URL, e.g. `https://your-app.vercel.app`.
   - **Additional Redirect URLs:** add both `http://localhost:3000/**` and `https://your-app.vercel.app/**`.
4. That's it for this section.

> Optional but recommended: **Authentication → Email Templates → Confirm signup** — leave as-is for now. You will turn off "Confirm email" in step 2 so test accounts work instantly.

---

## 2) Disable email confirmations for demo accounts (30 sec)

1. Go to **Authentication → Providers → Email**.
2. Turn **OFF** "Confirm email" (so demo users can log in immediately without clicking an email link).
3. Turn **ON** "Secure email change" if you want (doesn't matter for the demo).

> For production you will turn "Confirm email" back ON. This is just for the hackathon demo.

---

## 3) Run the SQL — database migration (2 min)

1. Open **SQL Editor → New query**.
2. Paste the **entire contents** of `supabase/auth-migration.sql` from this repo.
3. Click **Run**. You should see `Success. No rows returned`.

This creates:
- `profiles` table: one row per Supabase user → links to a worker or employer, stores `role`.
- `profiles` RLS: users can read their own profile; admin/staff can read all.
- Tightened RLS on `workers`, `payslips`, `payslip_questions`, `notifications`, `actions`, `support_records` — each role can only read what it should.
- `checkins` / `checkin_answers` stay locked (no direct read) — already correct.
- `manager_answers` / `staff_answers` / `team_trends` keep working — they are `security definer`.

If you get an error, check the message and re-run after fixing. Re-running is safe (uses `if not exists` / `drop policy if exists`).

### Verify it worked

Run these in a second SQL Editor tab:

```sql
select * from profiles;            -- should show 0 rows (you haven't made users yet)
select * from manager_answers;      -- should still show rows (existing demo data)
select * from team_trends('00000000-0000-0000-0000-0000000000e1'); -- still works
```

---

## 4) Create demo user accounts (3 min)

You need at least these 4 accounts. Do them in **Authentication → Users → Add user → Create new user** (or via the app's sign-up page once it's deployed):

| Email | Password (pick your own) | Role | What they see |
|---|---|---|---|
| `linh@demo.local` | any strong password | `worker` | Linh's payslip + check-in + feed |
| `manager@demo.local` | any strong password | `employer` | Demo Precision Co. dashboard + Demo Care Home |
| `staff@demo.local` | any strong password | `staff` | Support staff console (all workers' staff answers + questions) |
| `admin@demo.local` | any strong password | `admin` | Reset demo + can read everything |

After creating each user in **Authentication → Users**, you must link them in `profiles`:

1. Go to **Table Editor → profiles**.
2. Insert a row for each user:
   - `user_id`: copy from **Authentication → Users → click the user → User UID**
   - `role`: one of `worker` / `employer` / `staff` / `admin`
   - `worker_id`: **only** for the worker account → `00000000-0000-0000-0001-000000000001` (Linh). Leave null for others.
   - `employer_id`: **only** for the employer account → `00000000-0000-0000-0000-0000000000e1` (Demo Precision) or `00000000-0000-0000-0000-0000000000e2` (care home). Leave null for others.

> Tip: if you use the app's `/auth/signup` page, it does this automatically. See "App routes" below.

---

## 5) Test in the browser

1. Go to `http://localhost:3000/auth/login`.
2. Log in as `linh@demo.local` → you should land on `/worker/<linh id>` and see her payslip.
3. Log out (top-right), log in as `manager@demo.local` → land on `/employer/<e1 id>`, see the at-risk list. `group_only` answers must not show names.
4. Log in as `staff@demo.local` → land on `/staff`, see Budi's staff-only answer but the manager view must not show it.
5. Log in as `admin@demo.local` → see the admin panel with Reset demo.

If a page shows "Not allowed for your role" or "Please log in", that's working — it means RLS or the app guard is blocking correctly. Check the role in `profiles`.

---

## 6) What changed in the app code

- `lib/supabase.ts` now exports both `supabase` (anon/publishable, browser) and `createServerSupabase()` (cookies-based, for server components).
- `lib/auth.ts` holds `getProfile()`, `requireRole()`, `signOut()`, role type.
- `app/auth/login` and `app/auth/signup` are the login forms.
- `components/AuthHeader.tsx` shows who is logged in + a Log out button.
- `app/layout.tsx` now wraps every page with the auth header.
- `app/page.tsx` redirects to the right dashboard based on role; unauthenticated users see the login.
- Worker / employer / staff pages check role and redirect if wrong.
- Middleware (`middleware.ts`) protects `/worker`, `/employer`, `/staff`, `/admin` — redirects to `/auth/login` if not logged in.
- Env: same two vars. No new env needed. On Vercel, keep `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

---

## 7) Deploy checklist (Vercel)

1. Push your branch.
2. In Vercel → Project → Settings → Environment Variables: confirm both Supabase vars are set.
3. Deploy.
4. In Supabase → **Authentication → URL Configuration**: add your Vercel URL to Site URL and Additional Redirect URLs.
5. Test the login flow on the live URL.

---

## 8) Troubleshooting

| Symptom | Fix |
|---|---|
| "permission denied for table workers / payslips…" | The migration didn't run or RLS blocks the role. Check `profiles` row exists for the logged-in user and has the right `role`. |
| "row-level security policy violation" on insert | Check that the policy for that table allows `authenticated` with the right role. See `supabase/auth-migration.sql`. |
| Login works but every page says "Please log in" | Cookies not set. Check you are on the same domain as Site URL and that `middleware.ts` is present. Hard refresh. |
| "Confirm email required" | You didn't disable it in step 2. Disable it or click the email link. |
| Home shows "no user" forever | Check `NEXT_PUBLIC_SUPABASE_URL` and publishable key in `.env.local` and that the Supabase project is running. |

If you get stuck, copy the exact error text from the browser console (F12 → Console) and the Supabase SQL error and ask for help.
