import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const FEATURES = [
  ["🎯", "Profile & goals", "BMI, goal weight, body fat; set goals by voice or a reference image."],
  ["🚶", "Activity", "Steps, calories, cycling distance & time."],
  ["🥗", "Diet plan", "Calorie-deficit veg / non-veg meal plans with a water target."],
  ["⏱️", "Fasting & progress", "Daily progress, fasting timer, reward points."],
  ["😴", "Sleep", "Track sleep duration and quality."],
  ["🏆", "Challenges", "Custom challenges and motivational videos."],
  ["🤖", "AI coach", "Chat or talk to your AI health coach."],
  ["🔄", "Catch-up plans", "Missed a meal or workout? The plan rebalances."],
  ["📊", "Reports", "Weekly and monthly reports to export."],
  ["⌚", "Wearables", "Connect smartwatches and fitness devices."],
  ["👨‍⚕️", "Consultations", "Free consultation every Sunday or fortnight."],
  ["🚑", "Emergency", "One tap to hospital, nurse or caretaker."],
  ["👪", "Guardian access", "Share progress with a guardian."],
  ["👥", "Friends groups", "Compete, rate and comment to stay motivated."],
];

export default async function Home() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (data.user) redirect("/dashboard");

  return (
    <main className="min-h-screen bg-gradient-to-br from-emerald-50 to-sky-50">
      <header className="mx-auto flex max-w-6xl items-center justify-between p-6">
        <span className="text-xl font-bold text-emerald-700">SG Health</span>
        <div className="flex gap-2">
          <Link href="/login" className="btn-outline">Sign in</Link>
          <Link href="/signup" className="btn">Get started</Link>
        </div>
      </header>
      <section className="mx-auto max-w-4xl px-6 py-16 text-center">
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
          Your goals. Your plan. <span className="text-emerald-600">Your coach.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-600">
          Track activity, diet, fasting and sleep, get a personalised plan that adapts when life happens,
          and stay motivated with friends, challenges and an AI health coach.
        </p>
        <Link href="/signup" className="btn mt-8 px-6 py-3 text-base">Create free account</Link>
      </section>
      <section className="mx-auto grid max-w-6xl gap-4 px-6 pb-20 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(([icon, title, desc]) => (
          <div key={title} className="card">
            <div className="text-2xl">{icon}</div>
            <h3 className="mt-2 font-semibold">{title}</h3>
            <p className="mt-1 text-sm text-slate-500">{desc}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
