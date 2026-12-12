"use client";
import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

export default function SignupPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"worker" | "employer" | "staff" | "admin">("worker");
  const [linkId, setLinkId] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setErr(null); setOk(null);
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) { setErr(error.message); setLoading(false); return; }
    const uid = data.user?.id;
    if (!uid) { setErr("No user returned. If email confirmations are on, check your inbox."); setLoading(false); return; }
    // create profile
    const profile: Record<string, string | null> = { user_id: uid, role };
    if (role === "worker" && linkId.trim()) profile.worker_id = linkId.trim();
    if (role === "employer" && linkId.trim()) profile.employer_id = linkId.trim();
    const { error: pErr } = await supabase.from("profiles").insert(profile);
    if (pErr) { setErr(`Account created but profile failed: ${pErr.message}. Add it manually in Supabase → profiles.`); setLoading(false); return; }
    setOk("Account created. You can now log in.");
    setLoading(false);
  }

  return (
    <div className="mx-auto max-w-md px-4 py-8">
      <h1 className="font-oswald font-bold uppercase text-2xl tracking-wide">Sign up</h1>
      <p className="text-sm text-[#5C5C5C] mt-1">Creates a Supabase Auth account + a profile row. Your admin can also create accounts in Supabase → Authentication → Users.</p>
      <Card className="mt-6">
        <CardHeader><CardTitle className="text-base">Create account</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSignup} className="space-y-3">
            <div>
              <label htmlFor="s-email" className="text-xs font-medium">Email</label>
              <input id="s-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="mt-1 w-full text-sm border rounded-md px-3 py-2 min-h-[40px]" />
            </div>
            <div>
              <label htmlFor="s-pass" className="text-xs font-medium">Password</label>
              <input id="s-pass" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required className="mt-1 w-full text-sm border rounded-md px-3 py-2 min-h-[40px]" />
            </div>
            <div>
              <label htmlFor="s-role" className="text-xs font-medium">Role</label>
              <select id="s-role" value={role} onChange={(e) => setRole(e.target.value as typeof role)} className="mt-1 w-full text-sm border rounded-md px-3 py-2 min-h-[40px] bg-white">
                <option value="worker">Worker — sees own payslip + check-in</option>
                <option value="employer">Employer — sees own workers + at-risk list</option>
                <option value="staff">Support staff — sees inbox + all at-risk</option>
                <option value="admin">Admin — full access + reset demo</option>
              </select>
            </div>
            {(role === "worker" || role === "employer") && (
              <div>
                <label htmlFor="s-link" className="text-xs font-medium">{role === "worker" ? "Worker UUID (e.g. Linh's id)" : "Employer UUID (e1 or e2)"}</label>
                <input id="s-link" value={linkId} onChange={(e) => setLinkId(e.target.value)} placeholder={role === "worker" ? "00000000-0000-0000-0001-000000000001" : "00000000-0000-0000-0000-0000000000e1"} className="mt-1 w-full text-sm border rounded-md px-3 py-2 min-h-[40px]" />
                <p className="text-xs text-[#5C5C5C] mt-1">Paste the UUID for the worker/employer to link this login to.</p>
              </div>
            )}
            {err && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">{err}</p>}
            {ok && <p className="text-xs text-green-700 bg-green-50 border border-green-200 rounded-md px-3 py-2">{ok} <Link href="/auth/login" className="underline">Go to login</Link></p>}
            <Button type="submit" disabled={loading} className="w-full min-h-[40px]">{loading ? "Creating…" : "Create account"}</Button>
          </form>
          <p className="text-xs text-[#5C5C5C] mt-3">Already have an account? <Link href="/auth/login" className="text-[#FF810F] hover:underline">Log in</Link> · <Link href="/" className="text-[#5C5C5C] hover:underline">Home</Link></p>
        </CardContent>
      </Card>
    </div>
  );
}
