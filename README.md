# CHI Institute Portal

CHI Institute Portal is a full-stack academic management system for the Computer
Science Department. It brings course registration, teaching materials, exams,
weekly schedules, grades, and student records into one role-based application.

## Key features

- **Three-role access:** Student, Doctor/Instructor, and Admin experiences with
  role-specific dashboards and permissions.
- **One-time course registration:** Students choose courses for their current
  semester and lock their registration; authorized administrators can unlock it.
- **Doctor LMS and sheet grading:** Instructors manage lecture and sheet
  materials, review submissions, and return grades and feedback.
- **Timed exam engine:** Instructors publish exams with deadlines and question
  types; submissions are timed, auto-graded, and limited to one attempt.
- **Dynamic weekly timetables:** Students see lecture and lab schedules for
  courses in which they are enrolled.
- **Multi-semester transcripts:** Students review term results, grades, and
  cumulative GPA across semesters.
- **Admin controls:** Administrators manage users, registration locks, courses,
  instructor assignments, and master schedules.

## Technology and architecture

- **Next.js 16 App Router** and **React 19**
- **TypeScript**
- **Prisma ORM 7** with the PostgreSQL driver adapter and **Supabase PostgreSQL**
  for relational persistence
- **Tailwind CSS 4** and local shadcn/ui-style components
- **Playwright** for browser end-to-end tests and **Vitest** for unit tests
- One bundled demo PDF and private Supabase Storage for uploaded documents;
  no uploaded files depend on the Vercel filesystem
- Database-backed authentication rate limits, one-time hashed password-reset
  tokens, and session invalidation after password changes

Prisma 7 reads datasource connection URLs from `prisma.config.ts`: `DIRECT_URL`
is used for CLI schema operations when set, while the app uses pooled
`DATABASE_URL` connections.

```text
chi-institute-portal/
├── prisma/
│   ├── schema.prisma       # Database schema
│   └── seed.ts             # Demo users, courses, schedules, and grades
├── prisma.config.ts        # Prisma CLI database and seed configuration
├── public/
│   └── uploads/
│       └── demo-sample.pdf # Shared seeded sample for demo materials/submissions
├── src/
│   ├── actions/            # Server actions by portal role
│   ├── app/
│   │   ├── (auth)/         # Login and password recovery
│   │   ├── (portal)/       # Student, doctor, and admin pages
│   │   └── api/            # Authentication, private files, exam reconciliation
│   ├── components/         # Role pages, layout, and UI components
│   └── lib/                # Authentication, Prisma, GPA, and validation
├── tests/
│   ├── e2e/                # Playwright user journeys
│   └── unit/               # Vitest unit tests
└── scripts/                # Test database preparation
```

## Quick start

Requirements: Node.js 20.19+, npm, and a Supabase project. In Supabase, copy
the Transaction Pooler connection string for `DATABASE_URL`, the direct
PostgreSQL connection string for `DIRECT_URL`, and create a **private** Storage
bucket named `chi-portal-files`. Copy `.env.example` to `.env`, then fill in
the project reference, database password, service-role key, and a random
`AUTH_SECRET`. Never expose the service-role key in a `NEXT_PUBLIC_*` variable.
From the repository root:

