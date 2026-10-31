import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadContext, getDailyLog } from "@/lib/data";
import { requireUser } from "@/lib/supabase/server";
import { today } from "@/lib/health";
import { Card, Notice, PageHeader, Progress, Stat } from "@/components/ui";
import { FastingTimer } from "@/components/FastingTimer";

async function updateLog(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  const current = await getDailyLog(supabase, user.id);
  const op = String(formData.get("op"));
  const patch: Record<string, unknown> = {};
  if (op === "water") patch.water_ml = Math.max(0, current.water_ml + (parseInt(String(formData.get("ml"))) || 0));
  if (op === "meal_done") patch.meals_completed = Math.min(6, current.meals_completed + 1);
  if (op === "meal_missed") patch.meals_missed = current.meals_missed + 1;
  if (op === "workout_missed") patch.workout_missed = true;
  if (op === "workout_done") patch.workout_done = true;
  if (op === "calories") patch.calories_eaten = current.calories_eaten + (parseInt(String(formData.get("kcal"))) || 0);
  if (op === "weight") {
    const w = parseFloat(String(formData.get("weight_kg")));
    if (w > 0) {
      patch.weight_kg = w;
      await supabase.from("profiles").update({ weight_kg: w }).eq("id", user.id);
    }
  }
  await supabase.from("daily_logs").upsert({ user_id: user.id, log_date: today(), ...patch }, { onConflict: "user_id,log_date" });
  revalidatePath("/progress");
  revalidatePath("/dashboard");
}

async function startFast(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  await supabase.from("fasting_sessions").update({ ended_at: new Date().toISOString() }).eq("user_id", user.id).is("ended_at", null);
  await supabase.from("fasting_sessions").insert({ user_id: user.id, target_hours: parseInt(String(formData.get("target_hours"))) || 16 });
  revalidatePath("/progress");
}

async function endFast() {
  "use server";
  const { supabase, user } = await requireUser();
  await supabase.from("fasting_sessions").update({ ended_at: new Date().toISOString() }).eq("user_id", user.id).is("ended_at", null);
  revalidatePath("/progress");
}

async function claimReward() {
  "use server";
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("claim_daily_reward");
  revalidatePath("/", "layout");
  redirect(error ? `/progress?error=${encodeURIComponent(error.message)}` : `/progress?reward=${data}`);
}

const PRODUCTS = [
  { name: "Whey / Plant Protein", why: "Helps hit your protein target", discount: "15% off with 200 pts" },
  { name: "Multivitamin", why: "Covers micronutrient gaps in a deficit", discount: "10% off with 100 pts" },
  { name: "Electrolyte sachets", why: "Useful during longer fasts", discount: "20% off with 150 pts" },
  { name: "Omega-3 capsules", why: "Supports heart & joint health", discount: "10% off with 100 pts" },
];

