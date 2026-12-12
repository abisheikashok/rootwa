"use client";
import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { homeForRole } from "@/lib/auth";
import type { Profile } from "@/lib/auth";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setErr(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) { setErr(error.message); setLoading(false); return; }
    const { data: sessionData } = await supabase.auth.getSession();
    const uid = sessionData.session?.user.id;
    if (!uid) { setErr("No session after login."); setLoading(false); return; }
    const { data: profile } = await supabase.from("profiles").select("*").eq("user_id", uid).single();
    if (!profile) {
      setErr("No profile found for this account. Ask an admin to add your profile in Supabase → profiles.");
      setLoading(false); return;
    }
    window.location.href = homeForRole(profile as Profile);
  }

  return (
    <div className="mx-auto max-w-md px-4 py-8">
      <h1 className="font-oswald font-bold uppercase text-2xl tracking-wide">Log in</h1>
      <p className="text-sm text-[#5C5C5C] mt-1">Use the email and password your admin gave you.</p>
      <Card className="mt-6">
        <CardHeader><CardTitle className="text-base">Sign in</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-3">
            <div>
              <label htmlFor="email" className="text-xs font-medium">Email</label>
              <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" className="mt-1 w-full text-sm border rounded-md px-3 py-2 min-h-[40px]" />
            </div>
            <div>
              <label htmlFor="password" className="text-xs font-medium">Password</label>
              <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="••••••••" className="mt-1 w-full text-sm border rounded-md px-3 py-2 min-h-[40px]" />
            </div>
            {err && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">{err}</p>}
            <Button type="submit" disabled={loading} className="w-full min-h-[40px]">{loading ? "Signing in…" : "Log in"}</Button>
          </form>
          <p className="text-xs text-[#5C5C5C] mt-3">No account? <Link href="/auth/signup" className="text-[#FF810F] hover:underline">Sign up</Link> · <Link href="/" className="text-[#5C5C5C] hover:underline">Back to home</Link></p>
          <div className="mt-4 border-t pt-3">
            <p className="text-xs font-medium">Demo accounts (after running supabase/auth-migration.sql):</p>
            <ul className="text-xs text-[#5C5C5C] mt-1 space-y-0.5 list-disc pl-4">
              <li><code>linh@demo.local</code> — worker</li>
              <li><code>manager@demo.local</code> — employer</li>
              <li><code>staff@demo.local</code> — staff</li>
              <li><code>admin@demo.local</code> — admin</li>
            </ul>
            <p className="text-xs text-[#5C5C5C] mt-1">See <code>docs/AUTH_SETUP.md</code> for how to create them.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
