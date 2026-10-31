import { revalidatePath } from "next/cache";
import { loadContext } from "@/lib/data";
import { requireUser } from "@/lib/supabase/server";
import { Card, Empty, PageHeader, Progress } from "@/components/ui";
import { isoDay } from "@/lib/health";

const METRIC_LABEL: Record<string, string> = {
  steps: "steps", distance_km: "km", water_ml: "ml water", fasting_hours: "fasting hours", workouts: "workouts",
};

// Motivational video topics. Replace with your own curated videos (e.g. YouTube embed IDs) later.
const VIDEOS = [
  { q: "30 minute beginner home workout", title: "30-min beginner home workout", icon: "🏋️" },
  { q: "yoga for beginners 20 minutes", title: "Yoga for beginners", icon: "🧘" },
  { q: "indoor walking workout 15 minutes", title: "15-min indoor walking workout", icon: "🚶" },
  { q: "weight loss transformation motivation", title: "Transformation stories", icon: "🔥" },
  { q: "healthy indian vegetarian meal prep", title: "Healthy meal prep", icon: "🥗" },
  { q: "guided sleep meditation", title: "Sleep meditation", icon: "😴" },
];

async function createChallenge(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("challenges").insert({
    created_by: user.id,
    title: String(formData.get("title")),
    description: String(formData.get("description") ?? ""),
    metric: String(formData.get("metric")),
    target: parseFloat(String(formData.get("target"))) || 1,
    start_date: String(formData.get("start_date")),
    end_date: String(formData.get("end_date")),
    is_public: formData.get("is_public") === "on",
  }).select("id").single();
  if (data) await supabase.from("challenge_members").insert({ challenge_id: data.id, user_id: user.id });
  revalidatePath("/challenges");
}

async function toggleJoin(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  const id = String(formData.get("id"));
  if (formData.get("joined") === "1") await supabase.from("challenge_members").delete().eq("challenge_id", id).eq("user_id", user.id);
  else await supabase.from("challenge_members").insert({ challenge_id: id, user_id: user.id });
  revalidatePath("/challenges");
}

export default async function ChallengesPage() {
  const { supabase, user } = await loadContext();
  const d = isoDay(0);
  const [{ data: challenges }, { data: mine }] = await Promise.all([
    supabase.from("challenges").select("*, challenge_members(count)").gte("end_date", d).order("end_date"),
    supabase.from("challenge_members").select("challenge_id").eq("user_id", user.id),
  ]);
  const joined = new Set((mine ?? []).map((m) => m.challenge_id));

  // Compute my progress for each joined challenge
  async function myProgress(c: { metric: string; start_date: string; end_date: string }) {
    if (c.metric === "steps" || c.metric === "distance_km") {
      const { data } = await supabase.from("activity_logs").select(c.metric).eq("user_id", user.id).gte("log_date", c.start_date).lte("log_date", c.end_date);
      return (data ?? []).reduce((s: number, r: Record<string, number>) => s + Number(r[c.metric] ?? 0), 0);
    }
    if (c.metric === "workouts") {
      const { count } = await supabase.from("activity_logs").select("id", { count: "exact", head: true }).eq("user_id", user.id).neq("kind", "walk").gte("log_date", c.start_date).lte("log_date", c.end_date);
      return count ?? 0;
    }
    if (c.metric === "water_ml") {
      const { data } = await supabase.from("daily_logs").select("water_ml").eq("user_id", user.id).gte("log_date", c.start_date).lte("log_date", c.end_date);
      return (data ?? []).reduce((s, r) => s + (r.water_ml ?? 0), 0);
    }
    const { data } = await supabase.from("fasting_sessions").select("started_at,ended_at").eq("user_id", user.id).not("ended_at", "is", null).gte("started_at", c.start_date);
    return Math.round((data ?? []).reduce((s, f) => s + (+new Date(f.ended_at) - +new Date(f.started_at)) / 36e5, 0));
  }
  const progress = new Map<string, number>();
  await Promise.all((challenges ?? []).filter((c) => joined.has(c.id)).map(async (c) => progress.set(c.id, await myProgress(c))));
  const week = isoDay(7);

  return (
    <div className="space-y-6">
      <PageHeader title="Challenges & motivation" subtitle="Create your own challenges, join others, and get inspired." />

      <Card title="Create a challenge">
        <form action={createChallenge} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2"><label className="label">Title</label><input className="input" name="title" required placeholder="70K steps this week" /></div>
          <div>
            <label className="label">Metric</label>
            <select className="input" name="metric">
              {Object.entries(METRIC_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div><label className="label">Target</label><input className="input" type="number" step="any" name="target" required defaultValue={70000} /></div>
          <div className="sm:col-span-2"><label className="label">Description</label><input className="input" name="description" /></div>
          <div><label className="label">Start</label><input className="input" type="date" name="start_date" defaultValue={d} /></div>
          <div><label className="label">End</label><input className="input" type="date" name="end_date" defaultValue={week} /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_public" defaultChecked /> Public</label>
          <div><button className="btn">Create</button></div>
        </form>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {!challenges?.length && <Card><Empty>No active challenges. Create the first one!</Empty></Card>}
        {challenges?.map((c) => {
          const isIn = joined.has(c.id);
          const members = (c.challenge_members as { count: number }[])?.[0]?.count ?? 0;
          return (
            <Card key={c.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold">{c.title}</h3>
                  <p className="text-sm text-slate-500">{c.description}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {c.target.toLocaleString()} {METRIC_LABEL[c.metric]} · {c.start_date} → {c.end_date} · {members} joined
                  </p>
                </div>
                <form action={toggleJoin}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="joined" value={isIn ? "1" : "0"} />
                  <button className={isIn ? "btn-outline" : "btn"}>{isIn ? "Leave" : "Join"}</button>
                </form>
              </div>
              {isIn && <div className="mt-3"><Progress label="Your progress" value={progress.get(c.id) ?? 0} max={Number(c.target)} /></div>}
            </Card>
          );
        })}
      </div>

      <Card title="Motivational videos">
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
          {VIDEOS.map((v) => (
            <a
              key={v.q}
              href={`https://www.youtube.com/results?search_query=${encodeURIComponent(v.q)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-lg border border-slate-200 p-4 hover:bg-slate-50"
            >
              <span className="text-3xl">{v.icon}</span>
              <span className="text-sm font-medium">{v.title} ▶</span>
            </a>
          ))}
        </div>
      </Card>
    </div>
  );
}
