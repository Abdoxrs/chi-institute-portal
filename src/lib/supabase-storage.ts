import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const UPLOAD_FOLDERS = new Set(["lectures", "sheets", "submissions", "avatars"]);
const DEMO_SAMPLE_URL = "/uploads/demo-sample.pdf";

let client: SupabaseClient | undefined;

export function getSupabaseStorage() {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured.");
  }

  client ??= createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });

  return {
    client,
    bucket: process.env.SUPABASE_STORAGE_BUCKET || "chi-portal-files",
  };
}

export function getSupabaseObjectPath(fileUrl: string): string {
  if (fileUrl === DEMO_SAMPLE_URL) return "demo-sample.pdf";

  const match = /^\/uploads\/([^/]+)\/([^/]+)$/.exec(fileUrl);
  if (!match || !UPLOAD_FOLDERS.has(match[1]) || !/^[A-Za-z0-9._-]+$/.test(match[2])) {
    throw new Error("Invalid uploaded file path.");
  }
  if (match[2] === "." || match[2] === "..") {
    throw new Error("Invalid uploaded file name.");
  }

  return `${match[1]}/${match[2]}`;
}
