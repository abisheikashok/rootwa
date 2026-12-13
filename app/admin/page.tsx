"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { guardRole } from "@/lib/role-guard";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import NudgeInbox from "@/components/NudgeInbox";

export default function AdminPage() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => { guardRole({ allowedRoles: ["admin"] }).then((g) => setAllowed(g.ok)); }, []);

  async function reset() {
    setLoading(true); setError(null); setStatus(null);
    const { error } = await supabase.rpc("reset_demo");
    setLoading(false);
    if (error) setError(error.message);
    else setStatus(`Demo data reset — ${new Date().toLocaleString()}`);
  }

  if (allowed === null) return <div className="mx-auto max-w-xl px-4 py-8"><p className="text-sm text-[#5C5C5C]">Loading…</p></div>;
  if (!allowed) return null;

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <h1 className="font-oswald font-bold uppercase text-2xl tracking-wide">Admin</h1>
      <p className="mt-1 text-sm text-[#5C5C5C]">Restores the sample history and clears what was added during a demo. Linh starts with no payslip. Companies, teams, workers and logins are kept.</p>
      <Card className="mt-6">
        <CardHeader><CardTitle className="text-base">Reset demo data</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <Button onClick={reset} disabled={loading} className="min-h-11">
            {loading ? "Resetting…" : "Reset demo data"}
          </Button>
          {status && <p className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-md px-3 py-2">{status}</p>}
          {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">{error}</p>}
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader><CardTitle className="text-base">Check-in reminders</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <NudgeInbox />
        </CardContent>
      </Card>
    </div>
  );
}
