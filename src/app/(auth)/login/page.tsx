import Link from "next/link";
import { signIn } from "../actions";
import { Notice } from "@/components/ui";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : null;
  const message = typeof sp.message === "string" ? sp.message : null;
  const next = typeof sp.next === "string" ? sp.next : "/dashboard";
  return (
    <>
      <h1 className="mb-1 text-xl font-bold">Sign in</h1>
      <p className="mb-5 text-sm text-slate-500">Welcome back. Let&apos;s keep the streak going.</p>
      <div className="mb-4 space-y-2">
        {error && <Notice tone="error">{error}</Notice>}
        {message && <Notice tone="success">{message}</Notice>}
      </div>
      <form action={signIn} className="space-y-4">
        <input type="hidden" name="next" value={next} />
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input className="input" id="email" name="email" type="email" required autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input className="input" id="password" name="password" type="password" required autoComplete="current-password" />
        </div>
        <button className="btn w-full" type="submit">Sign in</button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-500">
        New here? <Link href="/signup" className="font-semibold text-emerald-700">Create an account</Link>
      </p>
    </>
  );
}
