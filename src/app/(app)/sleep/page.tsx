import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadContext } from "@/lib/data";
import { requireUser } from "@/lib/supabase/server";
import { Card, Empty, PageHeader, Stat, Notice } from "@/components/ui";

async function logSleep(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  const start = new Date(String(formData.get("sleep_start")));
  const end = new Date(String(formData.get("sleep_end")));
  if (!(end > start)) redirect("/sleep?error=Wake-up+time+must+be+after+bedtime");
  if (+end - +start > 24 * 36e5) redirect("/sleep?error=Sleep+can't+be+longer+than+24+hours");
  await supabase.from("sleep_logs").insert({
    user_id: user.id,
    sleep_start: start.toISOString(),
    sleep_end: end.toISOString(),
    quality: parseInt(String(formData.get("quality"))) || null,
    notes: String(formData.get("notes") ?? "") || null,
  });
  revalidatePath("/sleep");
  revalidatePath("/dashboard");
}

async function deleteSleep(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  await supabase.from("sleep_logs").delete().eq("id", String(formData.get("id"))).eq("user_id", user.id);
  revalidatePath("/sleep");
}

export default async function SleepPage({ searchParams }: PageProps<"/sleep">) {
  const sp = await searchParams;
  const { supabase, user, targets } = await loadContext();
  const { data: logs } = await supabase.from("sleep_logs").select("*").eq("user_id", user.id).order("sleep_end", { ascending: false }).limit(14);
  const hours = (l: { sleep_start: string; sleep_end: string }) => (+new Date(l.sleep_end) - +new Date(l.sleep_start)) / 36e5;
  const week = (logs ?? []).slice(0, 7);
  const avg = week.length ? Math.round((week.reduce((s, l) => s + hours(l), 0) / week.length) * 10) / 10 : null;
  const avgQ = week.filter((l) => l.quality).length
    ? Math.round((week.reduce((s, l) => s + (l.quality ?? 0), 0) / week.filter((l) => l.quality).length) * 10) / 10
    : null;

  return (
    <div className="space-y-6">
      <PageHeader title="Sleep" subtitle="Consistent 7–9 hours supports fat loss, recovery and mood." />
      {typeof sp.error === "string" && <Notice tone="error">{sp.error}</Notice>}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Stat label="7-day average" value={avg != null ? `${avg} h` : "—"} sub={`Target ${targets.sleepHours} h`} />
        <Stat label="Average quality" value={avgQ != null ? `${avgQ} / 5` : "—"} />
        <Stat label="Nights logged" value={logs?.length ?? 0} />
      </div>

      <Card title="Log sleep">
        <form action={logSleep} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div><label className="label">Bedtime</label><input className="input" type="datetime-local" name="sleep_start" required /></div>
          <div><label className="label">Wake-up</label><input className="input" type="datetime-local" name="sleep_end" required /></div>
          <div>
            <label className="label">Quality</label>
            <select className="input" name="quality" defaultValue="3">
              {[1, 2, 3, 4, 5].map((q) => <option key={q} value={q}>{"★".repeat(q)}</option>)}
            </select>
          </div>
          <div><label className="label">Notes</label><input className="input" name="notes" placeholder="e.g. woke up twice" /></div>
          <div><button className="btn">Save</button></div>
        </form>
      </Card>

      <Card title="Recent nights">
        {!logs?.length ? <Empty>No sleep logged yet.</Empty> : (
          <div className="space-y-2">
            {logs.map((l) => {
              const h = hours(l);
              return (
                <div key={l.id} className="flex items-center gap-3 text-sm">
                  <div className="w-28 shrink-0 text-slate-500">{new Date(l.sleep_end).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}</div>
                  <div className="h-4 flex-1 overflow-hidden rounded bg-slate-100">
                    <div className={`h-full ${h >= 7 ? "bg-indigo-400" : "bg-amber-400"}`} style={{ width: `${Math.min(100, (h / 10) * 100)}%` }} />
                  </div>
                  <div className="w-14 text-right font-medium">{h.toFixed(1)} h</div>
                  <div className="w-16 text-amber-500">{"★".repeat(l.quality ?? 0)}</div>
                  <form action={deleteSleep}><input type="hidden" name="id" value={l.id} /><button className="text-xs text-red-600">✕</button></form>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
