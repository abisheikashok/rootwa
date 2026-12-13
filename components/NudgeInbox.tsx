"use client";
// A preview of the check-in messages a worker receives on their phone.
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { t, LANG_LABEL, type Lang } from "@/lib/i18n";
import { DEMO } from "@/lib/config";
import { Button } from "@/components/ui/button";

type Row = {
  id: string;
  seq: number;
  sent_at: string;
  workers: { id: string; display_name: string; language: Lang } | null;
};

export default function NudgeInbox() {
  const [rows, setRows] = useState<Row[]>([]);
  const [selected, setSelected] = useState<string>(DEMO.linh);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("reminders")
      .select("id, seq, sent_at, workers(id, display_name, language)")
      .order("sent_at", { ascending: true })
      .order("seq", { ascending: true });
    if (error) setErr(error.message);
    else setRows((data ?? []) as unknown as Row[]);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function send() {
    setSending(true);
    setErr(null);
    const { error } = await supabase.rpc("send_due_reminders", { p_demo: true });
    if (error) setErr(error.message);
    else await load();
    setSending(false);
  }

  const people = new Map<string, NonNullable<Row["workers"]>>();
  for (const row of rows) if (row.workers) people.set(row.workers.id, row.workers);
  const workers = [...people.values()].sort((a, b) => a.display_name.localeCompare(b.display_name));
  const worker = people.get(selected) ?? workers[0];
  const messages = rows.filter((r) => r.workers && r.workers.id === worker?.id);

  return (
    <div className="space-y-4">
      <p className="text-sm text-[#5C5C5C]">
        What a worker sees when the two-week check-in is due, in their own language. Up to three messages per check-in.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={send} disabled={sending} className="min-h-11">
          {sending ? "Sending…" : "Send reminders now"}
        </Button>
        {worker && (
          <select
            value={worker.id}
            onChange={(e) => setSelected(e.target.value)}
            aria-label="Show messages for"
            className="min-h-11 flex-1 rounded-md border bg-white px-2 text-sm"
          >
            {workers.map((w) => (
              <option key={w.id} value={w.id}>{w.display_name} · {LANG_LABEL[w.language]}</option>
            ))}
          </select>
        )}
      </div>

      {err && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">{err}</p>}

      {/* phone */}
      <div className="mx-auto w-full max-w-[320px] overflow-hidden rounded-[2.5rem] border-[10px] border-[#1A1A1A] bg-[#FFFAF2] shadow-lg">
        <div className="flex items-center gap-3 border-b bg-white px-4 py-3">
          <span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FF810F] font-oswald text-lg font-bold text-white">R</span>
          <div>
            <p className="text-sm font-semibold leading-tight">Rootwa</p>
            <p className="text-xs text-[#5C5C5C]">{worker ? `To ${worker.display_name}` : "Check-in reminders"}</p>
          </div>
        </div>

        <div role="log" lang={worker?.language} className="h-[420px] space-y-4 overflow-y-auto px-3 py-4">
          {!worker && <p className="pt-16 text-center text-sm text-[#5C5C5C]">No messages yet.<br />Press “Send reminders now”.</p>}
          {worker && messages.map((m) => (
            <div key={m.id}>
              <p className="mb-1 text-center text-[11px] text-[#5C5C5C]">
                {new Date(m.sent_at).toLocaleString(worker.language, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
              </p>
              <div className="max-w-[88%] rounded-2xl rounded-tl-sm bg-white p-3 shadow-sm">
                <p className="text-sm">{t(worker.language, `nudge.${m.seq}`)}</p>
                <Link
                  href={`/worker/${worker.id}?tab=checkin`}
                  className="mt-2 block rounded-lg bg-[#FF810F] px-3 py-2 text-center text-sm font-semibold text-white"
                >
                  {t(worker.language, "nudge.start")}
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
