import Link from "next/link";
import { loadContext, getDailyLog, isProfileComplete } from "@/lib/data";
import { bmiCategory, catchUpPlan, today, isoDay, nowMs, type DailyLog } from "@/lib/health";
import { Card, PageHeader, Progress, Stat, Notice } from "@/components/ui";

export default async function Dashboard() {
  const { supabase, user, profile, targets } = await loadContext();
  const d = today();
  const weekAgo = isoDay(-6);

  const [log, { data: acts }, { data: sleep }, { data: fast }, { data: recent }] = await Promise.all([
    getDailyLog(supabase, user.id),
    supabase.from("activity_logs").select("steps,calories_burned,distance_km").eq("user_id", user.id).eq("log_date", d),
    supabase.from("sleep_logs").select("sleep_start,sleep_end").eq("user_id", user.id).order("sleep_end", { ascending: false }).limit(1),
    supabase.from("fasting_sessions").select("started_at,target_hours").eq("user_id", user.id).is("ended_at", null).maybeSingle(),
    supabase.from("daily_logs").select("*").eq("user_id", user.id).gte("log_date", weekAgo).lt("log_date", d),
  ]);

  const steps = (acts ?? []).reduce((s, a) => s + (a.steps ?? 0), 0);
  const burned = (acts ?? []).reduce((s, a) => s + (a.calories_burned ?? 0), 0);
  const lastSleep = sleep?.[0]
    ? Math.round(((+new Date(sleep[0].sleep_end) - +new Date(sleep[0].sleep_start)) / 36e5) * 10) / 10
    : null;
  const fastHours = fast ? Math.floor((nowMs() - +new Date(fast.started_at)) / 36e5) : null;
  const catchUp = catchUpPlan(targets, (recent ?? []) as DailyLog[]);

  return (
    <div className="space-y-6">
      <PageHeader title={`Hi ${profile.full_name?.split(" ")[0] || "there"} 👋`} subtitle="Here's your day at a glance." />

      {!isProfileComplete(profile) && (
        <Notice tone="warn">
          Complete your <Link href="/profile" className="font-semibold underline">profile & goals</Link> so we can personalise your diet plan and targets.
        </Notice>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="BMI" value={targets.bmi ?? "—"} sub={bmiCategory(targets.bmi)} />
        <Stat label="Calorie target" value={`${targets.calories} kcal`} sub={targets.dailyAdjustment < 0 ? `${-targets.dailyAdjustment} kcal deficit` : targets.dailyAdjustment > 0 ? `${targets.dailyAdjustment} kcal surplus` : "Maintenance"} />
        <Stat label="Last sleep" value={lastSleep != null ? `${lastSleep} h` : "—"} sub={`Target ${targets.sleepHours} h`} />
        <Stat label="Fasting" value={fastHours != null ? `${fastHours} h` : "Not fasting"} sub={`Target ${targets.fastingHours} h`} />
      </div>

      <Card title="Today's progress">
        <div className="space-y-4">
          <Progress label="Steps" value={steps} max={targets.steps} />
          <Progress label="Water (ml)" value={log.water_ml} max={targets.waterMl} />
          <Progress label="Calories eaten" value={log.calories_eaten} max={targets.calories} />
          <Progress label="Meals completed" value={log.meals_completed} max={4} />
          <div className="text-sm text-slate-500">Calories burned from activity today: <b>{burned}</b> kcal</div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link className="btn" href="/progress">Log water & meals</Link>
          <Link className="btn-outline" href="/activity">Log activity</Link>
          <Link className="btn-outline" href="/coach">Ask the coach</Link>
        </div>
      </Card>

      {catchUp.needed && (
        <Card title="Catch-up plan">
          <p className="mb-3 text-sm text-slate-600">
            Over the last week: {catchUp.missedMeals} missed meal(s), {catchUp.missedWorkouts} missed workout(s),
            net {catchUp.surplus >= 0 ? "+" : ""}{catchUp.surplus} kcal vs target. Here&apos;s how we rebalance:
          </p>
          <ul className="space-y-1 text-sm">
            {catchUp.plan.map((p) => (
              <li key={p.date}>
                <b>{p.date}</b>: {p.calories} kcal · {p.steps.toLocaleString()} steps — {p.note}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
