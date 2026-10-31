import Link from "next/link";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { loadContext } from "@/lib/data";
import { requireUser } from "@/lib/supabase/server";
import { Card, Empty, PageHeader } from "@/components/ui";

async function post(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  const gid = String(formData.get("group_id"));
  const { data: p } = await supabase.from("profiles").select("full_name").eq("id", user.id).single();
  const rating = parseInt(String(formData.get("rating") || ""));
  await supabase.from("group_posts").insert({
    group_id: gid,
    user_id: user.id,
    author_name: p?.full_name || user.email,
    target_user_id: String(formData.get("target_user_id") || "") || null,
    body: String(formData.get("body") ?? ""),
    rating: rating >= 1 && rating <= 5 ? rating : null,
  });
  revalidatePath(`/friends/${gid}`);
}

async function leave(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  await supabase.from("group_members").delete().eq("group_id", String(formData.get("group_id"))).eq("user_id", user.id);
  revalidatePath("/friends");
}

export default async function GroupPage({ params }: PageProps<"/friends/[id]">) {
  const { id } = await params;
  const { supabase, user } = await loadContext();
  const { data: group } = await supabase.from("friend_groups").select("*").eq("id", id).maybeSingle();
  if (!group) notFound();
  const [{ data: board }, { data: posts }] = await Promise.all([
    supabase.rpc("group_leaderboard", { gid: id }),
    supabase.from("group_posts").select("*").eq("group_id", id).order("created_at", { ascending: false }).limit(50),
  ]);
  const names = new Map((board ?? []).map((b: { user_id: string; display_name: string }) => [b.user_id, b.display_name]));
  const medals = ["🥇", "🥈", "🥉"];

  return (
    <div className="space-y-6">
      <PageHeader title={group.name} subtitle={`Invite friends with code ${group.invite_code}`}>
        <div className="flex gap-2">
          <Link href="/friends" className="btn-outline">← Groups</Link>
          <form action={leave}><input type="hidden" name="group_id" value={id} /><button className="btn-outline">Leave</button></form>
        </div>
      </PageHeader>

      <Card title="This week's leaderboard (last 7 days)">
        {!board?.length ? <Empty>No members yet.</Empty> : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-slate-500"><tr><th className="py-2">#</th><th>Name</th><th>Steps</th><th>Distance</th><th>kcal burned</th></tr></thead>
            <tbody>
              {board.map((b: { user_id: string; display_name: string; steps: number; distance_km: number; calories: number }, i: number) => (
                <tr key={b.user_id} className={`border-t border-slate-100 ${b.user_id === user.id ? "bg-emerald-50 font-semibold" : ""}`}>
                  <td className="py-2">{medals[i] ?? i + 1}</td>
                  <td>{b.display_name}</td>
                  <td>{Number(b.steps).toLocaleString()}</td>
                  <td>{Number(b.distance_km).toFixed(1)} km</td>
                  <td>{b.calories}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card title="Cheer, rate & comment">
        <form action={post} className="mb-5 grid gap-3 sm:grid-cols-4">
          <input type="hidden" name="group_id" value={id} />
          <select className="input" name="target_user_id" defaultValue="">
            <option value="">To: everyone</option>
            {(board ?? []).filter((b: { user_id: string }) => b.user_id !== user.id).map((b: { user_id: string; display_name: string }) => (
              <option key={b.user_id} value={b.user_id}>To: {b.display_name}</option>
            ))}
          </select>
          <select className="input" name="rating" defaultValue="">
            <option value="">No rating</option>
            {[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{"⭐".repeat(r)}</option>)}
          </select>
          <input className="input sm:col-span-2" name="body" placeholder="Great job this week! 💪" required />
          <div><button className="btn">Post</button></div>
        </form>
        {!posts?.length ? <Empty>No posts yet — be the first to cheer someone on!</Empty> : (
          <ul className="space-y-3">
            {posts.map((p) => (
              <li key={p.id} className="rounded-lg bg-slate-50 p-3 text-sm">
                <div className="flex justify-between text-xs text-slate-500">
                  <span><b className="text-slate-700">{p.author_name}</b>{p.target_user_id && <> → {names.get(p.target_user_id) ?? "member"}</>}</span>
                  <span>{new Date(p.created_at).toLocaleString("en-IN")}</span>
                </div>
                {p.rating && <div>{"⭐".repeat(p.rating)}</div>}
                <p className="mt-1">{p.body}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
