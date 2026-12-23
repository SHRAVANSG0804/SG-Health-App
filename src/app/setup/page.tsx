import { connection } from "next/server";
import Link from "next/link";
import { getSupabaseConfig } from "@/lib/supabase/config";

export default async function SetupPage() {
  await connection(); // read env at request time
  const cfg = getSupabaseConfig();
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-bold">SG Health — setup needed</h1>
      {cfg.ok ? (
        <p className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-800">
          Supabase is configured. <Link className="underline" href="/login">Go to sign in →</Link>
        </p>
      ) : (
        <>
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <ul className="list-disc pl-5">{cfg.problems.map((p) => <li key={p}>{p}</li>)}</ul>
          </div>
          <ol className="mt-6 list-decimal space-y-2 pl-5 text-sm text-slate-700">
            <li>In Supabase, open <b>Project Settings → API</b> and copy the <b>Project URL</b> and the <b>anon public</b> key (called the <b>publishable</b> key in newer projects).</li>
            <li>In Vercel, open your project → <b>Settings → Environment Variables</b> and add <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> (the exact name matters; no quotes or spaces) for <b>Production, Preview and Development</b>.</li>
            <li>Go to <b>Deployments</b>, open the latest one and click <b>Redeploy</b>. <code>NEXT_PUBLIC_</code> variables are baked in at build time, so a redeploy is required.</li>
          </ol>
        </>
      )}
    </main>
  );
}
