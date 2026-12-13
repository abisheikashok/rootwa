"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import LangSelect from "@/components/LangSelect";
import TranslatedComment from "@/components/TranslatedComment";
import { formatMonth } from "@/lib/payslip";
import { t } from "@/lib/i18n";
import { useConsoleLang, teamLabel, formatDate, doneByLabel } from "@/lib/console-i18n";
import type { Worker } from "@/lib/types";

export default function RecordClient({ workerId }: { workerId: string }) {
  const [lang, setLang] = useConsoleLang();
  const [worker, setWorker] = useState<Worker | null>(null);
  const [employerName, setEmployerName] = useState("");
  const [teamName, setTeamName] = useState("");
  const [answers, setAnswers] = useState<{ id: string; topic: string; score: number; comment: string | null; visibility: string; created_at: string }[]>([]);
  const [actions, setActions] = useState<{ issue_type: string; suggested_text: string | null; note: string | null; done_by: string | null; done_at: string; helped: boolean | null }[]>([]);
  const [questions, setQuestions] = useState<{ id: string; line_key: string; text: string | null; status: string; created_at: string; payslips: { month: string } | null }[]>([]);
  const [checkinTimes, setCheckinTimes] = useState<string[]>([]);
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
          const { data: team } = await supabase.from("teams").select("name").eq("id", ww.team_id).single();
          if (team) setTeamName((team as { name: string }).name);
        }
        const [{ data: sa }, { data: acts }, { data: qs }, { data: ca }] = await Promise.all([
          supabase.from("staff_answers").select("*").eq("worker_id", workerId).order("created_at", { ascending: false }),
          supabase.from("actions").select("*").eq("worker_id", workerId).order("done_at", { ascending: false }),
          supabase.from("payslip_questions").select("*, payslips(month)").eq("worker_id", workerId).order("created_at", { ascending: false }),
          supabase.from("checkin_activity").select("*").eq("worker_id", workerId).single(),
        ]);
        setAnswers((sa ?? []) as typeof answers);
        setActions((acts ?? []) as typeof actions);
        setQuestions((qs ?? []) as typeof questions);
        // check-in times: the latest check-in plus the dates of shared answers
        const times = ((sa ?? []) as { created_at: string }[]).map((a) => a.created_at);
        const last = (ca as { last_checkin_at: string } | null)?.last_checkin_at;
        if (last) times.unshift(last);
        setCheckinTimes(times);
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

  if (loading) return <div className="mx-auto max-w-3xl px-4 py-8"><p className="text-sm text-[#5C5C5C]">{t(lang, "console.loading")}</p></div>;
  if (err && !worker) return <div className="mx-auto max-w-3xl px-4 py-8"><p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">{err}</p></div>;
  if (!worker) return <div className="mx-auto max-w-3xl px-4 py-8"><p className="text-sm">{t(lang, "console.notFound")}</p></div>;

  const period = new Date().toLocaleDateString(lang === "ja" ? "ja-JP" : "en-US", { year: "numeric", month: "long" });
  const checkinDates = Array.from(new Set(checkinTimes.map((time) => formatDate(lang, time))));
  const openQuestions = questions.filter((q) => q.status === "open");

  return (
    <div lang={lang}>
      <style>{`@media print { .no-print { display: none !important; } body { background: white !important; } }`}</style>
      <div className="no-print mx-auto max-w-3xl px-4 py-3 flex items-center justify-between gap-2">
        <Link href="/staff" className="text-sm text-[#5C5C5C] hover:text-[#1A1A1A]">{t(lang, "console.back")}</Link>
        <div className="flex items-center gap-2">
          <LangSelect lang={lang} onChange={setLang} />
          <Button onClick={handlePrint} disabled={printing} className="min-h-[36px]">{printing ? t(lang, "console.saving") : t(lang, "console.print")}</Button>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 py-6 bg-white">
        <h1 className="font-oswald font-bold uppercase text-xl tracking-wide">{t(lang, "console.record")}</h1>
        <p className="text-xs text-[#5C5C5C] mt-1">{t(lang, "console.period", { period, date: formatDate(lang, new Date()) })}</p>

        <Card className="mt-4">
          <CardHeader><CardTitle className="text-sm">{t(lang, "console.worker")}</CardTitle></CardHeader>
          <CardContent className="text-sm space-y-1">
            <p><strong>{worker.display_name}</strong> · {worker.nationality ? t(lang, `console.nationality.${worker.nationality}`).replace("console.nationality.", "") : "—"} · {worker.language.toUpperCase()}</p>
            <p>{t(lang, "console.employerTeam", { employer: employerName, team: teamName ? teamLabel(lang, teamName) : "—" })}</p>
            <p>{t(lang, "console.visaInfo", { type: worker.visa_type, expiry: worker.visa_expiry_date ?? "—", start: worker.start_date ?? "—" })}</p>
          </CardContent>
        </Card>

        <Card className="mt-4">
          <CardHeader><CardTitle className="text-sm">{t(lang, "console.checkins")}</CardTitle></CardHeader>
          <CardContent>
            {checkinDates.length === 0 ? <p className="text-sm text-[#5C5C5C]">{t(lang, "console.noCheckins")}</p> : (
              <ul className="text-sm list-disc pl-4 space-y-1">
                {checkinDates.map((d) => <li key={d}>{d}</li>)}
              </ul>
            )}
            {answers.length > 0 && (
              <div className="mt-3">
                <p className="text-xs font-semibold text-[#5C5C5C]">{t(lang, "console.sharedOnly")}</p>
                <div className="mt-2 space-y-1">
                  {answers.map((a, i) => (
                    <div key={i} className="text-sm">
                      <p>{t(lang, `console.topic.${a.topic}`)} {a.score}/5 · {t(lang, "console.sharedWith", { who: t(lang, `checkin.visibility.${a.visibility}`) })} <span className="text-xs text-[#5C5C5C]">· {formatDate(lang, a.created_at)}</span></p>
                      {a.comment && <TranslatedComment kind="answer" id={a.id} text={a.comment} lang={lang} />}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="mt-4">
          <CardHeader><CardTitle className="text-sm">{t(lang, "console.actionsTaken")}</CardTitle></CardHeader>
          <CardContent>
            {actions.length === 0 ? <p className="text-sm text-[#5C5C5C]">{t(lang, "console.noActions")}</p> : (
              <div className="space-y-2">
                {actions.map((a, i) => (
                  <div key={i} className="text-sm border-b pb-2 last:border-0">
                    <p><strong>{t(lang, `console.topic.${a.issue_type}`)}</strong> — {t(lang, `console.action.${a.issue_type}`)}</p>
                    <p className="text-xs text-[#5C5C5C]">{t(lang, "console.by", { who: doneByLabel(lang, a.done_by) })} · {formatDate(lang, a.done_at)} {a.note ? `· ${t(lang, "console.note")}: “${a.note}”` : ""}</p>
                    {a.helped !== null && <p className="text-xs">{t(lang, "console.helped", { answer: t(lang, a.helped ? "common.yes" : "common.no") })}</p>}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="mt-4">
          <CardHeader><CardTitle className="text-sm">{t(lang, "console.openQuestions")}</CardTitle></CardHeader>
          <CardContent>
            {openQuestions.length === 0 ? <p className="text-sm text-[#5C5C5C]">{t(lang, "console.noQuestions")}</p> : (
              <div className="space-y-1">
                {openQuestions.map((q, i) => (
                  <div key={i} className="text-sm">
                    <p>{t(lang, `payslip.shortTitle.${q.line_key}`)}{q.payslips && ` (${formatMonth(q.payslips.month, lang)})`} <span className="text-xs text-[#5C5C5C]">· {formatDate(lang, q.created_at)}</span></p>
                    {q.text && <TranslatedComment kind="question" id={q.id} text={q.text} lang={lang} />}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <p className="text-xs text-center text-[#5C5C5C] mt-6 pt-4 border-t">{t(lang, "console.footer")}</p>
        {err && <p className="no-print mt-3 text-xs text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">{err}</p>}
      </div>
    </div>
  );
}
