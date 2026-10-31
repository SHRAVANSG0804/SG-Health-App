import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadContext } from "@/lib/data";
import { requireUser } from "@/lib/supabase/server";
import { TIERS, type Tier } from "@/lib/health";
import { Notice, PageHeader } from "@/components/ui";

async function choose(formData: FormData) {
  "use server";
  const { supabase } = await requireUser();
  // TODO: route through a payment provider (Stripe / Razorpay) before charging real users.
  const { error } = await supabase.rpc("change_plan", { tier: String(formData.get("tier")) });
  revalidatePath("/", "layout");
  redirect(error ? `/plans?error=${encodeURIComponent(error.message)}` : "/plans?changed=1");
}

export default async function PlansPage({ searchParams }: PageProps<"/plans">) {
  const sp = await searchParams;
  const { profile } = await loadContext();
  const current = profile.plan_tier ?? "silver";
  return (
    <div className="space-y-6">
      <PageHeader title="Subscription plans" subtitle="Pick the plan that fits your goals." />
      {sp.changed && <Notice tone="success">Your plan has been updated.</Notice>}
      {typeof sp.error === "string" && <Notice tone="error">{sp.error}</Notice>}
      <Notice tone="warn">Payments aren&apos;t connected yet — switching plans is free while the app is in testing.</Notice>
      <div className="grid gap-4 md:grid-cols-3">
        {(Object.keys(TIERS) as Tier[]).map((k) => {
          const t = TIERS[k];
          const active = k === current;
          return (
            <div key={k} className={`card flex flex-col ${active ? "ring-2 ring-emerald-500" : ""} ${k === "platinum" ? "bg-gradient-to-b from-slate-50 to-white" : ""}`}>
              <h2 className="text-lg font-bold">{k === "silver" ? "🥈" : k === "gold" ? "🥇" : "💎"} {t.name}</h2>
              <div className="my-2 text-2xl font-extrabold">{t.price}</div>
              <ul className="mb-4 flex-1 space-y-1 text-sm text-slate-600">
                {t.features.map((f) => <li key={f}>✓ {f}</li>)}
              </ul>
              <form action={choose}>
                <input type="hidden" name="tier" value={k} />
                <button className={active ? "btn-outline w-full" : "btn w-full"} disabled={active}>{active ? "Current plan" : `Choose ${t.name}`}</button>
              </form>
            </div>
          );
        })}
      </div>
    </div>
  );
}
