export interface GradeInfo {
  letter: string;
  points: number;
  passed: boolean;
}

/**
 * Standard Egyptian University 4.0 GPA scale (A+ to F).
 */
export function calculateGradeInfo(totalScore: number): GradeInfo {
  const score = Math.max(0, Math.min(100, totalScore));
  if (score >= 95) return { letter: "A+", points: 4.0, passed: true };
  if (score >= 90) return { letter: "A", points: 4.0, passed: true };
  if (score >= 85) return { letter: "A-", points: 3.7, passed: true };
  if (score >= 80) return { letter: "B+", points: 3.3, passed: true };
  if (score >= 75) return { letter: "B", points: 3.0, passed: true };
  if (score >= 70) return { letter: "B-", points: 2.7, passed: true };
  if (score >= 65) return { letter: "C+", points: 2.3, passed: true };
  if (score >= 60) return { letter: "C", points: 2.0, passed: true };
  if (score >= 55) return { letter: "C-", points: 1.7, passed: true };
  if (score >= 50) return { letter: "D", points: 1.0, passed: true };
  return { letter: "F", points: 0.0, passed: false };
}

export function letterToPoints(letter: string | null | undefined): number {
  switch (letter) {
    case "A+":
    case "A":
      return 4.0;
    case "A-":
      return 3.7;
    case "B+":
      return 3.3;
    case "B":
      return 3.0;
    case "B-":
      return 2.7;
    case "C+":
      return 2.3;
    case "C":
      return 2.0;
    case "C-":
      return 1.7;
    case "D":
      return 1.0;
    default:
      return 0.0;
  }
}

export interface GpaCourseItem {
  creditHours: number;
  letterGrade: string | null;
  status: string;
}

export function computeGpa(courses: GpaCourseItem[]): {
  gpa: number;
  earnedCredits: number;
  attemptedCredits: number;
} {
  let totalQualityPoints = 0;
  let attemptedCredits = 0;
  let earnedCredits = 0;

  for (const c of courses) {
    if (c.status === "ENROLLED" || !c.letterGrade) continue;
    const pts = letterToPoints(c.letterGrade);
    totalQualityPoints += pts * c.creditHours;
    attemptedCredits += c.creditHours;
    if (c.letterGrade !== "F") {
      earnedCredits += c.creditHours;
    }
  }

  const gpa =
    attemptedCredits > 0
      ? Number((totalQualityPoints / attemptedCredits).toFixed(2))
      : 0;

  return { gpa, earnedCredits, attemptedCredits };
}

export function getTermLabel(year: number, sem: number): string {
  const yearNames = ["First", "Second", "Third", "Fourth"];
  const semNames = ["First", "Second"];
  return `${yearNames[year - 1] ?? `Year ${year}`} Year - ${semNames[sem - 1] ?? `Sem ${sem}`} Semester`;
}
