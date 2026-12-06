const DEV_FALLBACK_SECRET = "chi-institute-portal-dev-only-secret-do-not-use-in-production";

export function getAuthSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;

  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET must be configured before running in production.");
    }
    return new TextEncoder().encode(DEV_FALLBACK_SECRET);
  }

  if (
    process.env.NODE_ENV === "production" &&
    (secret.length < 32 || /replace-with|local-chi|dev-only|super-secret/i.test(secret))
  ) {
    throw new Error("Production AUTH_SECRET must be unique and at least 32 characters long.");
  }

  return new TextEncoder().encode(secret);
}
