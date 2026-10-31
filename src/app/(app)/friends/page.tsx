import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadContext } from "@/lib/data";
import { requireUser } from "@/lib/supabase/server";
import { Card, Empty, Notice, PageHeader } from "@/components/ui";

async function createGroup(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  const { data: p } = await supabase.from("profiles").select("full_name").eq("id", user.id).single();
  const { data, error } = await supabase.from("friend_groups").insert({ name: String(formData.get("name")), created_by: user.id }).select("id").single();
  if (error || !data) redirect(`/friends?error=${encodeURIComponent(error?.message ?? "Failed")}`);
  await supabase.from("group_members").insert({ group_id: data.id, user_id: user.id, display_name: p?.full_name || user.email });
  revalidatePath("/friends");
  redirect(`/friends/${data.id}`);
}

async function joinGroup(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  const { data: p } = await supabase.from("profiles").select("full_name").eq("id", user.id).single();
  const { data, error } = await supabase.rpc("join_group", { code: String(formData.get("code")).trim(), name: p?.full_name || user.email });
  if (error) redirect(`/friends?error=${encodeURIComponent(error.message)}`);
  redirect(`/friends/${data}`);
}

export default async function FriendsPage({ searchParams }: PageProps<"/friends">) {
  const sp = await searchParams;
  const { supabase, user } = await loadContext();
  const { data: memberships } = await supabase.from("group_members").select("group_id, friend_groups(id,name,invite_code)").eq("user_id", user.id);

  return (
    <div className="space-y-6">
      <PageHeader title="Friends groups" subtitle="Compete on a weekly leaderboard, rate and cheer each other on." />
      {typeof sp.error === "string" && <Notice tone="error">{sp.error}</Notice>}
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Create a group">
          <form action={createGroup} className="flex gap-2">
            <input className="input" name="name" placeholder="Office Fit Squad" required />
            <button className="btn">Create</button>
          </form>
        </Card>
        <Card title="Join with invite code">
          <form action={joinGroup} className="flex gap-2">
            <input className="input" name="code" placeholder="e.g. a1b2c3d4" required />
            <button className="btn">Join</button>
          </form>
        </Card>
      </div>
      <Card title="Your groups">
        {!memberships?.length ? <Empty>You&apos;re not in any group yet.</Empty> : (
          <ul className="divide-y divide-slate-100">
            {memberships.map((m) => {
              const g = m.friend_groups as unknown as { id: string; name: string; invite_code: string };
              return (
                <li key={m.group_id} className="flex items-center justify-between py-3">
                  <Link href={`/friends/${g.id}`} className="font-medium text-emerald-700 hover:underline">{g.name}</Link>
                  <span className="text-xs text-slate-500">Invite code: <code className="rounded bg-slate-100 px-1">{g.invite_code}</code></span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
