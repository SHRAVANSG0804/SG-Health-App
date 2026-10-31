import type { SupabaseClient } from "@supabase/supabase-js";

export type ReportRow = {
  date: string;
  steps: number;
  distance_km: number;
  active_min: number;
  kcal_burned: number;
  kcal_eaten: number;
  water_ml: number;
  meals_done: number;
  meals_missed: number;
  sleep_h: number;
  fasting_h: number;
  weight_kg: number | null;
};

export async function buildReport(supabase: SupabaseClient, userId: string, period: "week" | "month") {
  const days = period === "month" ? 30 : 7;
  const from = new Date(Date.now() - (days - 1) * 864e5).toISOString().slice(0, 10);
  const [{ data: acts }, { data: daily }, { data: sleep }, { data: fasts }] = await Promise.all([
    supabase.from("activity_logs").select("*").eq("user_id", userId).gte("log_date", from),
    supabase.from("daily_logs").select("*").eq("user_id", userId).gte("log_date", from),
    supabase.from("sleep_logs").select("*").eq("user_id", userId).gte("sleep_end", from),
    supabase.from("fasting_sessions").select("*").eq("user_id", userId).gte("started_at", from).not("ended_at", "is", null),
  ]);
  const rows: ReportRow[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
    const a = (acts ?? []).filter((x) => x.log_date === date);
    const d = (daily ?? []).find((x) => x.log_date === date);
    const s = (sleep ?? []).filter((x) => x.sleep_end.slice(0, 10) === date);
    const f = (fasts ?? []).filter((x) => x.ended_at.slice(0, 10) === date);
    rows.push({
      date,
      steps: a.reduce((t, x) => t + (x.steps ?? 0), 0),
      distance_km: Math.round(a.reduce((t, x) => t + Number(x.distance_km ?? 0), 0) * 10) / 10,
      active_min: a.reduce((t, x) => t + (x.duration_min ?? 0), 0),
      kcal_burned: a.reduce((t, x) => t + (x.calories_burned ?? 0), 0),
      kcal_eaten: d?.calories_eaten ?? 0,
      water_ml: d?.water_ml ?? 0,
      meals_done: d?.meals_completed ?? 0,
      meals_missed: d?.meals_missed ?? 0,
      sleep_h: Math.round(s.reduce((t, x) => t + (+new Date(x.sleep_end) - +new Date(x.sleep_start)) / 36e5, 0) * 10) / 10,
      fasting_h: Math.round(f.reduce((t, x) => t + (+new Date(x.ended_at) - +new Date(x.started_at)) / 36e5, 0) * 10) / 10,
      weight_kg: d?.weight_kg ?? null,
    });
  }
  const sum = (k: keyof ReportRow) => rows.reduce((t, r) => t + (Number(r[k]) || 0), 0);
  const logged = (k: keyof ReportRow) => rows.filter((r) => Number(r[k]) > 0).length || 1;
  const weights = rows.filter((r) => r.weight_kg != null);
  const summary = {
    totalSteps: sum("steps"),
    avgSteps: Math.round(sum("steps") / days),
    totalDistance: Math.round(sum("distance_km") * 10) / 10,
    totalActiveMin: sum("active_min"),
    totalBurned: sum("kcal_burned"),
    avgEaten: Math.round(sum("kcal_eaten") / logged("kcal_eaten")),
    avgWater: Math.round(sum("water_ml") / logged("water_ml")),
    avgSleep: Math.round((sum("sleep_h") / logged("sleep_h")) * 10) / 10,
    totalFasting: Math.round(sum("fasting_h") * 10) / 10,
    mealsMissed: sum("meals_missed"),
    weightChange: weights.length >= 2 ? Math.round((weights[weights.length - 1].weight_kg! - weights[0].weight_kg!) * 10) / 10 : null,
  };
  return { rows, summary, from, days };
}

export function toCsv(rows: ReportRow[]) {
  const headers = Object.keys(rows[0] ?? {}) as (keyof ReportRow)[];
  return [headers.join(","), ...rows.map((r) => headers.map((h) => r[h] ?? "").join(","))].join("\n");
}
