import type { SupabaseClient, User } from "@supabase/supabase-js";
import { requireUser } from "@/lib/supabase/server";
import { computeTargets, today, type DailyLog, type Profile } from "@/lib/health";

export async function getProfile(supabase: SupabaseClient, user: User): Promise<Profile> {
  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (data) return data as Profile;
  // Profile row missing (e.g. trigger not installed yet) — create it.
  const fresh = { id: user.id, email: user.email, full_name: user.user_metadata?.full_name ?? "" };
  const { data: created } = await supabase.from("profiles").upsert(fresh).select("*").maybeSingle();
  return (created ?? { ...fresh, diet_pref: "veg", activity_level: "light", goal_type: "lose", plan_tier: "silver", reward_points: 0 }) as Profile;
}

/** Loads the signed-in user, their profile and computed targets. */
export async function loadContext() {
  const { supabase, user } = await requireUser();
  const profile = await getProfile(supabase, user);
  const targets = computeTargets(profile);
  return { supabase, user, profile, targets };
}

export async function getDailyLog(supabase: SupabaseClient, userId: string, date = today()): Promise<DailyLog> {
  const { data } = await supabase.from("daily_logs").select("*").eq("user_id", userId).eq("log_date", date).maybeSingle();
  return (
    (data as DailyLog) ?? {
      log_date: date,
      water_ml: 0,
      calories_eaten: 0,
      meals_completed: 0,
      meals_missed: 0,
      workout_done: false,
      workout_missed: false,
      weight_kg: null,
    }
  );
}

export function isProfileComplete(p: Profile) {
  return Boolean(p.height_cm && p.weight_kg && p.age);
}