export default async function ProgressPage({ searchParams }: PageProps<"/progress">) {
  const sp = await searchParams;
  const { supabase, user, profile, targets } = await loadContext();
  const log = await getDailyLog(supabase, user.id);
  const [{ data: fast }, { data: pastFasts }] = await Promise.all([
    supabase.from("fasting_sessions").select("*").eq("user_id", user.id).is("ended_at", null).maybeSingle(),
    supabase.from("fasting_sessions").select("*").eq("user_id", user.id).not("ended_at", "is", null).order("started_at", { ascending: false }).limit(5),
  ]);
  const onTrack = log.meals_completed >= 3 && log.water_ml >= Math.min(1500, targets.waterMl);
  const op = (name: string, label: string, extra?: React.ReactNode, cls = "btn-outline") => (
    <form action={updateLog} className="inline-flex gap-2">
      <input type="hidden" name="op" value={name} />
      {extra}
      <button className={cls}>{label}</button>
    </form>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Progress & fasting" subtitle="Log today's water, meals and weight, and track your fast." />
      {sp.reward && <Notice tone="success">🎉 You earned {sp.reward} reward points!</Notice>}
      {typeof sp.error === "string" && <Notice tone="error">{sp.error}</Notice>}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Water" value={`${log.water_ml} ml`} sub={`Target ${targets.waterMl} ml`} />
        <Stat label="Calories eaten" value={log.calories_eaten} sub={`Target ${targets.calories}`} />
        <Stat label="Meals" value={`${log.meals_completed} done`} sub={`${log.meals_missed} missed`} />
        <Stat label="Reward points" value={`⭐ ${profile.reward_points ?? 0}`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Today">
          <div className="space-y-4">
            <Progress label="Water (ml)" value={log.water_ml} max={targets.waterMl} />
            <div className="flex flex-wrap gap-2">
              {op("water", "+250 ml 💧", <input type="hidden" name="ml" value="250" />)}
              {op("water", "+500 ml", <input type="hidden" name="ml" value="500" />)}
              {op("water", "−250 ml", <input type="hidden" name="ml" value="-250" />)}
            </div>
            <Progress label="Calories eaten" value={log.calories_eaten} max={targets.calories} />
            {op("calories", "Add kcal", <input className="input w-28" type="number" name="kcal" placeholder="kcal" required />)}
            <div className="flex flex-wrap gap-2">
              {op("meal_done", "✅ Meal done", undefined, "btn")}
              {op("meal_missed", "❌ Missed a meal")}
              {op("workout_done", "💪 Workout done")}
              {op("workout_missed", "😴 Skipped workout")}
            </div>
            {op("weight", "Log weight", <input className="input w-28" type="number" step="0.1" name="weight_kg" placeholder="kg" required />)}
          </div>
        </Card>

        <Card title="Fasting tracker">
          {fast ? (
            <div className="space-y-4">
              <FastingTimer startedAt={fast.started_at} targetHours={fast.target_hours} />
              <form action={endFast} className="text-center"><button className="btn-danger">End fast</button></form>
            </div>
          ) : (
            <form action={startFast} className="flex flex-wrap items-end gap-3">
              <div>
                <label className="label">Target</label>
                <select className="input" name="target_hours" defaultValue={String(targets.fastingHours)}>
                  {[12, 14, 16, 18, 20, 24].map((h) => <option key={h} value={h}>{h}:{24 - h > 0 ? 24 - h : 0} ({h} h)</option>)}
                </select>
              </div>
              <button className="btn">Start fast</button>
            </form>
          )}
          {!!pastFasts?.length && (
            <ul className="mt-4 space-y-1 text-sm text-slate-600">
              {pastFasts.map((f) => {
                const hrs = Math.round(((+new Date(f.ended_at) - +new Date(f.started_at)) / 36e5) * 10) / 10;
                return (
                  <li key={f.id}>
                    {new Date(f.started_at).toLocaleDateString("en-IN")}: <b>{hrs} h</b> {hrs >= f.target_hours ? "✅" : `(target ${f.target_hours} h)`}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Rewards">
        {onTrack ? (
          <div className="space-y-4">
            <Notice tone="success">You&apos;re on track today! Claim your points and unlock partner discounts.</Notice>
            {!log.reward_claimed && (
              <form action={claimReward}><button className="btn">⭐ Claim today&apos;s reward</button></form>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              {PRODUCTS.map((p) => (
                <div key={p.name} className="rounded-lg border border-slate-200 p-3 text-sm">
                  <div className="font-semibold">{p.name}</div>
                  <div className="text-slate-500">{p.why}</div>
                  <div className="mt-1 text-emerald-700">{p.discount}</div>
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-400">Suggestions are general wellness products, not medical advice. Check with a doctor before taking supplements.</p>
          </div>
        ) : (
          <p className="text-sm text-slate-500">Complete at least 3 meals and drink 1.5 L+ of water today to earn points and unlock product discounts.</p>
        )}
      </Card>
    </div>
  );
}
