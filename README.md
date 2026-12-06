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
- **Prisma ORM 7** with the MariaDB Node.js driver adapter and **MySQL 8** for
  relational persistence
- **Tailwind CSS 4** and local shadcn/ui-style components
- **Playwright** for browser end-to-end tests and **Vitest** for unit tests
- System fonts and local static/uploaded files; the application does not
  require a runtime CDN or external service
- Database-backed authentication rate limits, one-time hashed password-reset
  tokens, and session invalidation after password changes

```text
chi-institute-portal/
├── prisma/
│   ├── schema.prisma       # Database schema
│   └── seed.ts             # Demo users, courses, schedules, and grades
├── prisma.config.ts        # Prisma CLI database and seed configuration
├── public/
│   └── uploads/            # Local lecture, sheet, and submission PDFs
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

Requirements: Node.js 20.19+ and npm, plus a running local MySQL 8 server. In
phpMyAdmin, create a database named `chi_institute_portal` with the
`utf8mb4_unicode_ci` collation. Set `DATABASE_URL` in `.env` to your MySQL
username/password and database; the example assumes `root` has no password.
The app, database, fonts, and demo PDFs then run locally. From the repository
root:

```bash
npm install
cp .env.example .env
npx prisma generate
npx prisma db push
npx prisma db seed
npm run dev
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead of the `cp`
command. Update `DATABASE_URL` for your local MySQL credentials.
Open [http://localhost:3000](http://localhost:3000) and sign in with one of
the accounts below. Seeding recreates demo records and should only be used
with a disposable evaluation database. To rebuild the schema and restore the
presentation data, run:

```bash
npx prisma db push
npx prisma db seed
```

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

The test commands create and **reset** the separate local
`chi_institute_portal_test` MySQL database configured by `TEST_DATABASE_URL`;
they never use the main `DATABASE_URL`. Playwright starts the production
server on port 3005 and uses the installed Chromium browser.

### Production configuration

Set a unique, random `AUTH_SECRET` (at least 32 characters), the public
`APP_URL`, and your SMTP connection settings (`SMTP_HOST`, `SMTP_PORT`,
`SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`) before enabling production password
resets. Reset links are sent by email and only their hashes are stored. Demo
login is disabled in production unless `ENABLE_DEMO_LOGIN=true` is deliberately
set for a hosted evaluation. Never enable it for a public deployment.

Uploaded documents are served through authenticated, resource-checked routes;
the local filesystem upload adapter is suitable for a single-machine demo.
Uploads are limited to 15 MB and checked against allowed file extensions,
declared MIME types, and file signatures before storage beneath the upload root.
For multi-instance production deployments, use private object storage with
short-lived signed URLs and a shared rate-limit store.

A trusted scheduler can call `/api/cron/finalize-exams` and authenticate using the configured `CRON_SECRET` value. The route finalizes only expired in-progress attempts and is safe to run repeatedly.

Do not run the demo seed against a production database: it deletes and
recreates portal records using published demo credentials. Before publishing,
create unique administrator credentials, disable demo login, configure HTTPS,
SMTP, a persistent database volume with backups, and private persistent file
storage. Configure production `DATABASE_URL` for a managed MySQL service with backups.
The local upload directory requires durable disk; serverless or multi-instance
deployments need shared private object storage.
