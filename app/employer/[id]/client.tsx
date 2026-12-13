"use client";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { scoreWorker, type Issue } from "@/lib/risk";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import LangSelect from "@/components/LangSelect";
import TranslatedComment from "@/components/TranslatedComment";
import { t } from "@/lib/i18n";
import { useConsoleLang, teamLabel, reasonLabel, formatDate } from "@/lib/console-i18n";
import type { Worker } from "@/lib/types";
import { guardRole } from "@/lib/role-guard";

type Tab = "atrisk" | "visa" | "trends";
type ScoredWorker = ReturnType<typeof scoreWorker> & { worker: Worker; teamName: string };
type Comment = { id: string; worker_id: string; topic: string; score: number; comment: string | null; created_at: string };
type PayslipRow = { month: string; overtime_hours: number | null; overtime_pay: number; net_pay: number };

export default function EmployerClient({ id }: { id: string }) {
  const [lang, setLang] = useConsoleLang();
  const [tab, setTab] = useState<Tab>("atrisk");
  const [employerName, setEmployerName] = useState("");
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [scored, setScored] = useState<ScoredWorker[]>([]);
  const [actions, setActions] = useState<{ worker_id: string; issue_type: string; note: string | null; done_at: string }[]>([]);
  const [trends, setTrends] = useState<{ group_name: string; topic: string; avg_score: number; workers: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [markTarget, setMarkTarget] = useState<{ workerId: string; issue: Issue; suggested: string } | null>(null);
  const [markNote, setMarkNote] = useState("");
  const [marking, setMarking] = useState(false);
  const [showLow, setShowLow] = useState(false);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);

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
      const teamMap = new Map<string, string>((ts ?? []).map((team: { id: string; name: string }) => [team.id, team.name]));

      const [{ data: answers }, { data: activities }, { data: acts }, { data: allPayslips }] = await Promise.all([
        supabase.from("manager_answers").select("*").eq("employer_id", id).order("created_at", { ascending: false }),
        supabase.from("checkin_activity").select("*"),
        supabase.from("actions").select("*").order("done_at", { ascending: false }),
        supabase.from("payslips").select("*").in("worker_id", wlist.length ? wlist.map((w) => w.id) : ["00000000-0000-0000-0000-000000000000"]).order("month", { ascending: false }),
      ]);

      const answerList = (answers ?? []) as Comment[];
      // comments from the last 6 weeks, newest first ("My manager" answers only)
      const since = Date.now() - 42 * 864e5;
      setComments(answerList.filter((a) => a.comment && +new Date(a.created_at) > since));
      const activityMap = new Map<string, string>((activities ?? []).map((a: { worker_id: string; last_checkin_at: string }) => [a.worker_id, a.last_checkin_at]));
      const actionList = (acts ?? []) as { worker_id: string; issue_type: string; done_at: string; done_by: string | null; note: string | null }[];
      setActions(actionList);

      const payslipMap = new Map<string, { thisMonth?: PayslipRow; lastMonth?: PayslipRow }>();
      for (const p of (allPayslips ?? []) as ({ worker_id: string } & PayslipRow)[]) {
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
          actions: actionList.filter((a) => a.worker_id === w.id).map((a) => ({ issue_type: a.issue_type as Issue, done_at: a.done_at, done_by: a.done_by })),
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
    const name = scored.find((s) => s.worker.id === markTarget.workerId)?.worker.display_name ?? "";
    setDoneMessage(t(lang, "console.markedDone", { name }));
    setTimeout(() => setDoneMessage(null), 4000);
    setMarkTarget(null); setMarkNote("");
    await load();
  }

  if (loading) return <div className="mx-auto max-w-5xl px-4 py-8"><p className="text-sm text-[#5C5C5C]">{t(lang, "console.loading")}</p></div>;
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
  const visaGroups = [
    { limit: 30, color: "text-red-700", list: visaWorkers.filter((v) => v.days <= 30) },
    { limit: 60, color: "text-amber-700", list: visaWorkers.filter((v) => v.days > 30 && v.days <= 60) },
    { limit: 90, color: "", list: visaWorkers.filter((v) => v.days > 60) },
  ];

  // Trends grouping
  const trendsByGroup = new Map<string, { topic: string; avg_score: number; workers: number }[]>();
  for (const row of trends) {
    const list = trendsByGroup.get(row.group_name) ?? [];
    list.push({ topic: row.topic, avg_score: Number(row.avg_score), workers: row.workers });
    trendsByGroup.set(row.group_name, list);
  }

  const commentsFor = (workerId: string) => {
    const list = comments.filter((c) => c.worker_id === workerId).slice(0, 3);
    if (list.length === 0) return null;
    return (
      <div className="mt-2 space-y-2">
        {list.map((c) => (
          <div key={c.id}>
            <p className="text-xs text-[#5C5C5C]">{t(lang, `console.topic.${c.topic}`)} {c.score}/5 · {formatDate(lang, c.created_at)}</p>
            <TranslatedComment kind="answer" id={c.id} text={c.comment!} lang={lang} />
          </div>
        ))}
      </div>
    );
  };

  const levelBadge = (level: string) => {
    if (level === "High") return "bg-[#E85D04] text-white border-[#E85D04]";
    if (level === "Medium") return "bg-amber-400 text-[#1A1A1A] border-amber-400";
    return "bg-gray-200 text-[#5C5C5C] border-gray-200";
  };

  return (
    <div lang={lang} className="mx-auto max-w-5xl px-4 py-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-oswald font-bold uppercase text-2xl tracking-wide">{employerName || t(lang, "console.employer")} · {t(lang, "console.dashboard")}</h1>
          <p className="text-sm text-[#5C5C5C] mt-1">{t(lang, "console.refreshNote")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/employer/${id}/payslips`} className="text-sm font-medium border rounded-md px-3 bg-white hover:bg-[#FFFAF2] min-h-[36px] flex items-center">{t(lang, "console.upload.title")}</Link>
          <LangSelect lang={lang} onChange={setLang} />
        </div>
      </div>

      <div className="flex gap-2 mt-4">
        {(["atrisk", "visa", "trends"] as Tab[]).map((k) => (
          <button key={k} onClick={() => setTab(k)} className={`px-4 py-2 rounded-md text-sm font-medium border min-h-[36px] ${tab === k ? "bg-[#1A1A1A] text-white border-[#1A1A1A]" : "bg-white hover:bg-[#FFFAF2]"}`}>
            {t(lang, `console.tabs.${k}`)}
          </button>
        ))}
      </div>

      {err && <p className="mt-3 text-xs text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">{err}</p>}

      {doneMessage && <p role="status" className="mt-3 text-sm text-green-800 bg-green-50 border border-green-200 rounded-md px-3 py-2">{doneMessage}</p>}

      {tab === "atrisk" && (
        <div className="mt-6 space-y-4">
          <Card>
            <CardContent className="p-3 flex gap-4 text-sm">
              <span><strong className="text-[#E85D04]">{high}</strong> {t(lang, "console.level.High")}</span>
              <span><strong className="text-amber-600">{medium}</strong> {t(lang, "console.level.Medium")}</span>
              <span><strong className="text-[#5C5C5C]">{low}</strong> {t(lang, "console.level.Low")}</span>
              <span className="ml-auto text-xs text-[#5C5C5C]">{t(lang, "console.workers", { n: String(scored.length) })}</span>
            </CardContent>
          </Card>

          {atRisk.length === 0 && <p className="text-sm text-[#5C5C5C] py-4">{t(lang, "console.noAtRisk")}</p>}

          {atRisk.map((s) => {
            const doneNotes = actionsByWorker.get(s.worker.id) ?? [];
            return (
              <Card key={s.worker.id}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm">{s.worker.display_name} <span className="text-xs text-[#5C5C5C] font-normal">· {teamLabel(lang, s.teamName)}</span></p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge className={levelBadge(s.level)}>{t(lang, `console.level.${s.level}`)}</Badge>
                        <span className="text-xs text-[#5C5C5C]">{t(lang, "console.points", { n: String(s.points) })}</span>
                      </div>
                      {s.signals.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {s.signals.map((signal, i) => <span key={i} className="text-xs bg-[#FFFAF2] border rounded-full px-2 py-0.5">{reasonLabel(lang, signal)}</span>)}
                        </div>
                      )}
                      {commentsFor(s.worker.id)}
                      {s.issue && <p className="text-sm font-semibold mt-2">→ {t(lang, `console.action.${s.issue}`)}</p>}
                      <p className="text-xs text-[#5C5C5C] mt-1">{t(lang, "console.cost")}</p>
                      {doneNotes.length > 0 && <p className="text-xs text-green-700 mt-1">{t(lang, "console.done")} · {doneNotes[0].note ?? t(lang, "console.noNote")}</p>}
                    </div>
                    {s.issue && (
                      <Button size="sm" onClick={() => setMarkTarget({ workerId: s.worker.id, issue: s.issue!, suggested: s.action ?? "" })} className="shrink-0 min-h-[36px]">{t(lang, "console.markDone")}</Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {doingFine.length > 0 && (
            <div>
              <button onClick={() => setShowLow(!showLow)} className="text-sm text-[#5C5C5C] hover:text-[#1A1A1A] mt-2">{t(lang, "console.doingFine", { n: String(doingFine.length) })} {showLow ? "▲" : "▼"}</button>
              {showLow && (
                <div className="mt-2 space-y-2">
                  {doingFine.map((s) => (
                    <Card key={s.worker.id}>
                      <CardContent className="p-3">
                        <div className="flex items-center gap-2">
                        <p className="text-sm font-medium">{s.worker.display_name} <span className="text-xs text-[#5C5C5C]">· {teamLabel(lang, s.teamName)}</span></p>
                        <Badge className={levelBadge(s.level)}>{t(lang, `console.level.${s.level}`)}</Badge>
                        {actionsByWorker.has(s.worker.id) && <span className="text-xs text-green-700">{t(lang, "console.done")} · {actionsByWorker.get(s.worker.id)![0].note ?? t(lang, "console.noNote")}</span>}
                        <span className="text-xs text-[#5C5C5C] ml-auto">{t(lang, "console.points", { n: String(s.points) })}</span>
                        </div>
                        {commentsFor(s.worker.id)}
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
          {visaWorkers.length === 0 && <p className="text-sm text-[#5C5C5C]">{t(lang, "console.visaNone")}</p>}
          {visaGroups.filter((group) => group.list.length > 0).map((group) => (
            <Card key={group.limit}>
              <CardHeader><CardTitle className={`text-sm ${group.color}`}>{t(lang, "console.visaWithin", { days: String(group.limit), n: String(group.list.length) })}</CardTitle></CardHeader>
              <CardContent className="space-y-1">
                {group.list.map((v) => (
                  <p key={v.worker.id} className="text-sm">{v.worker.display_name} — {t(lang, "console.daysLeft", { n: String(v.days) })} <span className="text-xs text-[#5C5C5C]">· {v.worker.visa_expiry_date}</span></p>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {tab === "trends" && (
        <div className="mt-6">
          {trends.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-center">
                <p className="text-2xl">🔒</p>
                <p className="text-sm font-medium mt-2">{t(lang, "console.trendHidden")}</p>
                <p className="text-xs text-[#5C5C5C] mt-1">{t(lang, "console.trendRule")}</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {Array.from(trendsByGroup.entries()).map(([group, rows]) => (
                <Card key={group}>
                  <CardHeader><CardTitle className="text-sm">{teamLabel(lang, group)} <span className="text-xs font-normal text-[#5C5C5C]">· {t(lang, "console.workers", { n: String(rows[0]?.workers ?? 0) })}</span></CardTitle></CardHeader>
                  <CardContent className="space-y-2">
                    {rows.map((r) => (
                      <div key={r.topic} className="flex items-center gap-2">
                        <span className="text-xs w-24 shrink-0">{t(lang, `console.topic.${r.topic}`)}</span>
                        <div className="flex-1 h-4 bg-gray-100 rounded-full overflow-hidden">
                          <div className="h-full bg-[#FF810F] rounded-full" style={{ width: `${(r.avg_score / 5) * 100}%` }} />
                        </div>
                        <span className="text-xs w-10 text-right">{r.avg_score}/5</span>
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
            <CardHeader><CardTitle className="text-base">{t(lang, "console.markDone")}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm font-medium">{t(lang, `console.action.${markTarget.issue}`)}</p>
              <input value={markNote} onChange={(e) => setMarkNote(e.target.value)} placeholder={t(lang, "console.noteHint")} className="w-full text-sm border rounded-md px-3 py-2 min-h-[40px]" />
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setMarkTarget(null)}>{t(lang, "console.cancel")}</Button>
                <Button onClick={handleMarkDone} disabled={marking}>{marking ? t(lang, "console.saving") : t(lang, "console.confirm")}</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
