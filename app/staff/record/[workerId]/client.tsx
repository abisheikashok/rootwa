"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import type { Worker } from "@/lib/types";

export default function RecordClient({ workerId }: { workerId: string }) {
  const [worker, setWorker] = useState<Worker | null>(null);
  const [employerName, setEmployerName] = useState("");
  const [teamName, setTeamName] = useState("");
  const [answers, setAnswers] = useState<{ topic: string; score: number; comment: string | null; visibility: string; created_at: string }[]>([]);
  const [actions, setActions] = useState<{ issue_type: string; suggested_text: string | null; note: string | null; done_by: string | null; done_at: string; helped: boolean | null }[]>([]);
  const [questions, setQuestions] = useState<{ line_key: string; text: string | null; status: string; created_at: string }[]>([]);
  const [checkinDates, setCheckinDates] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const { data: w, error: e1 } = await supabase.from("workers").select("*").eq("id", workerId).single();
        if (e1) { setErr(e1.message); setLoading(false); return; }
        const ww = w as Worker;
        setWorker(ww);
        if (ww.employer_id) {
          const { data: emp } = await supabase.from("employers").select("name").eq("id", ww.employer_id).single();
          if (emp) setEmployerName((emp as { name: string }).name);
        }
        if (ww.team_id) {
          const { data: t } = await supabase.from("teams").select("name").eq("id", ww.team_id).single();
          if (t) setTeamName((t as { name: string }).name);
        }
        const [{ data: sa }, { data: acts }, { data: qs }, { data: ca }] = await Promise.all([
          supabase.from("staff_answers").select("*").eq("worker_id", workerId).order("created_at", { ascending: false }),
          supabase.from("actions").select("*").eq("worker_id", workerId).order("done_at", { ascending: false }),
          supabase.from("payslip_questions").select("*").eq("worker_id", workerId).order("created_at", { ascending: false }),
          supabase.from("checkin_activity").select("*").eq("worker_id", workerId).single(),
        ]);
        setAnswers((sa ?? []) as typeof answers);
        setActions((acts ?? []) as typeof actions);
        setQuestions((qs ?? []) as typeof questions);
        // checkin dates from staff_answers grouped by created_at
        const dates = Array.from(new Set(((sa ?? []) as { created_at: string }[]).map((a) => new Date(a.created_at).toLocaleDateString())));
        if (ca && (ca as { last_checkin_at: string }).last_checkin_at) dates.unshift(new Date((ca as { last_checkin_at: string }).last_checkin_at).toLocaleDateString());
        setCheckinDates(dates);
      } catch (e: unknown) {
        setErr(e instanceof Error ? e.message : String(e));
      }
      setLoading(false);
    })();
  }, [workerId]);

  async function handlePrint() {
    setPrinting(true);
    const period = new Date().toISOString().slice(0, 7);
    const { error } = await supabase.from("support_records").insert({ worker_id: workerId, period, created_by: "Support staff" });
    setPrinting(false);
    if (error) { setErr(error.message); return; }
    window.print();
  }

  if (loading) return <div className="mx-auto max-w-3xl px-4 py-8"><p className="text-sm text-[#5C5C5C]">Loading…</p></div>;
  if (err && !worker) return <div className="mx-auto max-w-3xl px-4 py-8"><p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">{err}</p></div>;
  if (!worker) return <div className="mx-auto max-w-3xl px-4 py-8"><p className="text-sm">Worker not found.</p></div>;

  const period = new Date().toLocaleDateString("en", { year: "numeric", month: "long" });

  return (
    <div>
      <style>{`@media print { .no-print { display: none !important; } body { background: white !important; } }`}</style>
      <div className="no-print mx-auto max-w-3xl px-4 py-3 flex items-center justify-between">
        <Link href="/staff" className="text-sm text-[#5C5C5C] hover:text-[#1A1A1A]">← Back to staff console</Link>
        <Button onClick={handlePrint} disabled={printing} className="min-h-[36px]">{printing ? "Saving…" : "Print / Save as PDF"}</Button>
      </div>

      <div className="mx-auto max-w-3xl px-4 py-6 bg-white">
        <h1 className="font-oswald font-bold uppercase text-xl tracking-wide">Support record</h1>
        <p className="text-xs text-[#5C5C5C] mt-1">Period: {period} · Generated {new Date().toLocaleDateString()}</p>

        <Card className="mt-4">
          <CardHeader><CardTitle className="text-sm">Worker</CardTitle></CardHeader>
          <CardContent className="text-sm space-y-1">
            <p><strong>{worker.display_name}</strong> · {worker.nationality} · {worker.language.toUpperCase()}</p>
            <p>Employer: {employerName} · Team: {teamName || "—"}</p>
            <p>Visa type: {worker.visa_type} · Expiry: {worker.visa_expiry_date ?? "—"} · Start: {worker.start_date ?? "—"}</p>
          </CardContent>
        </Card>

        <Card className="mt-4">
          <CardHeader><CardTitle className="text-sm">Check-ins</CardTitle></CardHeader>
          <CardContent>
            {checkinDates.length === 0 ? <p className="text-sm text-[#5C5C5C]">No check-ins recorded.</p> : (
              <ul className="text-sm list-disc pl-4 space-y-1">
                {checkinDates.map((d, i) => <li key={i}>{d}</li>)}
              </ul>
            )}
            {answers.length > 0 && (
              <div className="mt-3">
                <p className="text-xs font-semibold text-[#5C5C5C]">Shared answers (staff/manager only)</p>
                <div className="mt-2 space-y-1">
                  {answers.map((a, i) => (
                    <p key={i} className="text-sm">{a.topic} {a.score}/5 · shared with {a.visibility}{a.comment ? ` · “${a.comment}”` : ""} <span className="text-xs text-[#5C5C5C]">· {new Date(a.created_at).toLocaleDateString()}</span></p>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="mt-4">
          <CardHeader><CardTitle className="text-sm">Actions taken</CardTitle></CardHeader>
          <CardContent>
            {actions.length === 0 ? <p className="text-sm text-[#5C5C5C]">No actions yet.</p> : (
              <div className="space-y-2">
                {actions.map((a, i) => (
                  <div key={i} className="text-sm border-b pb-2 last:border-0">
                    <p><strong>{a.issue_type}</strong> — {a.suggested_text ?? ""}</p>
                    <p className="text-xs text-[#5C5C5C]">By {a.done_by ?? "—"} · {new Date(a.done_at).toLocaleDateString()} {a.note ? `· Note: “${a.note}”` : ""}</p>
                    {a.helped !== null && <p className="text-xs">Helped: {a.helped ? "Yes" : "No"}</p>}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="mt-4">
          <CardHeader><CardTitle className="text-sm">Open payslip questions</CardTitle></CardHeader>
          <CardContent>
            {questions.filter((q) => q.status === "open").length === 0 ? <p className="text-sm text-[#5C5C5C]">No open questions.</p> : (
              <div className="space-y-1">
                {questions.filter((q) => q.status === "open").map((q, i) => (
                  <p key={i} className="text-sm">{q.line_key}: {q.text ?? ""} <span className="text-xs text-[#5C5C5C]">· {new Date(q.created_at).toLocaleDateString()}</span></p>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <p className="text-xs text-center text-[#5C5C5C] mt-6 pt-4 border-t">Demo record · format to verify with a scrivener</p>
        {err && <p className="no-print mt-3 text-xs text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">{err}</p>}
      </div>
    </div>
  );
}
