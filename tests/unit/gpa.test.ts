import { describe, expect, it } from "vitest";
import { calculateGradeInfo, computeGpa, getTermLabel, letterToPoints } from "@/lib/gpa";

describe("GPA & Grading Math", () => {
  it("maps numeric scores to accurate Egyptian letter grades and points", () => {
    expect(calculateGradeInfo(98)).toEqual({ letter: "A+", points: 4.0, passed: true });
    expect(calculateGradeInfo(92)).toEqual({ letter: "A", points: 4.0, passed: true });
    expect(calculateGradeInfo(87)).toEqual({ letter: "A-", points: 3.7, passed: true });
    expect(calculateGradeInfo(81)).toEqual({ letter: "B+", points: 3.3, passed: true });
    expect(calculateGradeInfo(76)).toEqual({ letter: "B", points: 3.0, passed: true });
    expect(calculateGradeInfo(71)).toEqual({ letter: "B-", points: 2.7, passed: true });
    expect(calculateGradeInfo(66)).toEqual({ letter: "C+", points: 2.3, passed: true });
    expect(calculateGradeInfo(60)).toEqual({ letter: "C", points: 2.0, passed: true });
    expect(calculateGradeInfo(55)).toEqual({ letter: "C-", points: 1.7, passed: true });
    expect(calculateGradeInfo(50)).toEqual({ letter: "D", points: 1.0, passed: true });
    expect(calculateGradeInfo(49)).toEqual({ letter: "F", points: 0.0, passed: false });
  });

  it("computes weighted Semester GPA and CGPA ignoring ENROLLED courses", () => {
    const result = computeGpa([
      { creditHours: 3, letterGrade: "A", status: "COMPLETED" }, // 3 * 4.0 = 12
      { creditHours: 3, letterGrade: "B", status: "COMPLETED" }, // 3 * 3.0 = 9
      { creditHours: 3, letterGrade: null, status: "ENROLLED" }, // ignored
    ]);
    expect(result.gpa).toBe(3.5);
    expect(result.attemptedCredits).toBe(6);
    expect(result.earnedCredits).toBe(6);
  });

  it("excludes failed credits from earnedCredits while including in attemptedCredits", () => {
    const result = computeGpa([
      { creditHours: 3, letterGrade: "A", status: "COMPLETED" },
      { creditHours: 3, letterGrade: "F", status: "FAILED" },
    ]);
    expect(result.gpa).toBe(2.0);
    expect(result.attemptedCredits).toBe(6);
    expect(result.earnedCredits).toBe(3);
  });

  it("formats term labels and letter points accurately", () => {
    expect(getTermLabel(3, 1)).toBe("Third Year - First Semester");
    expect(getTermLabel(4, 2)).toBe("Fourth Year - Second Semester");
    expect(letterToPoints("A-")).toBe(3.7);
    expect(letterToPoints(null)).toBe(0.0);
  });
});
