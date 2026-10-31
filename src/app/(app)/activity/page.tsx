import { revalidatePath } from "next/cache";
import { loadContext } from "@/lib/data";
import { requireUser } from "@/lib/supabase/server";
import { today, isoDay } from "@/lib/health";
import { Card, Empty, PageHeader, Progress, Stat } from "@/components/ui";

// MET values for a rough calorie estimate when the user doesn't enter one
const MET: Record<string, number> = { walk: 3.5, run: 9.8, cycling: 7.5, workout: 6, yoga: 3, other: 4 };

async function logActivity(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  const { data: profile } = await supabase.from("profiles").select("weight_kg").eq("id", user.id).single();
  const kind = String(formData.get("kind") || "walk");
  const steps = parseInt(String(formData.get("steps") || "0")) || 0;
  const distance = parseFloat(String(formData.get("distance_km") || "0")) || 0;
  const duration = parseInt(String(formData.get("duration_min") || "0")) || 0;
  let calories = parseInt(String(formData.get("calories_burned") || "0")) || 0;
  const weight = profile?.weight_kg ?? 70;
  if (!calories) {
    if (duration) calories = Math.round((MET[kind] * 3.5 * weight * duration) / 200);
    else if (steps) calories = Math.round(steps * 0.04 * (weight / 70));
  }
  await supabase.from("activity_logs").insert({
    user_id: user.id,
    log_date: String(formData.get("log_date") || today()),
    kind,
    steps: steps || (kind === "walk" || kind === "run" ? Math.round(distance * 1300) : 0),
    distance_km: distance,
    duration_min: duration,
    calories_burned: calories,
  });
  await supabase.from("daily_logs").upsert(
    { user_id: user.id, log_date: String(formData.get("log_date") || today()), workout_done: kind !== "walk" || duration >= 30 },
    { onConflict: "user_id,log_date", ignoreDuplicates: false },
  );
  revalidatePath("/activity");
  revalidatePath("/dashboard");
}

async function deleteActivity(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  await supabase.from("activity_logs").delete().eq("id", String(formData.get("id"))).eq("user_id", user.id);
  revalidatePath("/activity");
}

export default async function ActivityPage() {
  const { supabase, user, targets } = await loadContext();
  const weekAgo = isoDay(-6);
  const { data: logs } = await supabase
    .from("activity_logs")
    .select("*")
    .eq("user_id", user.id)
    .gte("log_date", weekAgo)
    .order("log_date", { ascending: false })
    .order("created_at", { ascending: false });

  const d = today();
  const todays = (logs ?? []).filter((l) => l.log_date === d);
  const sum = (arr: typeof todays, k: "steps" | "calories_burned" | "distance_km" | "duration_min") =>
    arr.reduce((s, l) => s + Number(l[k] ?? 0), 0);
  const cycling = (logs ?? []).filter((l) => l.kind === "cycling");

  return (
    <div className="space-y-6">
      <PageHeader title="Activity" subtitle="Steps, calories burned, cycling distance and time." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Steps today" value={sum(todays, "steps").toLocaleString()} sub={`Target ${targets.steps.toLocaleString()}`} />
        <Stat label="Calories burned today" value={sum(todays, "calories_burned")} sub="kcal" />
        <Stat label="Cycling this week" value={`${Math.round(sum(cycling, "distance_km") * 10) / 10} km`} sub={`${sum(cycling, "duration_min")} min`} />
        <Stat label="Active minutes (7d)" value={sum(logs ?? [], "duration_min")} />
      </div>
      <Card><Progress label="Steps today" value={sum(todays, "steps")} max={targets.steps} /></Card>

      <Card title="Log activity">
        <form action={logActivity} className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <div>
            <label className="label">Type</label>
            <select name="kind" className="input">
              <option value="walk">Walk</option>
              <option value="run">Run</option>
              <option value="cycling">Cycling</option>
              <option value="workout">Workout</option>
              <option value="yoga">Yoga</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div><label className="label">Date</label><input className="input" type="date" name="log_date" defaultValue={d} /></div>
          <div><label className="label">Steps</label><input className="input" type="number" name="steps" min={0} /></div>
          <div><label className="label">Distance (km)</label><input className="input" type="number" step="0.01" name="distance_km" min={0} /></div>
          <div><label className="label">Duration (min)</label><input className="input" type="number" name="duration_min" min={0} /></div>
          <div><label className="label">Calories (auto if blank)</label><input className="input" type="number" name="calories_burned" min={0} /></div>
          <div className="sm:col-span-3 lg:col-span-6"><button className="btn">Add activity</button></div>
        </form>
      </Card>

      <Card title="Last 7 days">
        {!logs?.length ? (
          <Empty>No activity logged yet.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate-500">
                <tr><th className="py-2">Date</th><th>Type</th><th>Steps</th><th>Distance</th><th>Time</th><th>kcal</th><th>Source</th><th /></tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id} className="border-t border-slate-100">
                    <td className="py-2">{l.log_date}</td>
                    <td className="capitalize">{l.kind}</td>
                    <td>{l.steps?.toLocaleString()}</td>
                    <td>{l.distance_km} km</td>
                    <td>{l.duration_min} min</td>
                    <td>{l.calories_burned}</td>
                    <td className="text-xs text-slate-500">{l.source}</td>
                    <td>
                      <form action={deleteActivity}>
                        <input type="hidden" name="id" value={l.id} />
                        <button className="text-xs text-red-600 hover:underline">Delete</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
