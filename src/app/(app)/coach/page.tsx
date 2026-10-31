import { loadContext } from "@/lib/data";
import { aiEnabled } from "@/lib/ai";
import Link from "next/link";
import { hasTier } from "@/lib/health";
import { Notice, PageHeader } from "@/components/ui";
import { CoachChat } from "./CoachChat";

export default async function CoachPage() {
  const { supabase, user, profile } = await loadContext();
  const { data } = await supabase.from("coach_messages").select("role,content").eq("user_id", user.id).order("created_at").limit(50);
  return (
    <div className="space-y-4">
      <PageHeader title="AI health coach" subtitle="Chat, talk, or start a video session with your personal coach." />
      {!hasTier(profile.plan_tier ?? "silver", "gold") && (
        <Notice tone="warn">You&apos;re on Silver: the coach answers basic questions. <Link className="underline" href="/plans">Upgrade to Gold</Link> for the full AI coach.</Notice>
      )}
      <CoachChat initial={(data ?? []) as { role: "user" | "assistant"; content: string }[]} aiOn={aiEnabled()} />
      <p className="text-xs text-slate-400">The coach gives general wellness guidance, not medical advice. In an emergency use the SOS button.</p>
    </div>
  );
}
