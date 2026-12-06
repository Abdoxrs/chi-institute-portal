# University Evaluation Demo (5 minutes)

Start with the configured Supabase PostgreSQL database and demo records
(`npx prisma db push` then `npx prisma db seed`) and the app at
`http://localhost:3000`. Use `public/uploads/demo-sample.pdf` when a file
picker is needed; uploaded files are stored in the private Supabase bucket.
All demo accounts use `Chi@2026`. The flow is **Doctor → Student → Doctor →
Admin** so the submitted sheet can be graded during the same presentation.

## 0:00–1:15 — Doctor: prepare teaching content

1. Sign in at `/login` as `DOC-101` (or `hazem.mokhtar@chi.edu.eg`).
2. Select **Courses & Materials** in the sidebar.
3. Select **CS333**, choose **SHEET**, enter `Committee demo sheet`, and upload
   `public/uploads/demo-sample.pdf`.
4. Open **Online Exams** → **Create Online Exam**. Select **CS333**, title it
   `Committee timed exam`, leave the default duration, add one multiple-choice
   question with its answer marked correct, then select **Publish Exam**.

## 1:15–3:30 — Student: register, submit, and review

1. Sign out from the profile menu. Sign in as `2024030027`
   (`basmala@example.com`).
2. Open **Course Registration**. Point out that only Year 3 Sem 1 courses are
   available and that CS333/CS381 are already selected. Select **Confirm &
   Lock Registration**, then **Confirm & Lock Permanently**.
3. Open **Lectures & Sheets**. Find `Committee demo sheet` and submit
   `public/uploads/demo-sample.pdf` as the solution.
4. Open **Online Exams** → **Start Online Exam** → **Start Exam Now**. Answer
   the question and choose **Submit & Auto-Grade Exam** to show the timer and
   instant score.
5. Briefly show **Timetable** and **Academic Results**. Switch the results
   semester selector to Year 1 Sem 1 to show historical grades and the
   cumulative GPA.

## 3:30–4:15 — Doctor: review the submitted sheet

1. Sign out and sign back in as `DOC-101`.
2. Open **Sheet Review & Grades**, select **CS333**, enter a score and brief
   feedback on the committee submission, then select **Grade**.

## 4:15–5:00 — Admin: demonstrate central controls

1. Sign out and sign in as `ADMIN01` (`admin@chi.edu.eg`).
2. Open **User & Lock Control**, find student `2024030027`, and select
   **Unlock** to demonstrate the administrator override.
3. Finish on **Curriculum & Courses** or **Master Schedules** to show the
   centrally managed course assignments and timetable.

The demo exam, sheet, submission, and lock changes are database records. Restore
the clean starting state after evaluation with the reset-and-seed commands in
the README. Uploaded files added during the demo can be deleted from the
`chi-portal-files` Supabase Storage bucket if no longer needed.
