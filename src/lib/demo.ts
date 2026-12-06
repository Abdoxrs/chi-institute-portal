/**
 * Demo-only features (passwordless account switcher, reset links shown in the
 * UI) are safe for local evaluation but are an authentication bypass if they
 * are reachable in production.
 */
export function isDemoModeEnabled(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.ENABLE_DEMO_LOGIN === "true";
}
