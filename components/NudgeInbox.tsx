"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { t, type Lang } from "@/lib/i18n";

type Row = {
    id: string; seq: number; sent_at: string;
    workers: { id: string; display_name: string; language: Lang }
};

export default function NudgeInbox() {
    const [rows, setRows] = useState<Row[]>([]);

    const load = async () => {
        const { data } = await supabase
            .from("reminders")
            .select("id, seq, sent_at, workers(id, display_name, language)")
            .order("sent_at", { ascending: false });
        setRows((data as any) ?? []);
    };
    useEffect(() => { load(); }, []);

    const [err, setErr] = useState<string | null>(null);
    const send = async () => {
        const { error } = await supabase.rpc("send_due_reminders", { p_demo: true });
        setErr(error ? error.message : null);
        load();
    };
    // under the button:
    { err && <p className="text-sm text-red-600">{err}</p> }

    return (
        <div className="space-y-4">
            <button onClick={send} className="rounded bg-[#FF810F] px-4 py-2 font-semibold text-white">
                Send reminders now
            </button>

            {/* phone-shaped preview of the messages */}
            <div className="mx-auto w-[320px] space-y-3 rounded-[2rem] border-4 border-neutral-800 bg-[#FFFAF2] p-4">
                {rows.length === 0 && <p className="text-center text-sm text-neutral-500">No messages yet</p>}
                {rows.map(r => (
                    <div key={r.id}>
                        <p className="mb-1 text-xs text-neutral-500">
                            To {r.workers.display_name} · reminder {r.seq} of 3
                        </p>
                        <div className="rounded-2xl rounded-tl-sm bg-white p-3 shadow">
                            <p className="text-sm">{t(r.workers.language, `nudge.${r.seq}`)}</p>
                            <Link href={`/worker/${r.workers.id}?tab=checkin`}
                                className="mt-2 inline-block rounded bg-[#FF810F] px-3 py-1 text-sm text-white">
                                {t(r.workers.language, "nudge.start")}
                            </Link>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}