export const DEMO_ACADEMIC_IDS = [
  "ADMIN01",
  "DOC-101",
  "DOC-102",
  "DOC-103",
  "DOC-104",
  "DOC-105",
  "2026010011",
  "2026010042",
  "2025020015",
  "2025020089",
  "2024030027",
  "2024030064",
  "2023040008",
  "2023040053",
] as const;

/**
 * Demo login is an authentication bypass; the account picker only fills the
 * regular sign-in form and is safe to enable separately for hosted evaluation.
 */
export function isDemoModeEnabled(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.ENABLE_DEMO_LOGIN === "true";
}

export function isDemoAccountPickerEnabled(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.ENABLE_DEMO_ACCOUNT_PICKER === "true";
}
