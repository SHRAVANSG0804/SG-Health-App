import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { Card, Notice, PageHeader } from "@/components/ui";
import { HeartRate } from "./HeartRate";

const INTEGRATIONS = [
  { name: "Google Fit / Health Connect", icon: "🟢", note: "Android steps, workouts and sleep" },
  { name: "Apple Health", icon: "🍎", note: "Needs the iOS companion app (HealthKit has no web API)" },
  { name: "Fitbit", icon: "⌚", note: "OAuth via Fitbit Web API" },
  { name: "Garmin Connect", icon: "🧭", note: "Garmin Health API (partner approval required)" },
  { name: "Strava", icon: "🚴", note: "Runs and rides via Strava API" },
];

async function importCsv(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  const file = formData.get("file");
  if (!(file instanceof File) || !file.size) redirect("/wearables?error=Choose+a+CSV+file");
  const lines = (await file.text()).trim().split(/\r?\n/);
  const header = lines.shift()!.toLowerCase().split(",").map((h) => h.trim());
  const idx = (k: string) => header.indexOf(k);
  if (idx("date") < 0) redirect("/wearables?error=CSV+needs+a+'date'+column");
  const rows = lines.slice(0, 1000).map((l) => {
    const c = l.split(",");
    const n = (k: string) => (idx(k) >= 0 ? parseFloat(c[idx(k)]) || 0 : 0);
    return {
      user_id: user.id,
      log_date: c[idx("date")].trim().slice(0, 10),
      kind: (idx("type") >= 0 ? c[idx("type")].trim().toLowerCase() : "walk") || "walk",
      steps: Math.round(n("steps")),
      distance_km: n("distance_km"),
      duration_min: Math.round(n("duration_min")),
      calories_burned: Math.round(n("calories")),
      source: "csv-import",
    };
  }).filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.log_date));
  const valid = rows.map((r) => ({ ...r, kind: ["walk", "run", "cycling", "workout", "yoga", "other"].includes(r.kind) ? r.kind : "other" }));
  const { error } = await supabase.from("activity_logs").insert(valid);
  if (error) redirect(`/wearables?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/activity");
  redirect(`/wearables?imported=${valid.length}`);
}

export default async function WearablesPage({ searchParams }: PageProps<"/wearables">) {
  const sp = await searchParams;
  return (
    <div className="space-y-6">
      <PageHeader title="Wearables & devices" subtitle="Connect smartwatches, fitness bands and heart-rate monitors." />
      {sp.imported && <Notice tone="success">Imported {sp.imported} activity rows.</Notice>}
      {typeof sp.error === "string" && <Notice tone="error">{sp.error}</Notice>}

      <Card title="Live heart rate (Bluetooth)"><HeartRate /></Card>

      <Card title="Import from your device export (CSV)">
        <p className="mb-3 text-sm text-slate-500">
          Columns: <code>date, type, steps, distance_km, duration_min, calories</code> (only <code>date</code> is required).
        </p>
        <form action={importCsv} className="flex flex-wrap items-center gap-3">
          <input type="file" name="file" accept=".csv,text/csv" required className="text-sm" />
          <button className="btn">Import</button>
        </form>
      </Card>

      <Card title="Account integrations">
        <ul className="divide-y divide-slate-100">
          {INTEGRATIONS.map((i) => (
            <li key={i.name} className="flex items-center gap-3 py-3">
              <span className="text-2xl">{i.icon}</span>
              <div className="flex-1">
                <div className="font-medium">{i.name}</div>
                <div className="text-xs text-slate-500">{i.note}</div>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-500">Coming soon</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
