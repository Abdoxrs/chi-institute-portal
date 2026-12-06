import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { computeGpa, getTermLabel } from "@/lib/gpa";
import { ResultsClient, type TermResultGroup } from "@/components/student/results-client";

export const dynamic = "force-dynamic";

export default async function StudentResultsPage() {
  const user = await requireRole(["STUDENT"]);
  const profile = user.studentProfile!;

  const enrollments = await prisma.enrollment.findMany({
    where: { studentId: user.id },
    include: { course: true },
    orderBy: [{ academicYear: "asc" }, { semesterNumber: "asc" }, { course: { code: "asc" } }],
  });

  const terms: TermResultGroup[] = [];
  for (let y = 1; y <= 4; y++) {
    for (let s = 1; s <= 2; s++) {
      const key = `Y${y}S${s}`;
      const list = enrollments.filter((e) => e.academicYear === y && e.semesterNumber === s);
      const { gpa } = computeGpa(
        list.map((e) => ({
          creditHours: e.course.creditHours,
          letterGrade: e.letterGrade,
          status: e.status,
        }))
      );
      const isCurrent = y === profile.academicYear && s === profile.currentSemester;
      terms.push({
        key,
        label: `${getTermLabel(y, s)}${isCurrent ? " (Current)" : ""}`,
        semesterGpa: gpa,
        courses: list.map((e) => ({
          id: e.id,
          code: e.course.code,
          name: e.course.name,
          creditHours: e.course.creditHours,
          sheetScore: e.sheetScore,
          midtermScore: e.midtermScore,
          finalExamScore: e.finalExamScore,
          totalScore: e.totalScore,
          letterGrade: e.letterGrade,
          status: e.status,
        })),
      });
    }
  }

  const { gpa: cgpa, earnedCredits } = computeGpa(
    enrollments.map((e) => ({
      creditHours: e.course.creditHours,
      letterGrade: e.letterGrade,
      status: e.status,
    }))
  );

  return (
    <ResultsClient
      terms={terms}
      defaultTermKey={`Y${profile.academicYear}S${profile.currentSemester}`}
      cgpa={cgpa}
      totalEarnedCredits={earnedCredits}
    />
  );
}
