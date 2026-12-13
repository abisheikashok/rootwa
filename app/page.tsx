"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { DEMO } from "@/lib/config";
import { CardTitle } from "@/components/ui/card";
import { getProfile, homeForRole } from "@/lib/auth";
import type { Profile } from "@/lib/auth";

export default function HomePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    (async () => {
      const p = await getProfile();
      setProfile(p);
      setChecking(false);
      // if logged in, auto-go to your dashboard
      if (p) {
        window.location.href = homeForRole(p);
      }
    })();
  }, []);

  if (checking) return <div className="mx-auto max-w-3xl px-4 py-8"><p className="text-sm text-[#5C5C5C]">Loading…</p></div>;

  // Logged in — show only your role's destination + a link back here
  if (profile) {
    const roleLabels: Record<string, { title: string; href: string; desc: string }> = {
      worker: { title: `My worker app`, href: homeForRole(profile), desc: "Payslip · Check-in · What happened" },
      employer: { title: "My employer dashboard", href: homeForRole(profile), desc: "At-risk list · Visa · Team trends" },
      staff: { title: "Support staff console", href: "/staff", desc: "Inbox · Risk list · Support records" },
      admin: { title: "Admin", href: "/admin", desc: "Reset demo data · All workers (15)" },
    };
    const entry = roleLabels[profile.role];
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="font-oswald font-bold uppercase text-3xl tracking-wide">Rootwa</h1>
        <p className="mt-2 text-sm text-[#5C5C5C]">You are logged in as <strong>{profile.role}</strong>. Redirecting…</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {entry && <RoleCard title={entry.title} subtitle={entry.desc} href={entry.href} accent />}
        </div>
        <p className="text-xs text-[#5C5C5C] mt-4">Click your card if not redirected. Use the header to log out.</p>
      </div>
    );
  }

  // Not logged in — show login + demo browse (all roles visible for demo)
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="font-oswald font-bold uppercase text-3xl tracking-wide">Rootwa</h1>
      <p className="mt-2 text-[#5C5C5C]">Keep foreign SSW workers through year one. Log in to see your dashboard, or browse the demo.</p>

      <div className="mt-4 flex gap-2">
        <Link href="/auth/login" className="text-sm bg-[#FF810F] text-white rounded-md px-4 py-2 min-h-[40px] flex items-center hover:bg-[#e6740e]">Log in</Link>
        <Link href="/auth/signup" className="text-sm border rounded-md px-4 py-2 min-h-[40px] flex items-center bg-white hover:bg-[#FFFAF2]">Sign up</Link>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <RoleCard title="Linh · worker (Vietnamese)" subtitle="Mobile app in her language" href={`/worker/${DEMO.linh}`} accent />
        <RoleCard title="Demo Precision Co. · employer" subtitle="Manufacturing · Aichi" href={`/employer/${DEMO.employer}`} />
        <RoleCard title="Demo Care Home · employer" subtitle="Care · Gifu" href={`/employer/${DEMO.careHome}`} />
        <RoleCard title="Support staff" subtitle="Inbox + risk list + records" href="/staff" />
        <RoleCard title="Admin · reset demo" subtitle="Reset all demo data" href="/admin" muted />
      </div>

      <p className="mt-4 text-xs text-[#5C5C5C]">Demo browse — real access is controlled by your login. Each role sees a different view after login.</p>
    </div>
  );
}

function RoleCard({ title, subtitle, href, accent, muted }: { title: string; subtitle: string; href: string; accent?: boolean; muted?: boolean }) {
  return (
    <Link href={href} className={`block rounded-lg border p-4 transition hover:shadow-md ${accent ? "bg-[#FF810F] text-white border-[#FF810F] hover:bg-[#e6740e]" : muted ? "bg-white hover:bg-[#FFFAF2]" : "bg-white hover:bg-[#FFFAF2]"}`}>
      <CardTitle className={`text-base ${accent ? "text-white" : ""}`}>{title}</CardTitle>
      <p className={`text-sm mt-1 ${accent ? "text-white/90" : "text-[#5C5C5C]"}`}>{subtitle}</p>
    </Link>
  );
}
