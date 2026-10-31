import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadContext } from "@/lib/data";
import { requireUser } from "@/lib/supabase/server";
import { Card, Empty, Notice, PageHeader } from "@/components/ui";

const SLOTS = ["09:00", "10:00", "11:00", "12:00", "15:00", "16:00", "17:00"];

function upcomingSundays(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || 7));
  return Array.from({ length: n }, (_, i) => new Date(d.getTime() + i * 7 * 864e5).toISOString().slice(0, 10));
}

async function book(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  const { data: p } = await supabase.from("profiles").select("plan_tier").eq("id", user.id).single();
  const tier = p?.plan_tier ?? "silver";
  if (tier === "silver") redirect("/consultation?error=Free+consultations+are+included+in+Gold+and+Platinum");
  const date = String(formData.get("slot_date"));
  const windowDays = tier === "platinum" ? 7 : 14;
  const since = new Date(new Date(date).getTime() - (windowDays - 1) * 864e5).toISOString().slice(0, 10);
  const { count } = await supabase.from("consultations").select("id", { count: "exact", head: true })
    .eq("user_id", user.id).eq("status", "booked").gte("slot_date", since).lte("slot_date", date);
  if ((count ?? 0) > 0) redirect(`/consultation?error=${encodeURIComponent(tier === "platinum" ? "One free consultation per week" : "One free consultation per fortnight")}`);
  await supabase.from("consultations").insert({ user_id: user.id, slot_date: date, slot_time: String(formData.get("slot_time")), topic: String(formData.get("topic") ?? "") });
  revalidatePath("/consultation");
  redirect("/consultation?booked=1");
}

async function cancel(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  await supabase.from("consultations").update({ status: "cancelled" }).eq("id", String(formData.get("id"))).eq("user_id", user.id);
  revalidatePath("/consultation");
}

export default async function ConsultationPage({ searchParams }: PageProps<"/consultation">) {
  const sp = await searchParams;
  const { supabase, user, profile } = await loadContext();
  const { data: list } = await supabase.from("consultations").select("*").eq("user_id", user.id).order("slot_date", { ascending: false }).limit(20);
  const tier = profile.plan_tier ?? "silver";

  return (
    <div className="space-y-6">
      <PageHeader title="Free consultation" subtitle="Talk to a nutritionist or fitness expert on Sundays." />
      {sp.booked && <Notice tone="success">Booked! You&apos;ll receive a video link before your session.</Notice>}
      {typeof sp.error === "string" && <Notice tone="error">{sp.error}</Notice>}
      <Notice>
        {tier === "platinum" && "Platinum: one free consultation every Sunday."}
        {tier === "gold" && "Gold: one free consultation every fortnight."}
        {tier === "silver" && <>Free consultations are part of Gold (fortnightly) and Platinum (weekly). <Link className="underline" href="/plans">Upgrade</Link></>}
      </Notice>

      <Card title="Book a slot">
        <form action={book} className="grid gap-4 sm:grid-cols-4">
          <div>
            <label className="label">Sunday</label>
            <select className="input" name="slot_date">{upcomingSundays(4).map((d) => <option key={d}>{d}</option>)}</select>
          </div>
          <div>
            <label className="label">Time</label>
            <select className="input" name="slot_time">{SLOTS.map((s) => <option key={s}>{s}</option>)}</select>
          </div>
          <div className="sm:col-span-2"><label className="label">Topic</label><input className="input" name="topic" placeholder="Diet review, workout plan, PCOS…" /></div>
          <div><button className="btn" disabled={tier === "silver"}>Book</button></div>
        </form>
      </Card>

      <Card title="My consultations">
        {!list?.length ? <Empty>No consultations yet.</Empty> : (
          <ul className="divide-y divide-slate-100 text-sm">
            {list.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2">
                <span>{c.slot_date} at {c.slot_time} — {c.topic || "General"} <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-xs">{c.status}</span></span>
                {c.status === "booked" && <form action={cancel}><input type="hidden" name="id" value={c.id} /><button className="text-xs text-red-600">Cancel</button></form>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
