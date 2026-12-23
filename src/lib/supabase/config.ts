/** Reads and validates the Supabase env vars. Returns problems instead of throwing. */
export function getSupabaseConfig() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim().replace(/\/+$/, "");
  const key = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  const problems: string[] = [];
  if (!url) problems.push("NEXT_PUBLIC_SUPABASE_URL is not set.");
  else if (!/^https:\/\/[^\s/]+$/.test(url))
    problems.push("NEXT_PUBLIC_SUPABASE_URL must look like https://your-project.supabase.co (no path, no quotes).");
  if (!key) problems.push("NEXT_PUBLIC_SUPABASE_ANON_KEY is not set.");
  return { url, key, ok: problems.length === 0, problems };
}
