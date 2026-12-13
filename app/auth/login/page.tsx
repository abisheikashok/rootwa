"use client";
import { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { homeForRole } from "@/lib/auth";
import type { Profile } from "@/lib/auth";

function LoginForm() {
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setErr(null);
    const { data: signInData, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) { setErr(error.message); setLoading(false); return; }
    // signInWithPassword already sets the cookie; verify session exists
    let uid: string | undefined = signInData.user?.id;
    if (!uid) {
      const { data: sessionData } = await supabase.auth.getSession();
      uid = sessionData.session?.user.id;
    }
    if (!uid) { setErr("Signed in but no session. Check Supabase Auth → Providers → Confirm email is OFF, then try again."); setLoading(false); return; }
    // If there's a next URL and it's allowed, go there; otherwise go to role home
    const { data: profile, error: pErr } = await supabase.from("profiles").select("*").eq("user_id", uid).single();
    if (pErr || !profile) {
      setErr(`Signed in as ${email}, but no profile found (${pErr?.message ?? "no row"}). Add a row in Supabase → Table Editor → profiles with user_id = ${uid.slice(0,8)}… and your role.`);
      setLoading(false); return;
    }
    const dest = nextUrl ?? homeForRole(profile as Profile);
    window.location.href = dest;
  }

  return (
    <form onSubmit={handleLogin} className="space-y-3">
      <div>
        <label htmlFor="email" className="text-xs font-medium">Email</label>
        <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" className="mt-1 w-full text-sm border rounded-md px-3 py-2 min-h-[40px]" />
      </div>
      <div>
        <label htmlFor="password" className="text-xs font-medium">Password</label>
        <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022" className="mt-1 w-full text-sm border rounded-md px-3 py-2 min-h-[40px]" />
      </div>
      {err && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">{err}</p>}
      <Button type="submit" disabled={loading} className="w-full min-h-[40px]">{loading ? "Signing in\u2026" : "Log in"}</Button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-8">
      <h1 className="font-oswald font-bold uppercase text-2xl tracking-wide">Log in</h1>
      <p className="text-sm text-[#5C5C5C] mt-1">Use the email and password your admin gave you.</p>
      <Card className="mt-6">
        <CardHeader><CardTitle className="text-base">Sign in</CardTitle></CardHeader>
        <CardContent>
          <Suspense fallback={<p className="text-sm text-[#5C5C5C]">Loading\u2026</p>}>
            <LoginForm />
          </Suspense>
          <p className="text-xs text-[#5C5C5C] mt-3">No account? <Link href="/auth/signup" className="text-[#FF810F] hover:underline">Sign up</Link> \u00b7 <Link href="/" className="text-[#5C5C5C] hover:underline">Back to home</Link></p>
          <div className="mt-4 border-t pt-3">
            <p className="text-xs font-medium">Demo accounts (after running supabase/auth-migration.sql):</p>
            <ul className="text-xs text-[#5C5C5C] mt-1 space-y-0.5 list-disc pl-4">
              <li><code>linh@demo.local</code> \u2014 worker</li>
              <li><code>manager@demo.local</code> \u2014 employer</li>
              <li><code>staff@demo.local</code> \u2014 staff</li>
              <li><code>admin@demo.local</code> \u2014 admin</li>
            </ul>
            <p className="text-xs text-[#5C5C5C] mt-1">See <code>docs/AUTH_SETUP.md</code> for how to create them.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
