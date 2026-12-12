"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { signOut } from "@/lib/auth";
import type { Profile } from "@/lib/auth";

export default function AuthHeader() {
  const [email, setEmail] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setLoading(false); return; }
      setEmail(session.user.email ?? null);
      const { data } = await supabase.from("profiles").select("*").eq("user_id", session.user.id).single();
      if (data) setProfile(data as Profile);
      setLoading(false);
    })();
    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!session) { setEmail(null); setProfile(null); return; }
      setEmail(session.user.email ?? null);
      const { data } = await supabase.from("profiles").select("*").eq("user_id", session.user.id).single();
      if (data) setProfile(data as Profile);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  if (loading) return null;
  if (!email) {
    return (
      <div className="flex items-center gap-2">
        <Link href="/auth/login" className="text-xs border rounded-md px-3 py-1.5 bg-white hover:bg-[#FFFAF2] min-h-[32px] flex items-center">Log in</Link>
        <Link href="/auth/signup" className="text-xs bg-[#FF810F] text-white rounded-md px-3 py-1.5 hover:bg-[#e6740e] min-h-[32px] flex items-center">Sign up</Link>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-[#5C5C5C] hidden sm:inline">{email} · {profile?.role ?? "no profile"}</span>
      <span className="text-xs text-[#5C5C5C] sm:hidden">{profile?.role ?? ""}</span>
      <button onClick={signOut} className="text-xs border rounded-md px-3 py-1.5 bg-white hover:bg-[#FFFAF2] min-h-[32px]">Log out</button>
    </div>
  );
}
