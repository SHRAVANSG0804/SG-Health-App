import Link from "next/link";
import { notFound } from "next/navigation";
import { loadContext } from "@/lib/data";
import { computeTargets, bmiCategory, isoDay, type Profile } from "@/lib/health";
import { Card, PageHeader, Stat, Progress } from "@/components/ui";

export default async function GuardianView({ params }: PageProps<"/guardian/[userId]">) {
  const { userId } = await params;
  const { supabase } = await loadContext();
  // RLS only returns this profile if the signed-in user is a guardian
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (!profile) notFound();
  const p = profile as Profile;
  const t = computeTargets(p);
  const weekAgo = isoDay(-6);
  const [{ data: daily }, { data: acts }, { data: sleep }] = await Promise.all([
    supabase.from("daily_logs").select("*").eq("user_id", userId).gte("log_date", weekAgo).order("log_date", { ascending: false }),
    supabase.from("activity_logs").select("log_date,steps,calories_burned").eq("user_id", userId).gte("log_date", weekAgo),
    supabase.from("sleep_logs").select("sleep_start,sleep_end").eq("user_id", userId).order("sleep_end", { ascending: false }).limit(7),
  ]);
  const steps = (acts ?? []).reduce((s, a) => s + (a.steps ?? 0), 0);
  const avgSleep = sleep?.length ? sleep.reduce((s, l) => s + (+new Date(l.sleep_end) - +new Date(l.sleep_start)) / 36e5, 0) / sleep.length : 0;

  return (
    <div className="space-y-6">
      <PageHeader title={`${p.full_name || p.email}'s progress`} subtitle="Read-only guardian view">
        <Link href="/guardian" className="btn-outline">← Back</Link>
      </PageHeader>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Weight" value={p.weight_kg ? `${p.weight_kg} kg` : "—"} sub={p.goal_weight_kg ? `Goal ${p.goal_weight_kg} kg` : undefined} />
        <Stat label="BMI" value={t.bmi ?? "—"} sub={bmiCategory(t.bmi)} />
        <Stat label="Steps (7d)" value={steps.toLocaleString()} />
        <Stat label="Avg sleep" value={avgSleep ? `${avgSleep.toFixed(1)} h` : "—"} />
      </div>
      <Card title="Last 7 days">
        <div className="space-y-4">
          {(daily ?? []).map((d) => (
            <div key={d.log_date}>
              <div className="mb-1 text-sm font-medium">{d.log_date} · {d.meals_completed} meals{d.meals_missed ? `, ${d.meals_missed} missed` : ""} {d.workout_done ? "· 💪 workout" : ""}</div>
              <Progress value={d.water_ml} max={t.waterMl} label="Water (ml)" />
            </div>
          ))}
          {!daily?.length && <p className="text-sm text-slate-400">No daily logs this week.</p>}
        </div>
      </Card>
    </div>
  );
}
