# Rootwa

Rootwa is a web app that helps small employers in Japan keep their foreign Specified Skilled Workers (SSW) through their first year. Workers get a safe way to raise problems, and employers get one clear action at a time.

Built for **NextGen Hackacase 2026**, Case 01 "Beyond Borders". This is a hackathon prototype: all companies, people and figures in it are fictional.

## Features

**Workers** (mobile web, free)
- Payslip explained line by line, with changes highlighted
- A short check-in every two weeks, with a choice of who sees each answer
- A feed showing what was done about the issues they raised
- Vietnamese, Indonesian, Nepali, English and Japanese

**Employers**
- A list of at-risk workers, with the reasons and a suggested action
- Visa-expiry reminders and team trends
- Payslip upload from PDF or image files

**Support staff**
- An inbox for shared answers and payslip questions, with machine translation
- Printable support records

## Privacy

- The app never asks for a passport or residence card.
- Managers see only the answers a worker shares with them.
- "Group only" answers are never shown with a name, and team trends need at least 5 workers. The database enforces both.

## Tech stack

- [Next.js](https://nextjs.org) (App Router), React and TypeScript
- [Supabase](https://supabase.com) (Postgres, Auth and row-level security)
- Tailwind CSS
- [aiand.com](https://aiand.com) for payslip reading and comment translation

Payslip explanations and risk scores come from fixed rules, not AI.

## Getting started

### Prerequisites

- Node.js 20 or newer
- A Supabase project
- An aiand.com API key (optional, for payslip reading and translation)

### Installation

```bash
git clone https://github.com/abisheikashok/rootwa.git
cd rootwa
npm install
```

Create `.env.local` in the project root:

```bash
NEXT_PUBLIC_SUPABASE_URL=your-project-url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
AI_API_KEY=your-aiand-key
```

`AI_API_KEY` is a secret. Never commit it.

### Database

Run these files in the Supabase SQL Editor, in this order:

1. `supabase/schema.sql` (tables, functions and demo data; **drops existing tables**)
2. `supabase/auth-migration.sql`
3. `supabase/payslip-upload-migration.sql`
4. `supabase/reset-demo-migration.sql`

Then follow [docs/AUTH_SETUP.md](docs/AUTH_SETUP.md) to create the login accounts.

### Run

```bash
npm run dev
```

Open http://localhost:3000.

## Project structure

```
app/          Pages and API routes
components/   UI components
lib/          Payslip rules, risk scoring, translations, Supabase clients
supabase/     SQL schema and migrations
docs/         Setup guides
testdata/     Fictional sample payslips
```

## Known limitations

- Run only with fictional data. Access rules need tightening and legal wording needs checking before any real use.
- The check-in reminder preview on `/admin` is simulated, and the SQL it needs is not in this repository yet.
