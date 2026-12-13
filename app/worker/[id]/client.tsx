"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { t, LANG_LABEL, type Lang } from "@/lib/i18n";
import { explainPayslip, formatMonth, formatYen, formatYenAbs, isMonthBefore } from "@/lib/payslip";
import { Button } from "@/components/ui/button";
import type { Worker, Payslip } from "@/lib/types";
import { guardRole } from "@/lib/role-guard";

type Tab = "payslip" | "checkin" | "feed";
type Visibility = "group_only" | "staff" | "manager";
type Topic = "pay" | "hours" | "housing" | "supervisor";

const TOPICS: Topic[] = ["pay", "hours", "housing", "supervisor"];
const FACES = ["😞", "😐", "🙂", "😊", "😄"];

type AnswerDraft = { score: number | null; comment: string; visibility: Visibility };

// Actions can also be about a missed check-in or the visa, which are not check-in topics.
const issueLabel = (lang: Lang, issue: string) =>
  t(lang, (TOPICS as string[]).includes(issue) ? `checkin.topics.${issue}` : `checkin.otherIssues.${issue}`);

function defaultDraft(): AnswerDraft { return { score: null, comment: "", visibility: "staff" }; }
export default function WorkerClient({ id, initialTab = "payslip" }: { id: string; initialTab?: Tab }) {
  const [tab, setTab] = useState<Tab>(initialTab);  
  const [worker, setWorker] = useState<Worker | null>(null);
  const [employerName, setEmployerName] = useState("");
  const [lang, setLang] = useState<Lang>("en");
  const [payslips, setPayslips] = useState<Payslip[]>([]); // newest first
  const [monthIndex, setMonthIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  // payslip ask
  const [askKey, setAskKey] = useState<string | null>(null);
  const [askText, setAskText] = useState("");
  const [askSending, setAskSending] = useState(false);
  const [askSent, setAskSent] = useState<string | null>(null);

  // check-in
  const [drafts, setDrafts] = useState<Record<Topic, AnswerDraft>>(() => Object.fromEntries(TOPICS.map((k) => [k, defaultDraft()])) as Record<Topic, AnswerDraft>);
  const [submitting, setSubmitting] = useState(false);
  const [thankYou, setThankYou] = useState(false);
  const [pendingHelped, setPendingHelped] = useState<{ id: string; issue: string } | null>(null);

  // feed
  const [notifications, setNotifications] = useState<{ id: string; payload: Record<string, unknown>; created_at: string; read: boolean }[]>([]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const loadWorker = useCallback(async () => {
    const guard = await guardRole({ allowedRoles: ["worker","staff","admin"], urlId: id, idKind: "worker" });
    if (!guard.ok) { setLoading(false); return; }
    setLoading(true); setErr(null);
    try {
      const { data: w, error: e1 } = await supabase.from("workers").select("*").eq("id", id).single();
      if (e1) { setErr(e1.message); setLoading(false); return; }
      const ww = w as Worker;
      setWorker(ww);
      setLang((ww.language as Lang) || "en");
      if (ww.employer_id) {
        const { data: emp } = await supabase.from("employers").select("name").eq("id", ww.employer_id).single();
        if (emp) setEmployerName((emp as { name: string }).name);
      }
      const { data: ps, error: e2 } = await supabase.from("payslips").select("*").eq("worker_id", id).order("month", { ascending: false });
      if (e2) setErr(e2.message);
      else setPayslips((ps ?? []) as Payslip[]);
      refreshNotifications();
      refreshHelped();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : String(e));
    }
    setLoading(false);
  }, [id]);

  async function refreshNotifications() {
    const { data: notifs } = await supabase.from("notifications").select("*").eq("worker_id", id).order("created_at", { ascending: false });
    if (notifs) {
      setNotifications(notifs as { id: string; payload: Record<string, unknown>; created_at: string; read: boolean }[]);
      setUnreadCount((notifs as { read: boolean }[]).filter((n) => !n.read).length);
    }
  }

  async function refreshHelped() {
    const { data: acts } = await supabase.from("actions").select("id,issue_type,helped").eq("worker_id", id).is("helped", null).order("done_at", { ascending: false }).limit(1);
    if (acts && (acts as { id: string; issue_type: string; helped: boolean | null }[]).length > 0) {
      const a = (acts as { id: string; issue_type: string }[])[0];
      setPendingHelped({ id: a.id, issue: a.issue_type });
    } else {
      setPendingHelped(null);
    }
  }

  useEffect(() => { loadWorker(); }, [loadWorker]);

  // poll feed
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const iv = setInterval(refreshNotifications, 3000);
    return () => clearInterval(iv);
  }, [id]);

  async function changeLang(newLang: Lang) {
    setLang(newLang);
    await supabase.from("workers").update({ language: newLang }).eq("id", id);
  }

  async function sendQuestion(lineKey: string) {
    if (!askText.trim() || !current) return;
    setAskSending(true);
    const { error } = await supabase.from("payslip_questions").insert({ payslip_id: current.id, worker_id: id, line_key: lineKey, text: askText.trim() });
    setAskSending(false);
    if (error) { setErr(error.message); return; }
    setAskSent(lineKey); setAskKey(null); setAskText("");
    setTimeout(() => setAskSent(null), 3000);
  }

  async function submitCheckin() {
    const incomplete = TOPICS.filter((k) => drafts[k].score == null);
    if (incomplete.length > 0) { setErr(t(lang, "checkin.pleaseRate", { topics: incomplete.map((k) => issueLabel(lang, k)).join(", ") })); return; }
    setSubmitting(true); setErr(null);
    const p_answers = TOPICS.map((topic) => ({ topic, score: drafts[topic].score!, comment: drafts[topic].comment.trim() || null, visibility: drafts[topic].visibility }));
    const { error } = await supabase.rpc("submit_checkin", { p_worker: id, p_answers });
    setSubmitting(false);
    if (error) { setErr(error.message); return; }
    setThankYou(true);
    setDrafts(Object.fromEntries(TOPICS.map((k) => [k, defaultDraft()])) as Record<Topic, AnswerDraft>);
    refreshHelped();
    setTimeout(() => setThankYou(false), 4000);
  }

  async function answerHelped(helped: boolean) {
    if (!pendingHelped) return;
    const { error } = await supabase.rpc("answer_helped", { p_action: pendingHelped.id, p_helped: helped });
    if (error) { setErr(error.message); return; }
    setPendingHelped(null);
  }

  async function openFeed() {
    setTab("feed");
    const unread = notifications.filter((n) => !n.read);
    for (const n of unread) {
      await supabase.from("notifications").update({ read: true }).eq("id", n.id);
    }
    if (unread.length > 0) refreshNotifications();
  }

  if (loading) return <div className="mx-auto max-w-[420px] px-4 py-8"><p className="text-sm text-[#5C5C5C]">{t(lang, "common.loading")}</p></div>;
  if (err && !worker) return <div className="mx-auto max-w-[420px] px-4 py-8"><p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">{err}</p></div>;
  if (!worker) return <div className="mx-auto max-w-[420px] px-4 py-8"><p className="text-sm">{t(lang, "common.workerNotFound")}</p></div>;

  const current = payslips[monthIndex] ?? null;
  const previous = payslips[monthIndex + 1] ?? null; // the payslip it is compared with
  const explained = current ? explainPayslip({ current, previous, hourlyRate: worker.hourly_rate }) : null;

  // "Last month" only when that is true; otherwise name the month being compared with.
  const isLastMonth = !!current && !!previous && monthIndex === 0 && isMonthBefore(previous.month, current.month);
  const compared = (amount: number) =>
    isLastMonth || !previous
      ? t(lang, "common.lastMonth", { amount: formatYenAbs(amount) })
      : `${formatMonth(previous.month, lang)}: ${formatYenAbs(amount)}`;

  function showMonth(index: number) {
    setMonthIndex(index);
    setAskKey(null); setAskText(""); setAskSent(null);
  }

  return (
    <div className="mx-auto max-w-[420px] bg-white min-h-[calc(100vh-6rem)] rounded-xl border shadow-sm overflow-hidden">
      <div className="bg-[#FFFAF2] border-b px-4 py-3 flex items-center justify-between">
        <div>
          <p className="font-semibold text-sm">{worker.display_name} <span className="text-[#5C5C5C] font-normal text-xs">· {employerName}</span></p>
          <p className="text-xs text-[#5C5C5C]">{t(lang, "common.free")}</p>
        </div>
        <select value={lang} onChange={(e) => changeLang(e.target.value as Lang)} className="text-xs border rounded-md px-2 py-1 bg-white min-h-[32px]">
          {(Object.keys(LANG_LABEL) as Lang[]).map((l) => <option key={l} value={l}>{LANG_LABEL[l]}</option>)}
        </select>
      </div>

      <div className="flex border-b">
        <button onClick={() => setTab("payslip")} className={`flex-1 py-3 text-sm font-medium ${tab === "payslip" ? "text-[#FF810F] border-b-2 border-[#FF810F]" : "text-[#5C5C5C]"}`}>{t(lang, "payslip.title")}</button>
        <button onClick={() => setTab("checkin")} className={`flex-1 py-3 text-sm font-medium ${tab === "checkin" ? "text-[#FF810F] border-b-2 border-[#FF810F]" : "text-[#5C5C5C]"}`}>{t(lang, "checkin.title")}</button>
        <button onClick={openFeed} className={`flex-1 py-3 text-sm font-medium relative ${tab === "feed" ? "text-[#FF810F] border-b-2 border-[#FF810F]" : "text-[#5C5C5C]"}`}>
          {t(lang, "feed.title")}
          {unreadCount > 0 && <span className="absolute top-2 right-3 w-2 h-2 bg-red-500 rounded-full" aria-label="unread" />}
        </button>
      </div>

      {err && <p className="mx-4 mt-3 text-xs text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">{err}</p>}

      <div className="px-4 py-4 pb-6">
        {tab === "payslip" && (
          <div className="space-y-4">
            {!current || !explained ? <p className="text-sm text-[#5C5C5C]">{t(lang, "payslip.none")}</p> : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <button type="button" onClick={() => showMonth(monthIndex + 1)} disabled={!previous} aria-label={t(lang, "payslip.olderMonth")} className="border rounded-md min-w-[44px] min-h-[44px] text-lg disabled:opacity-30">‹</button>
                  <select value={monthIndex} onChange={(e) => showMonth(Number(e.target.value))} aria-label={t(lang, "payslip.chooseMonth")} className="flex-1 border rounded-md bg-white text-sm font-medium text-center min-h-[44px] px-2">
                    {payslips.map((p, i) => <option key={p.id} value={i}>{formatMonth(p.month, lang)}</option>)}
                  </select>
                  <button type="button" onClick={() => showMonth(monthIndex - 1)} disabled={monthIndex === 0} aria-label={t(lang, "payslip.newerMonth")} className="border rounded-md min-w-[44px] min-h-[44px] text-lg disabled:opacity-30">›</button>
                </div>
                <div className="text-center py-2">
                  <p className="text-xs uppercase tracking-widest text-[#5C5C5C]">{t(lang, "payslip.lines.net_pay").split(":")[0]}</p>
                  <p className="text-3xl font-bold mt-1">{formatYenAbs(explained.netPay)}</p>
                  {previous && <p className="text-xs text-[#5C5C5C] mt-1">{compared(previous.net_pay)} · {formatYen(explained.netPayDiff)}</p>}
                </div>
                {explained.showChangedBanner && <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-sm font-medium text-amber-900">{t(lang, "payslip.changed")}</div>}
                {explained.overtimeMismatch && <div className="bg-orange-50 border border-orange-200 rounded-lg px-3 py-2 text-sm text-orange-900">{t(lang, "payslip.otMismatch")}</div>}
                <div className="space-y-3">
                  {explained.lines.map((line) => (
                    <div key={line.key} className={`rounded-lg border p-3 ${line.changed ? "border-[#FF810F] bg-[#FFFAF2]" : "bg-white"}`}>
                      <div className="flex justify-between gap-2">
                        <div className="flex-1">
                          <p className="text-xs font-semibold uppercase tracking-wide text-[#5C5C5C]">{t(lang, `payslip.shortTitle.${line.key}`) || line.key.replace(/_/g, " ")}</p>
                          <p className="text-sm mt-1">{t(lang, `payslip.lines.${line.key}`)}</p>
                          {line.key === "overtime_pay" && line.overtimeHours !== undefined && (
                            <p className="text-xs text-[#5C5C5C] mt-1">{isLastMonth && previous && previous.overtime_hours !== null
                              ? t(lang, "common.overtimeHours", { hours: String(line.overtimeHours), last: String(Number(previous.overtime_hours)) })
                              : t(lang, "common.overtimeHoursOnly", { hours: String(line.overtimeHours) })}</p>
                          )}
                          {line.changed && line.diff !== 0 && (
                            <p className={`text-xs font-medium mt-1 ${line.diff > 0 ? "text-amber-700" : "text-[#FF810F]"}`}>{compared(line.prevAmount)} · {formatYen(line.diff)}</p>
                          )}
                        </div>
                        <p className="text-sm font-semibold whitespace-nowrap">{formatYenAbs(line.amount)}</p>
                      </div>
                      {askSent === line.key ? <p className="text-xs text-green-700 mt-2">{t(lang, "payslip.sent")}</p>
                      : askKey === line.key ? (
                        <div className="mt-2 flex gap-2">
                          <input value={askText} onChange={(e) => setAskText(e.target.value)} placeholder={t(lang, "payslip.questionPlaceholder")} className="flex-1 text-sm border rounded-md px-2 py-1 min-h-[36px]" />
                          <Button size="sm" onClick={() => sendQuestion(line.key)} disabled={askSending || !askText.trim()}>{t(lang, "common.send")}</Button>
                          <Button size="sm" variant="ghost" onClick={() => { setAskKey(null); setAskText(""); }}>✕</Button>
                        </div>
                      ) : <button onClick={() => setAskKey(line.key)} className="mt-2 text-xs text-[#FF810F] font-medium hover:underline min-h-[20px]">{t(lang, "payslip.ask")}</button>}
                    </div>
                  ))}
                </div>
                <p className="text-xs text-center text-[#5C5C5C] pt-2 border-t mt-4">{t(lang, "payslip.notAdvice")}</p>
                <p className="text-xs text-center text-[#5C5C5C]">{t(lang, "common.free")}</p>
              </>
            )}
          </div>
        )}

        {tab === "checkin" && (
          <div className="space-y-4">
            {pendingHelped && (
              <div className="bg-[#FFFAF2] border border-[#FF810F]/30 rounded-lg px-3 py-3">
                <p className="text-sm font-medium">{t(lang, "checkin.helped")}</p>
                <p className="text-xs text-[#5C5C5C] mt-1">{t(lang, "checkin.markedDone", { issue: issueLabel(lang, pendingHelped.issue) })}</p>
                <div className="flex gap-2 mt-2">
                  <Button size="sm" onClick={() => answerHelped(true)}>{t(lang, "common.yes")}</Button>
                  <Button size="sm" variant="outline" onClick={() => answerHelped(false)}>{t(lang, "common.no")}</Button>
                </div>
              </div>
            )}
            {thankYou && <div className="bg-green-50 border border-green-200 rounded-lg px-3 py-2 text-sm text-green-800">{t(lang, "checkin.thanks")}</div>}
            {TOPICS.map((topic) => {
              const d = drafts[topic];
              const showOffer = d.score != null && d.score <= 2 && d.visibility === "group_only";
              return (
                <div key={topic} className="rounded-lg border bg-white p-3">
                  <p className="text-sm font-semibold">{t(lang, `checkin.topics.${topic}`)}</p>
                  <div className="flex gap-1 mt-2">
                    {[1,2,3,4,5].map((n) => (
                      <button key={n} onClick={() => setDrafts((prev) => ({ ...prev, [topic]: { ...prev[topic], score: n } }))}
                        className={`flex-1 py-2 rounded-md text-xl border min-h-[44px] ${d.score === n ? "bg-[#FF810F] border-[#FF810F] text-white" : "bg-white hover:bg-[#FFFAF2]"}`} aria-label={t(lang, "checkin.outOfFive", { n: String(n) })} type="button">
                        {FACES[n-1]}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-[#5C5C5C] mt-1 text-center">{d.score == null ? t(lang, "checkin.tapFace") : `${d.score} / 5`}</p>
                  <textarea value={d.comment} onChange={(e) => setDrafts((prev) => ({ ...prev, [topic]: { ...prev[topic], comment: e.target.value } }))}
                    placeholder={t(lang, "checkin.commentPlaceholder")} rows={2} className="mt-2 w-full text-sm border rounded-md px-2 py-1" />
                  <div className="mt-2">
                    <p className="text-xs font-medium text-[#5C5C5C]">{t(lang, "checkin.whoCanSee")}</p>
                    <div className="flex gap-1 mt-1">
                      {(["group_only","staff","manager"] as Visibility[]).map((v) => (
                        <button key={v} type="button" onClick={() => setDrafts((prev) => ({ ...prev, [topic]: { ...prev[topic], visibility: v } }))}
                          className={`flex-1 text-xs px-2 py-1.5 rounded-md border min-h-[36px] ${d.visibility === v ? "bg-[#1A1A1A] text-white border-[#1A1A1A]" : "bg-white"}`}>
                          {t(lang, `checkin.visibility.${v}`)}
                        </button>
                      ))}
                    </div>
                    <p className="text-xs text-[#5C5C5C] mt-1">
                      {t(lang, `checkin.visibilityHelp.${d.visibility}`)}
                    </p>
                  </div>
                  {showOffer && (
                    <div className="mt-2 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
                      <p className="text-xs text-amber-900">{t(lang, "checkin.offerHelp")}</p>
                      <Button size="sm" className="mt-1" onClick={() => setDrafts((prev) => ({ ...prev, [topic]: { ...prev[topic], visibility: "staff" } }))}>{t(lang, "checkin.shareWithStaff")}</Button>
                    </div>
                  )}
                </div>
              );
            })}
            <Button onClick={submitCheckin} disabled={submitting} className="w-full min-h-[44px]">{submitting ? t(lang, "common.sending") : t(lang, "common.send")}</Button>
          </div>
        )}

        {tab === "feed" && (
          <div className="space-y-3">
            {notifications.length === 0 ? <p className="text-sm text-[#5C5C5C] text-center py-4">{t(lang, "feed.none")}</p> : notifications.map((n) => {
              const issue = (n.payload.issue_type as string) ?? "issue";
              const note = (n.payload.note as string) ?? "";
              const msg = t(lang, "feed.actionDone", { issue: issueLabel(lang, issue), note });
              const date = new Date(n.created_at).toLocaleDateString(lang, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
              return (
                <div key={n.id} className={`rounded-lg border p-3 ${!n.read ? "bg-[#FFFAF2] border-[#FF810F]/30" : "bg-white"}`}>
                  <p className="text-sm">{msg}</p>
                  <p className="text-xs text-[#5C5C5C] mt-1">{date}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
