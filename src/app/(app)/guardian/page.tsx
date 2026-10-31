import Link from "next/link";
import { revalidatePath } from "next/cache";
import { loadContext } from "@/lib/data";
import { requireUser } from "@/lib/supabase/server";
import { Card, Empty, PageHeader } from "@/components/ui";

async function addGuardian(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  await supabase.from("guardians").insert({ user_id: user.id, guardian_email: String(formData.get("email")).trim().toLowerCase() });
  revalidatePath("/guardian");
}

async function removeGuardian(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  await supabase.from("guardians").delete().eq("id", String(formData.get("id"))).eq("user_id", user.id);
  revalidatePath("/guardian");
}

export default async function GuardianPage() {
  const { supabase, user } = await loadContext();
  const email = (user.email ?? "").toLowerCase();
  const [{ data: mine }, { data: links }] = await Promise.all([
    supabase.from("guardians").select("*").eq("user_id", user.id),
    supabase.from("guardians").select("user_id").eq("guardian_email", email),
  ]);
  const ids = (links ?? []).map((l) => l.user_id);
  const { data: watching } = ids.length
    ? await supabase.from("profiles").select("id,full_name,email").in("id", ids)
    : { data: [] as { id: string; full_name: string | null; email: string | null }[] };

  return (
    <div className="space-y-6">
      <PageHeader title="Guardian access" subtitle="Let a parent, partner or caregiver see your progress (read-only)." />
      <div className="grid gap-6 md:grid-cols-2">
        <Card title="My guardians">
          <form action={addGuardian} className="mb-4 flex gap-2">
            <input className="input" type="email" name="email" placeholder="guardian@email.com" required />
            <button className="btn">Share</button>
          </form>
          <p className="mb-3 text-xs text-slate-500">They sign up with this email and will see your progress under “People I look after”.</p>
          {!mine?.length ? <Empty>No guardians added.</Empty> : (
            <ul className="divide-y divide-slate-100 text-sm">
              {mine.map((g) => (
                <li key={g.id} className="flex items-center justify-between py-2">
                  {g.guardian_email}
                  <form action={removeGuardian}><input type="hidden" name="id" value={g.id} /><button className="text-xs text-red-600">Revoke</button></form>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="People I look after">
          {!watching?.length ? <Empty>Nobody has shared their progress with you yet.</Empty> : (
            <ul className="divide-y divide-slate-100 text-sm">
              {watching.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2">
                  <span>{p.full_name || p.email || "User"}</span>
                  <Link className="btn-outline px-3 py-1 text-xs" href={`/guardian/${p.id}`}>View progress</Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
