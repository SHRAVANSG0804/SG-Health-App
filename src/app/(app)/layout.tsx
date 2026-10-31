import Link from "next/link";
import { Nav } from "./nav";
import { signOut } from "../(auth)/actions";
import { loadContext } from "@/lib/data";
import { TIERS } from "@/lib/health";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { user, profile } = await loadContext();
  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-col lg:flex-row">
      <aside className="no-print border-b border-slate-200 bg-white p-4 lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-b-0">
        <div className="mb-4 flex items-center justify-between lg:block">
          <Link href="/dashboard" className="text-xl font-bold text-emerald-700">SG Health</Link>
          <div className="lg:mt-3">
            <div className="truncate text-sm font-medium">{profile.full_name || user.email}</div>
            <div className="text-xs text-slate-500">
              {TIERS[profile.plan_tier ?? "silver"].name} plan · ⭐ {profile.reward_points ?? 0} pts
            </div>
          </div>
        </div>
        <Nav />
        <form action={signOut} className="mt-4">
          <button className="btn-outline w-full" type="submit">Sign out</button>
        </form>
      </aside>
      <main className="flex-1 p-4 sm:p-8">{children}</main>
      <Link
        href="/emergency"
        className="no-print fixed right-4 bottom-4 z-50 rounded-full bg-red-600 px-5 py-3 text-sm font-bold text-white shadow-lg hover:bg-red-700"
      >
        🚑 SOS
      </Link>
    </div>
  );
}
