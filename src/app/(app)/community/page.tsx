import { revalidatePath } from "next/cache";
import { loadContext } from "@/lib/data";
import { requireUser } from "@/lib/supabase/server";
import { Card, Empty, PageHeader } from "@/components/ui";

const ICON: Record<string, string> = { yoga: "🧘", marathon: "🏃", blood_donation: "🩸", cycling: "🚴", campaign: "📣", other: "📍" };

async function toggle(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  const id = String(formData.get("id"));
  if (formData.get("registered") === "1") await supabase.from("event_registrations").delete().eq("event_id", id).eq("user_id", user.id);
  else await supabase.from("event_registrations").insert({ event_id: id, user_id: user.id });
  revalidatePath("/community");
}

export default async function CommunityPage() {
  const { supabase, user } = await loadContext();
  const [{ data: events }, { data: regs }] = await Promise.all([
    supabase.from("community_events").select("*").gte("event_date", new Date().toISOString()).order("event_date"),
    supabase.from("event_registrations").select("event_id").eq("user_id", user.id),
  ]);
  const mine = new Set((regs ?? []).map((r) => r.event_id));

  return (
    <div className="space-y-6">
      <PageHeader title="Community activities" subtitle="Yoga sessions, marathons, cycling rides and campaigns like blood donation with local partners." />
      {!events?.length ? <Card><Empty>No upcoming events. Check back soon!</Empty></Card> : (
        <div className="grid gap-4 md:grid-cols-2">
          {events.map((e) => {
            const reg = mine.has(e.id);
            return (
              <Card key={e.id}>
                <div className="flex gap-4">
                  <div className="text-4xl">{ICON[e.category ?? "other"]}</div>
                  <div className="flex-1">
                    <h3 className="font-semibold">{e.title}</h3>
                    <p className="text-xs text-slate-500">
                      {new Date(e.event_date).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} · {e.city} · with {e.partner}
                    </p>
                    <p className="mt-2 text-sm text-slate-600">{e.description}</p>
                    <form action={toggle} className="mt-3">
                      <input type="hidden" name="id" value={e.id} />
                      <input type="hidden" name="registered" value={reg ? "1" : "0"} />
                      <button className={reg ? "btn-outline" : "btn"}>{reg ? "✓ Registered — cancel" : "Register"}</button>
                    </form>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      <p className="text-xs text-slate-400">Are you a local group that wants to partner with us? Events are managed in the <code>community_events</code> table in Supabase.</p>
    </div>
  );
}
