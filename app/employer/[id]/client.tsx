"use client";
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { scoreWorker, type Issue } from "@/lib/risk";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Worker } from "@/lib/types";
import { guardRole } from "@/lib/role-guard";

type Tab = "atrisk" | "visa" | "trends";
type ScoredWorker = ReturnType<typeof scoreWorker> & { worker: Worker; teamName: string };

export default function EmployerClient({ id }: { id: string }) {
  const [tab, setTab] = useState<Tab>("atrisk");
  const [employerName, setEmployerName] = useState("");
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [teams, setTeams] = useState<{ id: string; name: string }[]>([]);
  const [scored, setScored] = useState<ScoredWorker[]>([]);
  const [actions, setActions] = useState<{ worker_id: string; issue_type: string; note: string | null; done_at: string }[]>([]);
  const [trends, setTrends] = useState<{ group_name: string; topic: string; avg_score: number; workers: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [markTarget, setMarkTarget] = useState<{ workerId: string; issue: Issue; suggested: string } | null>(null);
  const [markNote, setMarkNote] = useState("");
  const [marking, setMarking] = useState(false);
  const [showLow, setShowLow] = useState(false);

  const load = useCallback(async () => {
    const guard = await guardRole({ allowedRoles: ["employer","staff","admin"], urlId: id, idKind: "employer" });
    if (!guard.ok) { setLoading(false); return; }
    try {
      const { data: emp } = await supabase.from("employers").select("name").eq("id", id).single();
      if (emp) setEmployerName((emp as { name: string }).name);

      const { data: ws } = await supabase.from("workers").select("*").eq("employer_id", id);
      const wlist = (ws ?? []) as Worker[];
      setWorkers(wlist);

      const { data: ts } = await supabase.from("teams").select("id,name").eq("employer_id", id);
      setTeams((ts ?? []) as { id: string; name: string }[]);
      const teamMap = new Map<string, string>((ts ?? []).map((t: { id: string; name: string }) => [t.id, t.name]));

      const [{ data: answers }, { data: activities }, { data: acts }, { data: allPayslips }] = await Promise.all([
        supabase.from("manager_answers").select("*").eq("employer_id", id),
        supabase.from("checkin_activity").select("*"),
        supabase.from("actions").select("*"),
        supabase.from("payslips").select("*").in("worker_id", wlist.length ? wlist.map((w) => w.id) : ["00000000-0000-0000-0000-000000000000"]).order("month", { ascending: false }),
      ]);

      const answerList = (answers ?? []) as { worker_id: string; topic: string; score: number; created_at: string; comment: string | null }[];
      const activityMap = new Map<string, string>((activities ?? []).map((a: { worker_id: string; last_checkin_at: string }) => [a.worker_id, a.last_checkin_at]));
      const actionList = (acts ?? []) as { worker_id: string; issue_type: string; done_at: string; note: string | null }[];
      setActions(actionList);

      const payslipMap = new Map<string, { thisMonth?: { overtime_hours: number; overtime_pay: number; net_pay: number }; lastMonth?: { overtime_hours: number; overtime_pay: number; net_pay: number } }>();
      for (const p of (allPayslips ?? []) as { worker_id: string; overtime_hours: number; overtime_pay: number; net_pay: number }[]) {
        const entry = payslipMap.get(p.worker_id) ?? {};
        if (!entry.thisMonth) entry.thisMonth = p;
        else if (!entry.lastMonth) entry.lastMonth = p;
        payslipMap.set(p.worker_id, entry);
      }

      const { data: trendsData } = await supabase.rpc("team_trends", { p_employer: id });
      setTrends((trendsData ?? []) as { group_name: string; topic: string; avg_score: number; workers: number }[]);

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
  }, [id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const iv = setInterval(load, 5000);
    return () => clearInterval(iv);
  }, [load]);

  async function handleMarkDone() {
    if (!markTarget) return;
    setMarking(true);
    const { error } = await supabase.rpc("mark_done", {
      p_worker: markTarget.workerId,
      p_issue: markTarget.issue,
      p_suggested: markTarget.suggested,
      p_note: markNote.trim() || null,
      p_by: "Manager",
    });
    setMarking(false);
    if (error) { setErr(error.message); return; }
    setMarkTarget(null); setMarkNote("");
    load();
  }

  if (loading) return <div className="mx-auto max-w-5xl px-4 py-8"><p className="text-sm text-[#5C5C5C]">Loading…</p></div>;
  if (err && scored.length === 0) return <div className="mx-auto max-w-5xl px-4 py-8"><p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">{err}</p></div>;

  const high = scored.filter((s) => s.level === "High").length;
  const medium = scored.filter((s) => s.level === "Medium").length;
  const low = scored.filter((s) => s.level === "Low").length;
  const atRisk = scored.filter((s) => s.level !== "Low");
  const doingFine = scored.filter((s) => s.level === "Low");
  const actionsByWorker = new Map<string, { note: string | null; done_at: string }[]>();
  for (const a of actions) {
    const list = actionsByWorker.get(a.worker_id) ?? [];
    list.push({ note: a.note, done_at: a.done_at });
    actionsByWorker.set(a.worker_id, list);
  }

  // Visa grouping
  const now = Date.now();
  const visaWorkers = workers.map((w) => {
    if (!w.visa_expiry_date) return null;
    const days = Math.ceil((+new Date(w.visa_expiry_date) - now) / 864e5);
    return { worker: w, days };
  }).filter((v): v is { worker: Worker; days: number } => v !== null && v.days <= 90);
  visaWorkers.sort((a, b) => a.days - b.days);
  const visa30 = visaWorkers.filter((v) => v.days <= 30);
  const visa60 = visaWorkers.filter((v) => v.days > 30 && v.days <= 60);
  const visa90 = visaWorkers.filter((v) => v.days > 60 && v.days <= 90);

  // Trends grouping
  const trendsByGroup = new Map<string, { topic: string; avg_score: number; workers: number }[]>();
  for (const t of trends) {
    const list = trendsByGroup.get(t.group_name) ?? [];
    list.push({ topic: t.topic, avg_score: Number(t.avg_score), workers: t.workers });
    trendsByGroup.set(t.group_name, list);
  }

  const levelBadge = (level: string) => {
    if (level === "High") return "bg-[#E85D04] text-white border-[#E85D04]";
    if (level === "Medium") return "bg-amber-400 text-[#1A1A1A] border-amber-400";
    return "bg-gray-200 text-[#5C5C5C] border-gray-200";
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <h1 className="font-oswald font-bold uppercase text-2xl tracking-wide">{employerName || "Employer"} · At-risk dashboard</h1>
      <p className="text-sm text-[#5C5C5C] mt-1">Replacement cost at risk shown per worker. Data refreshes every 5 seconds.</p>

      <div className="flex gap-2 mt-4">
        {(["atrisk", "visa", "trends"] as Tab[]).map((k) => (
          <button key={k} onClick={() => setTab(k)} className={`px-4 py-2 rounded-md text-sm font-medium border min-h-[36px] ${tab === k ? "bg-[#1A1A1A] text-white border-[#1A1A1A]" : "bg-white hover:bg-[#FFFAF2]"}`}>
            {k === "atrisk" ? "At-risk" : k === "visa" ? "Visa" : "Team trends"}
          </button>
        ))}
      </div>

      {err && <p className="mt-3 text-xs text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">{err}</p>}

      {tab === "atrisk" && (
        <div className="mt-6 space-y-4">
          <Card>
            <CardContent className="py-3 flex gap-4 text-sm">
              <span><strong className="text-[#E85D04]">{high}</strong> High</span>
              <span><strong className="text-amber-600">{medium}</strong> Medium</span>
              <span><strong className="text-[#5C5C5C]">{low}</strong> Low</span>
              <span className="ml-auto text-xs text-[#5C5C5C]">{scored.length} workers</span>
            </CardContent>
          </Card>

          {atRisk.length === 0 && <p className="text-sm text-[#5C5C5C] py-4">No workers currently at risk.</p>}

          {atRisk.map((s) => {
            const doneNotes = actionsByWorker.get(s.worker.id) ?? [];
            return (
              <Card key={s.worker.id}>
                <CardContent className="py-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm">{s.worker.display_name} <span className="text-xs text-[#5C5C5C] font-normal">· {s.teamName}</span></p>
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
                      {doneNotes.length > 0 && <p className="text-xs text-green-700 mt-1">Done · {doneNotes[0].note ?? "(no note)"}</p>}
                    </div>
                    {s.issue && (
                      <Button size="sm" onClick={() => setMarkTarget({ workerId: s.worker.id, issue: s.issue!, suggested: s.action ?? "" })} className="shrink-0 min-h-[36px]">Mark done</Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {doingFine.length > 0 && (
            <div>
              <button onClick={() => setShowLow(!showLow)} className="text-sm text-[#5C5C5C] hover:text-[#1A1A1A] mt-2">Doing fine ({doingFine.length}) {showLow ? "▲" : "▼"}</button>
              {showLow && (
                <div className="mt-2 space-y-2">
                  {doingFine.map((s) => (
                    <Card key={s.worker.id}>
                      <CardContent className="py-3 flex items-center gap-2">
                        <p className="text-sm font-medium">{s.worker.display_name} <span className="text-xs text-[#5C5C5C]">· {s.teamName}</span></p>
                        <Badge className={levelBadge(s.level)}>{s.level}</Badge>
                        <span className="text-xs text-[#5C5C5C] ml-auto">{s.points} pts</span>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {tab === "visa" && (
        <div className="mt-6 space-y-4">
          {visaWorkers.length === 0 && <p className="text-sm text-[#5C5C5C]">No visas expiring within 90 days.</p>}
          {visa30.length > 0 && (
            <Card><CardHeader><CardTitle className="text-sm text-red-700">Within 30 days ({visa30.length})</CardTitle></CardHeader>
              <CardContent className="space-y-1">{visa30.map((v) => <p key={v.worker.id} className="text-sm">{v.worker.display_name} — {v.days} days left <span className="text-xs text-[#5C5C5C]">· {v.worker.visa_expiry_date}</span></p>)}</CardContent></Card>
          )}
          {visa60.length > 0 && (
            <Card><CardHeader><CardTitle className="text-sm text-amber-700">Within 60 days ({visa60.length})</CardTitle></CardHeader>
              <CardContent className="space-y-1">{visa60.map((v) => <p key={v.worker.id} className="text-sm">{v.worker.display_name} — {v.days} days left <span className="text-xs text-[#5C5C5C]">· {v.worker.visa_expiry_date}</span></p>)}</CardContent></Card>
          )}
          {visa90.length > 0 && (
            <Card><CardHeader><CardTitle className="text-sm">Within 90 days ({visa90.length})</CardTitle></CardHeader>
              <CardContent className="space-y-1">{visa90.map((v) => <p key={v.worker.id} className="text-sm">{v.worker.display_name} — {v.days} days left <span className="text-xs text-[#5C5C5C]">· {v.worker.visa_expiry_date}</span></p>)}</CardContent></Card>
          )}
        </div>
      )}

      {tab === "trends" && (
        <div className="mt-6">
          {trends.length === 0 ? (
            <Card>
              <CardContent className="py-6 text-center">
                <p className="text-2xl">🔒</p>
                <p className="text-sm font-medium mt-2">Not enough workers to show a trend privately.</p>
                <p className="text-xs text-[#5C5C5C] mt-1">Team trends require at least 5 workers who answered in the last 6 weeks.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {Array.from(trendsByGroup.entries()).map(([group, rows]) => (
                <Card key={group}>
                  <CardHeader><CardTitle className="text-sm">{group} <span className="text-xs font-normal text-[#5C5C5C]">· {rows[0]?.workers ?? 0} workers</span></CardTitle></CardHeader>
                  <CardContent className="space-y-2">
                    {rows.map((r) => (
                      <div key={r.topic} className="flex items-center gap-2">
                        <span className="text-xs w-20 shrink-0">{r.topic}</span>
                        <div className="flex-1 h-4 bg-gray-100 rounded-full overflow-hidden">
                          <div className="h-full bg-[#FF810F] rounded-full" style={{ width: `${(r.avg_score / 5) * 100}%` }} />
                        </div>
                        <span className="text-xs w-8 text-right">{r.avg_score}/5</span>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {markTarget && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setMarkTarget(null)}>
          <Card className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <CardHeader><CardTitle className="text-base">Mark done</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm font-medium">{markTarget.suggested}</p>
              <input value={markNote} onChange={(e) => setMarkNote(e.target.value)} placeholder="One-line note (e.g. Second kitchen ordered; visit Friday.)" className="w-full text-sm border rounded-md px-3 py-2 min-h-[40px]" />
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
