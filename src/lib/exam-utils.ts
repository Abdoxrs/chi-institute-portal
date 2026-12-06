export interface GradedQuestion {
  id: string;
  correctOptionIndex: number;
  marks: number;
  optionCount?: number;
}

export function sanitizeExamAnswers(
  raw: unknown,
  questions: GradedQuestion[]
): Record<string, number> {
  const validQuestionIds = new Set(questions.map((question) => question.id));
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};

  const sanitized: Record<string, number> = {};
  for (const [questionId, value] of Object.entries(raw)) {
    if (!validQuestionIds.has(questionId)) continue;
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0) continue;
    const question = questions.find((item) => item.id === questionId);
    if (question?.optionCount !== undefined && value >= question.optionCount) continue;
    sanitized[questionId] = value;
  }
  return sanitized;
}

export function calculateExamScore(
  questions: GradedQuestion[],
  answers: Record<string, number>
): number {
  const score = questions.reduce(
    (total, question) =>
      answers[question.id] === question.correctOptionIndex ? total + question.marks : total,
    0
  );
  return Number(score.toFixed(2));
}

export function parseStoredExamAnswers(value: string): Record<string, number> {
  try {
    const parsed: unknown = JSON.parse(value || "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      console.error("Stored exam answers are not a JSON object.");
      return {};
    }
    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, number] =>
          typeof entry[1] === "number" && Number.isInteger(entry[1]) && entry[1] >= 0
      )
    );
  } catch (error) {
    console.error("Failed to parse stored exam answers:", error);
    return {};
  }
}

export function parseStoredQuestionOptions(value: string): string[] {
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed) && parsed.every((option) => typeof option === "string")) {
      return parsed;
    }
    console.error("Stored exam question options are not a string array.");
    return [];
  } catch (error) {
    console.error("Failed to parse stored exam question options:", error);
    return [];
  }
}
