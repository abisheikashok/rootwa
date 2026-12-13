"use client";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { scoreWorker, type Issue } from "@/lib/risk";
import { MINUTES_SAVED_PER_RECORD } from "@/lib/config";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Worker } from "@/lib/types";
import { guardRole } from "@/lib/role-guard";

type Tab = "inbox" | "risk";
type ScoredWorker = ReturnType<typeof scoreWorker> & { worker: Worker; teamName: string };

export default function StaffClient() {
  const [tab, setTab] = useState<Tab>("inbox");
  const [staffAnswers, setStaffAnswers] = useState<{ id: string; worker_id: string; employer_id: string; topic: string; score: number; comment: string | null; visibility: string; created_at: string }[]>([]);
  const [questions, setQuestions] = useState<{ id: string; worker_id: string; payslip_id: string; line_key: string; text: string | null; status: string; created_at: string }[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [workerMap, setWorkerMap] = useState<Map<string, Worker>>(new Map());
  const [employerMap, setEmployerMap] = useState<Map<string, string>>(new Map());
  const [scored, setScored] = useState<ScoredWorker[]>([]);
  const [hoursSaved, setHoursSaved] = useState(0);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [markTarget, setMarkTarget] = useState<{ workerId: string; issue: Issue; suggested: string } | null>(null);
  const [markNote, setMarkNote] = useState("");
  const [marking, setMarking] = useState(false);
  const [answeringId, setAnsweringId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const guard = await guardRole({ allowedRoles: ["staff","admin"] });
    if (!guard.ok) { setLoading(false); return; }
    try {
      const [{ data: ws }, { data: ts }, { data: es }] = await Promise.all([
        supabase.from("workers").select("*"),
        supabase.from("teams").select("id,name,employer_id"),
        supabase.from("employers").select("id,name"),
      ]);
      const wlist = (ws ?? []) as Worker[];
      setWorkers(wlist);
      setWorkerMap(new Map(wlist.map((w) => [w.id, w])));
      setEmployerMap(new Map(((es ?? []) as { id: string; name: string }[]).map((e) => [e.id, e.name])));
      const teamMap = new Map<string, string>(((ts ?? []) as { id: string; name: string }[]).map((t) => [t.id, t.name]));

      const [{ data: answers }, { data: qs }, { data: records }] = await Promise.all([
        supabase.from("staff_answers").select("*"),
        supabase.from("payslip_questions").select("*").eq("status", "open").order("created_at", { ascending: false }),
        supabase.from("support_records").select("*"),
      ]);
      setStaffAnswers((answers ?? []) as typeof staffAnswers);
      setQuestions((qs ?? []) as typeof questions);

      // hours saved
      const thisMonth = new Date().toISOString().slice(0, 7);
      const recordsThisMonth = ((records ?? []) as { period: string }[]).filter((r) => r.period === thisMonth).length;
      setHoursSaved(recordsThisMonth);

      // risk scoring with staff_answers + openQuestions
      const [{ data: activities }, { data: acts }, { data: allPayslips }] = await Promise.all([
        supabase.from("checkin_activity").select("*"),
        supabase.from("actions").select("*"),
        supabase.from("payslips").select("*").order("month", { ascending: false }),
      ]);
      const answerList = (answers ?? []) as { worker_id: string; topic: string; score: number; created_at: string; comment: string | null }[];
      const activityMap = new Map<string, string>((activities ?? []).map((a: { worker_id: string; last_checkin_at: string }) => [a.worker_id, a.last_checkin_at]));
      const actionList = (acts ?? []) as { worker_id: string; issue_type: string; done_at: string; note: string | null }[];
      const openCountByWorker = new Map<string, number>();
      for (const q of (qs ?? []) as { worker_id: string }[]) openCountByWorker.set(q.worker_id, (openCountByWorker.get(q.worker_id) ?? 0) + 1);
      const payslipMap = new Map<string, { thisMonth?: { overtime_hours: number; overtime_pay: number; net_pay: number }; lastMonth?: { overtime_hours: number; overtime_pay: number; net_pay: number } }>();
      for (const p of (allPayslips ?? []) as { worker_id: string; overtime_hours: number; overtime_pay: number; net_pay: number }[]) {
        const entry = payslipMap.get(p.worker_id) ?? {};
        if (!entry.thisMonth) entry.thisMonth = p;
        else if (!entry.lastMonth) entry.lastMonth = p;
        payslipMap.set(p.worker_id, entry);
      }

      const scoredList: ScoredWorker[] = wlist.map((w) => {
        const workerAnswers = answerList.filter((a) => a.worker_id === w.id).map((a) => ({ topic: a.topic as Issue, score: a.score, created_at: a.created_at, comment: a.comment }));
        const pm = payslipMap.get(w.id);
        const result = scoreWorker({
          answers: workerAnswers,
          thisMonth: pm?.thisMonth,
          lastMonth: pm?.lastMonth,
          hourlyRate: w.hourly_rate,
          lastCheckinAt: activityMap.get(w.id),
          visaExpiry: w.visa_expiry_date ?? undefined,
          renewalStarted: w.renewal_started,
          actions: actionList.filter((a) => a.worker_id === w.id).map((a) => ({ issue_type: a.issue_type as Issue, done_at: a.done_at })),
          openQuestions: openCountByWorker.get(w.id),
        });
        return { ...result, worker: w, teamName: teamMap.get(w.team_id ?? "") ?? "—" };
      });
      scoredList.sort((a, b) => b.points - a.points);
      setScored(scoredList);
      setErr(null);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : String(e));
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function markAnswered(qid: string) {
    setAnsweringId(qid);
    const { error } = await supabase.from("payslip_questions").update({ status: "answered" }).eq("id", qid);
    setAnsweringId(null);
    if (error) setErr(error.message);
    else load();
  }

  async function handleMarkDone() {
    if (!markTarget) return;
    setMarking(true);
    const { error } = await supabase.rpc("mark_done", {
      p_worker: markTarget.workerId,
      p_issue: markTarget.issue,
      p_suggested: markTarget.suggested,
      p_note: markNote.trim() || null,
      p_by: "Support staff",
    });
    setMarking(false);
    if (error) { setErr(error.message); return; }
    setMarkTarget(null); setMarkNote("");
    load();
  }

  const levelBadge = (level: string) => {
    if (level === "High") return "bg-[#E85D04] text-white border-[#E85D04]";
    if (level === "Medium") return "bg-amber-400 text-[#1A1A1A] border-amber-400";
    return "bg-gray-200 text-[#5C5C5C] border-gray-200";
  };

  const lowRiskAnswers = staffAnswers.filter((a) => a.score >= 1 && a.score <= 3);

  if (loading) return <div className="mx-auto max-w-5xl px-4 py-8"><p className="text-sm text-[#5C5C5C]">Loading…</p></div>;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <h1 className="font-oswald font-bold uppercase text-2xl tracking-wide">Support staff console</h1>
      <p className="text-sm text-[#5C5C5C] mt-1">Admin hours saved this month: {(hoursSaved * MINUTES_SAVED_PER_RECORD / 60).toFixed(1)} h <span className="text-xs">· {hoursSaved} records × {MINUTES_SAVED_PER_RECORD} min</span></p>

      <div className="flex gap-2 mt-4">
        {(["inbox", "risk"] as Tab[]).map((k) => (
          <button key={k} onClick={() => setTab(k)} className={`px-4 py-2 rounded-md text-sm font-medium border min-h-[36px] ${tab === k ? "bg-[#1A1A1A] text-white border-[#1A1A1A]" : "bg-white hover:bg-[#FFFAF2]"}`}>
            {k === "inbox" ? "Inbox" : "Risk list"}
          </button>
        ))}
      </div>

      {err && <p className="mt-3 text-xs text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">{err}</p>}

      {tab === "inbox" && (
        <div className="mt-6 space-y-6">
          <div>
            <h2 className="font-semibold text-sm">Shared answers (score 1–3) — {lowRiskAnswers.length}</h2>
            {lowRiskAnswers.length === 0 ? <p className="text-sm text-[#5C5C5C] mt-2">No shared low scores.</p> : (
              <div className="mt-2 space-y-2">
                {lowRiskAnswers.map((a) => {
                  const w = workerMap.get(a.worker_id);
                  const empName = w ? employerMap.get(w.employer_id) ?? "" : "";
                  return (
                    <Card key={a.id}>
                      <CardContent className="py-3">
                        <p className="text-sm font-medium">{w?.display_name ?? a.worker_id} <span className="text-xs text-[#5C5C5C] font-normal">· {empName} · {a.topic} · {a.score}/5 · shared with {a.visibility}</span></p>
                        {a.comment && <p className="text-sm mt-1">“{a.comment}”</p>}
                        <p className="text-xs text-[#5C5C5C] mt-1">{new Date(a.created_at).toLocaleDateString()}</p>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <h2 className="font-semibold text-sm">Open payslip questions — {questions.length}</h2>
            {questions.length === 0 ? <p className="text-sm text-[#5C5C5C] mt-2">No open questions.</p> : (
              <div className="mt-2 space-y-2">
                {questions.map((q) => {
                  const w = workerMap.get(q.worker_id);
                  return (
                    <Card key={q.id}>
                      <CardContent className="py-3 flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium">{w?.display_name ?? q.worker_id} <span className="text-xs text-[#5C5C5C] font-normal">· {q.line_key}</span></p>
                          <p className="text-sm mt-1">{q.text ?? "(no text)"}</p>
                          <p className="text-xs text-[#5C5C5C] mt-1">{new Date(q.created_at).toLocaleDateString()}</p>
                        </div>
                        <Button size="sm" variant="outline" disabled={answeringId === q.id} onClick={() => markAnswered(q.id)} className="shrink-0 min-h-[36px]">{answeringId === q.id ? "…" : "Answered"}</Button>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "risk" && (
        <div className="mt-6 space-y-3">
          {scored.length === 0 ? <p className="text-sm text-[#5C5C5C]">No workers.</p> : scored.map((s) => (
            <Card key={s.worker.id}>
              <CardContent className="py-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    <p className="font-semibold text-sm">{s.worker.display_name} <span className="text-xs text-[#5C5C5C] font-normal">· {employerMap.get(s.worker.employer_id) ?? ""} · {s.teamName}</span></p>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge className={levelBadge(s.level)}>{s.level}</Badge>
                      <span className="text-xs text-[#5C5C5C]">{s.points} pts</span>
                    </div>
                    {s.reasons.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {s.reasons.map((r, i) => <span key={i} className="text-xs bg-[#FFFAF2] border rounded-full px-2 py-0.5">{r}</span>)}
                      </div>
                    )}
                    {s.action && <p className="text-sm font-semibold mt-2">→ {s.action}</p>}
                    <p className="text-xs text-[#5C5C5C] mt-1">Replacement cost at risk: ¥0.6–1.2m</p>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    {s.issue && <Button size="sm" onClick={() => setMarkTarget({ workerId: s.worker.id, issue: s.issue!, suggested: s.action ?? "" })} className="min-h-[36px]">Mark done</Button>}
                    <Link href={`/staff/record/${s.worker.id}`} className="text-xs text-center border rounded-md px-3 py-1.5 hover:bg-[#FFFAF2] min-h-[32px] flex items-center justify-center">Support record</Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {markTarget && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setMarkTarget(null)}>
          <Card className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <CardHeader><CardTitle className="text-base">Mark done</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm font-medium">{markTarget.suggested}</p>
              <input value={markNote} onChange={(e) => setMarkNote(e.target.value)} placeholder="One-line note" className="w-full text-sm border rounded-md px-3 py-2 min-h-[40px]" />
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setMarkTarget(null)}>Cancel</Button>
                <Button onClick={handleMarkDone} disabled={marking}>{marking ? "Saving…" : "Confirm"}</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