```bash
npm install
cp .env.example .env
npx prisma generate
npx prisma db push
npx prisma db seed
npm run dev
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead of the `cp`
command. `DIRECT_URL` is used by Prisma CLI schema operations; app requests use
the Supabase pooler configured in `DATABASE_URL`.
Open [http://localhost:3000](http://localhost:3000) and sign in with one of
the accounts below. Seeding recreates demo records and should only be used
with a disposable evaluation database.

### Demo accounts

All accounts use **`Chi@2026`**. Students can sign in with either their
academic ID or email; instructors and admins can also use their academic ID.
Lock status below is the seeded status for each student's current semester.

| Role | Semester | Academic ID | Email | Password | Registration |
|---|---|---|---|---|---|
| Admin | — | `ADMIN01` | `admin@chi.edu.eg` | `Chi@2026` | N/A |
| Doctor | — | `DOC-101` | `hazem.mokhtar@chi.edu.eg` | `Chi@2026` | N/A |
| Doctor | — | `DOC-102` | `farouk.ibrahim@chi.edu.eg` | `Chi@2026` | N/A |
| Doctor | — | `DOC-103` | `khaled.elsayed@chi.edu.eg` | `Chi@2026` | N/A |
| Doctor | — | `DOC-104` | `hossam.elsoufany@chi.edu.eg` | `Chi@2026` | N/A |
| Doctor | — | `DOC-105` | `ezz.farouk@chi.edu.eg` | `Chi@2026` | N/A |
| Student | Year 1 Sem 1 | `2026010011` | `youssef.y1s1@chi.edu.eg` | `Chi@2026` | Unlocked (empty) |
| Student | Year 1 Sem 2 | `2026010042` | `mariam.y1s2@chi.edu.eg` | `Chi@2026` | Locked |
| Student | Year 2 Sem 1 | `2025020015` | `omar.y2s1@chi.edu.eg` | `Chi@2026` | Locked |
| Student | Year 2 Sem 2 | `2025020089` | `noureldin.y2s2@chi.edu.eg` | `Chi@2026` | Locked |
| Student | Year 3 Sem 1 | `2024030027` | `basmala@example.com` | `Chi@2026` | Unlocked (CS333 and CS381 selected) |
| Student | Year 3 Sem 2 | `2024030064` | `salma.y3s2@chi.edu.eg` | `Chi@2026` | Locked |
| Student | Year 4 Sem 1 | `2023040008` | `kareem.y4s1@chi.edu.eg` | `Chi@2026` | Locked |
| Student | Year 4 Sem 2 | `2023040053` | `habiba.y4s2@chi.edu.eg` | `Chi@2026` | Locked |

### Automated tests

Run the unit tests, browser end-to-end tests, or both:

```bash
npm run test:unit
npm run test:e2e
npm run test:all
```

The test commands **reset** the separate local PostgreSQL database configured
by `TEST_DATABASE_URL`; it must be a local database whose name ends in `_test`.
They never target the Supabase production database. Playwright starts the
production server on port 3005 and uses the installed Chromium browser. E2E
upload tests also require a private Supabase bucket named by
`TEST_SUPABASE_STORAGE_BUCKET` (default `chi-portal-files-test`) and the
server-only Supabase credentials; do not point it at the production bucket.

## Supabase and Vercel deployment

1. Create a Supabase project and copy its PostgreSQL connection strings.
   Configure `DATABASE_URL` with the Transaction Pooler (port `6543`) and
   `DIRECT_URL` with the direct connection or Session Pooler (port `5432`).
   URL-encode special characters in the database password. Include
   `sslmode=require`; the pooled URL should include
   `pgbouncer=true&connection_limit=1`.
2. In Supabase Storage, create a **private** bucket named `chi-portal-files`.
   Uploads use the server-only service role, while app downloads are
   authenticated and checked against course enrollment, ownership, or role.
3. In Vercel, import the repository and set these Production environment
   variables:
   - `DATABASE_URL` — Supabase Transaction Pooler connection string.
   - `DIRECT_URL` — Supabase direct or Session Pooler connection string.
   - `SUPABASE_URL` — `https://<project-ref>.supabase.co`.
   - `SUPABASE_SERVICE_ROLE_KEY` — the project service-role key; keep secret.
   - `SUPABASE_STORAGE_BUCKET` — `chi-portal-files`.
   - `AUTH_SECRET` — unique random secret of at least 32 characters.
   - `APP_URL` — the deployed HTTPS origin.
   - `ENABLE_DEMO_LOGIN` — `false` for public deployment.
   - `ENABLE_DEMO_ACCOUNT_PICKER` — `true` to show the seeded demo accounts
     beside the login form without enabling passwordless demo login.
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`,
     and `SMTP_FROM` — configure if password-reset email is enabled.
   - `CRON_SECRET` — optional secret for the scheduled exam-finalization route.
4. Apply the schema from a trusted local machine or deployment job with
   `npx prisma db push` after setting `DIRECT_URL`; run `npx prisma db seed`
   only for a fresh demo database. The seed resets portal records and creates
   published demo credentials, so do not run it against production data.
5. Deploy with Vercel's default install/build flow. The project build command
   runs `prisma generate` before `next build`. Uploaded PDFs and avatars are
   stored in the private Supabase bucket; the seed copies the one bundled demo
   PDF into that bucket, and all seeded materials reference its protected
   download route.

### Production configuration

Set a unique, random `AUTH_SECRET` (at least 32 characters), the public
`APP_URL`, and your SMTP connection settings (`SMTP_HOST`, `SMTP_PORT`,
`SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`) before enabling production password
resets. Reset links are sent by email and only their hashes are stored. Demo
login is disabled in production unless `ENABLE_DEMO_LOGIN=true` is deliberately
set for a hosted evaluation. Never enable it for a public deployment.
For a hosted evaluation, `ENABLE_DEMO_ACCOUNT_PICKER=true` displays only the
seeded demo accounts beside the login form and fills the regular ID/password
fields; sign-in still uses normal password verification. Leave this setting
false for public deployments, and keep `ENABLE_DEMO_LOGIN=false`.

Uploaded documents are served through authenticated, resource-checked routes.
Uploads are limited to 15 MB and checked against allowed file extensions,
declared MIME types, and file signatures before storage in Supabase Storage.

A trusted scheduler can call `/api/cron/finalize-exams` and authenticate using the configured `CRON_SECRET` value. The route finalizes only expired in-progress attempts and is safe to run repeatedly.

Do not run the demo seed against a production database: it deletes and
recreates portal records using published demo credentials. Before publishing,
create unique administrator credentials, disable demo login, configure HTTPS,
SMTP, and backups for the Supabase database and Storage bucket.
