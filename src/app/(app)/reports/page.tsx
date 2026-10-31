import Link from "next/link";
import { loadContext } from "@/lib/data";
import { buildReport } from "@/lib/report";
import { Card, PageHeader, Stat } from "@/components/ui";
import { PrintButton } from "@/components/PrintButton";

export default async function ReportsPage({ searchParams }: PageProps<"/reports">) {
  const sp = await searchParams;
  const period = sp.period === "month" ? "month" : "week";
  const { supabase, user, profile, targets } = await loadContext();
  const { rows, summary, from } = await buildReport(supabase, user.id, period);
  const s = summary;

  return (
    <div className="space-y-6">
      <PageHeader title={`${period === "month" ? "Monthly" : "Weekly"} report`} subtitle={`${profile.full_name || user.email} · ${from} → today`}>
        <div className="no-print flex flex-wrap gap-2">
          <Link href="/reports?period=week" className={period === "week" ? "btn" : "btn-outline"}>Weekly</Link>
          <Link href="/reports?period=month" className={period === "month" ? "btn" : "btn-outline"}>Monthly</Link>
          <a href={`/api/reports?period=${period}`} className="btn-outline">⬇️ Export CSV</a>
          <PrintButton />
        </div>
      </PageHeader>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Total steps" value={s.totalSteps.toLocaleString()} sub={`avg ${s.avgSteps.toLocaleString()}/day (target ${targets.steps.toLocaleString()})`} />
        <Stat label="Distance" value={`${s.totalDistance} km`} sub={`${s.totalActiveMin} active min`} />
        <Stat label="Calories burned" value={s.totalBurned.toLocaleString()} sub={`avg eaten ${s.avgEaten} / target ${targets.calories}`} />
        <Stat label="Weight change" value={s.weightChange != null ? `${s.weightChange > 0 ? "+" : ""}${s.weightChange} kg` : "—"} />
        <Stat label="Avg water" value={`${s.avgWater} ml`} sub={`target ${targets.waterMl} ml`} />
        <Stat label="Avg sleep" value={`${s.avgSleep} h`} />
        <Stat label="Fasting" value={`${s.totalFasting} h`} />
        <Stat label="Meals missed" value={s.mealsMissed} />
      </div>

      <Card title="Daily breakdown">
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead className="text-left text-slate-500">
              <tr><th className="py-2">Date</th><th>Steps</th><th>km</th><th>Active</th><th>Burned</th><th>Eaten</th><th>Water</th><th>Meals</th><th>Sleep</th><th>Fast</th><th>Weight</th></tr>
            </thead>
            <tbody>
              {rows.slice().reverse().map((r) => (
                <tr key={r.date} className="border-t border-slate-100">
                  <td className="py-1.5">{r.date}</td><td>{r.steps.toLocaleString()}</td><td>{r.distance_km}</td><td>{r.active_min}m</td>
                  <td>{r.kcal_burned}</td><td>{r.kcal_eaten}</td><td>{r.water_ml}</td><td>{r.meals_done}{r.meals_missed ? ` (−${r.meals_missed})` : ""}</td>
                  <td>{r.sleep_h}h</td><td>{r.fasting_h}h</td><td>{r.weight_kg ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
