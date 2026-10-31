import Link from "next/link";
import { loadContext, isProfileComplete } from "@/lib/data";
import { mealPlanForDay, nowMs } from "@/lib/health";
import { Card, Notice, PageHeader, Stat } from "@/components/ui";

const DIET_LABEL = { veg: "Vegetarian", non_veg: "Non-vegetarian", eggetarian: "Eggetarian", vegan: "Vegan" };

export default async function DietPage() {
  const { profile, targets } = await loadContext();
  const dayOfYear = Math.floor((nowMs() - +new Date(new Date().getFullYear(), 0, 0)) / 864e5);
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(nowMs() + i * 864e5);
    return { date, meals: mealPlanForDay(profile.diet_pref ?? "veg", targets.calories, dayOfYear + i) };
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Diet plan" subtitle={`${DIET_LABEL[profile.diet_pref ?? "veg"]} · based on your goal (${profile.goal_type})`} />
      {!isProfileComplete(profile) && (
        <Notice tone="warn">Using default values. <Link className="underline" href="/profile">Complete your profile</Link> for an accurate plan.</Notice>
      )}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat label="Calories / day" value={targets.calories} sub={targets.dailyAdjustment < 0 ? `${-targets.dailyAdjustment} kcal deficit` : "kcal"} />
        <Stat label="Protein" value={`${targets.proteinG} g`} />
        <Stat label="Carbs" value={`${targets.carbsG} g`} />
        <Stat label="Fat" value={`${targets.fatG} g`} />
        <Stat label="Water" value={`${(targets.waterMl / 1000).toFixed(1)} L`} sub={`≈ ${Math.round(targets.waterMl / 250)} glasses`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {days.map(({ date, meals }, i) => (
          <Card key={i} title={i === 0 ? "Today" : date.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" })}>
            <ul className="divide-y divide-slate-100">
              {meals.map((m) => (
                <li key={m.name} className="flex justify-between gap-3 py-2 text-sm">
                  <div>
                    <div className="font-medium">{m.name}</div>
                    <div className="text-slate-500">{m.items}</div>
                  </div>
                  <div className="shrink-0 text-slate-600">{m.kcal} kcal</div>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
      <p className="text-xs text-slate-400">
        This plan is general guidance, not medical advice. Missed a meal or overate? Log it on the Progress page and your
        plan will rebalance automatically.
      </p>
    </div>
  );
}
