import Link from "next/link";
import { signUp } from "../actions";
import { Notice } from "@/components/ui";

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : null;
  return (
    <>
      <h1 className="mb-1 text-xl font-bold">Create your account</h1>
      <p className="mb-5 text-sm text-slate-500">Start free on the Silver plan.</p>
      {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
      <form action={signUp} className="space-y-4">
        <div>
          <label className="label" htmlFor="full_name">Full name</label>
          <input className="input" id="full_name" name="full_name" required />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input className="input" id="email" name="email" type="email" required autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input className="input" id="password" name="password" type="password" minLength={6} required autoComplete="new-password" />
        </div>
        <button className="btn w-full" type="submit">Sign up</button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-500">
        Already have an account? <Link href="/login" className="font-semibold text-emerald-700">Sign in</Link>
      </p>
    </>
  );
}
