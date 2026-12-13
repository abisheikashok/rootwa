"use client";
// Upload payslips, let the AI read them, check the figures, then save. Never shown to workers.
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { guardRole } from "@/lib/role-guard";
import { filePages } from "@/lib/file-pages";
import { samplePayslips } from "@/lib/sample-payslips";
import { ATTENDANCE_KEYS, PAY_FIELDS, TOTAL_FIELDS, calculateNet, emptyAmounts, wrongTotals, type Amounts, type Extracted, type Group, type TotalKey } from "@/lib/payslip-fields";
import { formatYenAbs } from "@/lib/payslip";
import { t } from "@/lib/i18n";
import { useConsoleLang } from "@/lib/console-i18n";
import LangSelect from "@/components/LangSelect";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { Worker } from "@/lib/types";

type Draft = {
  key: string;
  source: string; // file name, or "sample"
  image: string | null;
  status: "reading" | "ready" | "saving" | "saved";
  readFailed: boolean;
  saveError: string | null;
  workerId: string;
  month: string;
  values: Record<string, string>; // typed text, so half-typed numbers are not lost
  unmapped: string[];
  saveAnyway: boolean;
};

const toNumber = (text: string | undefined) => {
  const n = Number((text ?? "").replace(/[,¥\s]/g, ""));
  return Number.isFinite(n) ? Math.round(n) : 0;
};
const optionalNumber = (text: string | undefined) => (!text?.trim() || !Number.isFinite(Number(text)) ? null : Number(text));
const readTotals = (draft: Draft) =>
  Object.fromEntries(
    TOTAL_FIELDS.map((f) => [f.key, draft.values[f.key]?.trim() ? toNumber(draft.values[f.key]) : null]),
  ) as Record<TotalKey, number | null>;
const monthString = (monthsAgo: number) => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - monthsAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

function blankDraft(source: string, image: string | null): Draft {
  return {
    key: crypto.randomUUID(), source, image, status: "reading", readFailed: false, saveError: null,
    workerId: "", month: "", values: {}, unmapped: [], saveAnyway: false,
  };
}

function fill(draft: Draft, data: Extracted, workers: Worker[]): Draft {
  const matches = workers.filter((w) => data.employee_code && w.employee_code === data.employee_code);
  const values: Record<string, string> = {};
  for (const f of PAY_FIELDS) values[f.key] = String(data.amounts[f.key]);
  for (const k of ATTENDANCE_KEYS) values[k] = data.attendance[k]?.toString() ?? "";
  values.overtime_hours = data.overtime_hours?.toString() ?? "";
  values.printed_net_pay = data.printed_net_pay?.toString() ?? "";
  for (const f of TOTAL_FIELDS) values[f.key] = data.totals[f.key]?.toString() ?? "";
  values.name = data.name ?? "";
  values.employee_code = data.employee_code ?? "";
  values.pay_date = data.pay_date ?? "";
  return {
    ...draft,
    status: "ready",
    workerId: matches.length === 1 ? matches[0].id : "",
    month: data.month ?? "",
    values,
    unmapped: data.unmapped,
  };
}

export default function PayslipUpload({ employerId }: { employerId?: string }) {
  const [lang, setLang] = useConsoleLang();
  const [allowed, setAllowed] = useState(false);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [existing, setExisting] = useState<{ worker_id: string; month: string }[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const load = useCallback(async () => {
    const guard = await guardRole(
      employerId
        ? { allowedRoles: ["employer", "staff", "admin"], urlId: employerId, idKind: "employer" }
        : { allowedRoles: ["staff", "admin"] },
    );
    if (!guard.ok) return;
    let query = supabase.from("workers").select("*").order("display_name");
    if (employerId) query = query.eq("employer_id", employerId);
    const { data: ws, error } = await query;
    if (error) { setErr(error.message); return; }
    const list = (ws ?? []) as Worker[];
    setWorkers(list);
    const { data: ps } = await supabase.from("payslips").select("worker_id, month").in("worker_id", list.map((w) => w.id));
    setExisting((ps ?? []) as { worker_id: string; month: string }[]);
    setAllowed(true);
  }, [employerId]);

  useEffect(() => { load(); }, [load]);

  const update = (key: string, change: (d: Draft) => Draft) => setDrafts((list) => list.map((d) => (d.key === key ? change(d) : d)));

  async function readFiles(files: File[]) {
    setErr(null);
    for (const file of files) {
      let pages;
      try {
        pages = await filePages(file);
      } catch {
        setErr(t(lang, "console.upload.badFile", { name: file.name }));
        continue;
      }
      for (const [index, page] of pages.entries()) {
        const draft = blankDraft(pages.length > 1 ? `${file.name} (${index + 1}/${pages.length})` : file.name, page.image);
        setDrafts((list) => [...list, draft]);
        try {
          const response = await fetch("/api/parse-payslip", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(page),
          });
          if (!response.ok) throw new Error();
          const { extracted } = (await response.json()) as { extracted: Extracted };
          update(draft.key, (d) => fill(d, extracted, workers));
        } catch {
          // The figures can still be typed in by hand while looking at the file.
          const empty: Extracted = {
            employee_code: null, name: null, month: null, pay_date: null, overtime_hours: null, printed_net_pay: null,
            amounts: emptyAmounts(),
            totals: { printed_taxable_total: null, printed_nontaxable_total: null, printed_gross_total: null, printed_deductions_total: null, printed_adjustment_total: null },
            attendance: { days_worked: null, days_absent: null, paid_leave_used: null, paid_leave_left: null }, unmapped: [],
          };
          update(draft.key, (d) => ({ ...fill(d, empty, workers), readFailed: true }));
        }
      }
    }
  }

  function useSample() {
    setDrafts((list) => [...list, ...samplePayslips().map((data) => fill(blankDraft("sample", null), data, workers))]);
  }

  async function save(draft: Draft) {
    update(draft.key, (d) => ({ ...d, status: "saving", saveError: null }));
    const amounts = Object.fromEntries(PAY_FIELDS.map((f) => [f.key, toNumber(draft.values[f.key])])) as Amounts;
    const month = `${draft.month}-01`;
    const { error } = await supabase.from("payslips").upsert(
      {
        worker_id: draft.workerId,
        month,
        ...amounts,
        overtime_hours: optionalNumber(draft.values.overtime_hours),
        ...Object.fromEntries(ATTENDANCE_KEYS.map((k) => [k, optionalNumber(draft.values[k])])),
        pay_date: draft.values.pay_date || null,
        ...readTotals(draft),
        printed_net_pay: draft.values.printed_net_pay?.trim() ? toNumber(draft.values.printed_net_pay) : null,
      },
      { onConflict: "worker_id,month" },
    );
    if (error) { update(draft.key, (d) => ({ ...d, status: "ready", saveError: error.message })); return; }
    setExisting((list) => [...list, { worker_id: draft.workerId, month }]);
    update(draft.key, (d) => ({ ...d, status: "saved" }));
  }

  const backHref = employerId ? `/employer/${employerId}` : "/staff";

  if (!allowed) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8">
        <p className={`text-sm ${err ? "text-red-600" : "text-[#5C5C5C]"}`}>{err ?? t(lang, "console.loading")}</p>
      </div>
    );
  }

  const setValue = (draft: Draft, key: string, value: string) =>
    update(draft.key, (d) => {
      const next = { ...d, values: { ...d.values, [key]: value }, saveAnyway: false };
      if (key !== "employee_code") return next;
      const matches = workers.filter((w) => w.employee_code === value.trim());
      return matches.length === 1 ? { ...next, workerId: matches[0].id } : next;
    });

  const field = (draft: Draft, key: string, label: string, options: { type?: string; wrong?: boolean } = {}) => (
    <label key={key} className="text-xs text-[#5C5C5C]">
      {label}
      <input
        type={options.type ?? "text"}
        inputMode={options.type ? undefined : "decimal"}
        value={draft.values[key] ?? ""}
        onChange={(e) => setValue(draft, key, e.target.value)}
        aria-invalid={options.wrong || undefined}
        className={`mt-0.5 w-full border rounded-md px-2 py-1 text-sm text-[#1A1A1A] min-h-[36px] ${options.type ? "" : "text-right"} ${options.wrong ? "border-red-500 bg-red-50" : ""}`}
      />
    </label>
  );

  // one section of the payslip: its items, then its printed totals
  const section = (draft: Draft, group: Group, wrong: TotalKey[]) => (
    <fieldset className="border rounded-md p-3">
      <legend className="text-sm font-semibold px-1">{t(lang, `console.upload.${group}`)}</legend>
      <div className="grid gap-2 grid-cols-2 sm:grid-cols-4">
        {PAY_FIELDS.filter((f) => f.group === group).map((f) => field(draft, f.key, t(lang, `payslip.shortTitle.${f.key}`)))}
        {TOTAL_FIELDS.filter((f) => f.group === group).map((f) => (
          field(draft, f.key, t(lang, `console.upload.${f.key}`), { wrong: wrong.includes(f.key) })
        ))}
      </div>
    </fieldset>
  );

  return (
    <div lang={lang} className="mx-auto max-w-5xl px-4 py-6">
      <Link href={backHref} className="text-sm text-[#5C5C5C] hover:text-[#1A1A1A]">{t(lang, "console.upload.back")}</Link>
      <div className="flex items-start justify-between gap-3 mt-2">
        <div>
          <h1 className="font-oswald font-bold uppercase text-2xl tracking-wide">{t(lang, "console.upload.title")}</h1>
          <p className="text-sm text-[#5C5C5C] mt-1">{t(lang, "console.upload.intro")}</p>
        </div>
        <LangSelect lang={lang} onChange={setLang} />
      </div>

      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); readFiles(Array.from(e.dataTransfer.files)); }}
        className={`mt-4 rounded-lg border-2 border-dashed p-6 text-center ${dragging ? "border-[#FF810F] bg-[#FFFAF2]" : "bg-white"}`}
      >
        <p className="text-sm">{t(lang, "console.upload.drop")}</p>
        <label className="mt-3 inline-flex items-center justify-center rounded-md bg-[#FF810F] text-white text-sm font-medium px-4 min-h-[44px] cursor-pointer focus-within:ring-2">
          {t(lang, "console.upload.choose")}
          <input
            type="file"
            multiple
            accept="application/pdf,image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(e) => { readFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }}
          />
        </label>
        <Button variant="outline" onClick={useSample} className="ml-2 min-h-[44px]">{t(lang, "console.upload.sample")}</Button>
        <p className="text-xs text-[#5C5C5C] mt-3">{t(lang, "console.upload.privacy")}</p>
      </div>

      {err && <p className="mt-3 text-xs text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">{err}</p>}

      <div className="mt-3 space-y-4">
        {drafts.map((d) => {
          const amounts = Object.fromEntries(PAY_FIELDS.map((f) => [f.key, toNumber(d.values[f.key])])) as Amounts;
          const total = calculateNet(amounts);
          const printed = d.values.printed_net_pay?.trim() ? toNumber(d.values.printed_net_pay) : null;
          const wrong = wrongTotals(amounts, readTotals(d));
          const netMatches = printed !== null && printed === total;
          const matches = netMatches && wrong.length === 0;
          const replaces = existing.some((p) => p.worker_id === d.workerId && p.month.slice(0, 7) === d.month);
          const newest = existing.filter((p) => p.worker_id === d.workerId).map((p) => p.month.slice(0, 7)).sort().pop();
          const canSave = d.status === "ready" && d.workerId && d.month && (matches || d.saveAnyway);
          const title = d.source === "sample" ? t(lang, "console.upload.sampleName") : d.source;

          return (
            <Card key={d.key} className={d.status === "ready" && !matches ? "border-red-400" : ""}>
              <CardContent className="p-4">
                <p className="text-sm font-semibold">
                  {title}
                </p>

                {d.status === "reading" && <p role="status" className="text-sm text-[#5C5C5C] mt-2">{t(lang, "console.upload.reading")}</p>}
                {d.status === "saved" && <p role="status" className="text-sm text-green-800 mt-2">{t(lang, "console.upload.saved")}</p>}

                {(d.status === "ready" || d.status === "saving") && (
                  <div className="mt-2 space-y-3">
                    {d.readFailed && <p className="text-xs text-red-700">{t(lang, "console.upload.readFailed")}</p>}
                    {d.image && (
                      <details>
                        <summary className="text-sm text-[#FF810F] cursor-pointer">{t(lang, "console.upload.viewFile")}</summary>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={d.image} alt={title} className="mt-2 w-full border rounded-md" />
                      </details>
                    )}

                    <div className="grid gap-2 sm:grid-cols-3">
                      {field(d, "pay_date", t(lang, "console.upload.payDate"), { type: "date" })}
                      {field(d, "employee_code", t(lang, "console.upload.code"), { type: "text" })}
                      {field(d, "name", t(lang, "console.upload.name"), { type: "text" })}
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="text-xs text-[#5C5C5C]">
                        {t(lang, "console.worker")}
                        <select value={d.workerId} onChange={(e) => update(d.key, (x) => ({ ...x, workerId: e.target.value }))} className="mt-0.5 w-full border rounded-md px-2 py-1 text-sm text-[#1A1A1A] bg-white min-h-[36px]">
                          <option value="">{t(lang, "console.upload.pickWorker")}</option>
                          {workers.map((w) => <option key={w.id} value={w.id}>{w.display_name} ({w.employee_code ?? "—"})</option>)}
                        </select>
                      </label>
                      <div className="text-xs text-[#5C5C5C]">
                        {t(lang, "console.upload.month")}
                        <div className="flex gap-1 mt-0.5">
                          <input type="month" value={d.month} onChange={(e) => update(d.key, (x) => ({ ...x, month: e.target.value }))} aria-label={t(lang, "console.upload.month")} className="flex-1 border rounded-md px-2 py-1 text-sm text-[#1A1A1A] min-h-[36px]" />
                          {[1, 0].map((ago) => (
                            <button key={ago} type="button" onClick={() => update(d.key, (x) => ({ ...x, month: monthString(ago) }))} className="border rounded-md px-2 bg-white hover:bg-[#FFFAF2]">
                              {t(lang, ago ? "console.upload.lastMonth" : "console.upload.thisMonth")}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {section(d, "earning", wrong)}
                    {section(d, "deduction", wrong)}
                    {section(d, "adjustment", wrong)}
                    <fieldset className="border rounded-md p-3">
                      <legend className="text-sm font-semibold px-1">{t(lang, "console.upload.attendance")}</legend>
                      <div className="grid gap-2 grid-cols-2 sm:grid-cols-4">
                        {ATTENDANCE_KEYS.map((k) => field(d, k, t(lang, `console.upload.${k}`)))}
                        {field(d, "overtime_hours", t(lang, "console.upload.overtimeHours"))}
                      </div>
                    </fieldset>
                    <div className="max-w-xs font-semibold">{field(d, "printed_net_pay", t(lang, "console.upload.printed"), { wrong: printed !== null && !netMatches })}</div>

                    {d.unmapped.length > 0 && <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">{t(lang, "console.upload.unmapped", { items: d.unmapped.join(", ") })}</p>}
                    <p role="status" className={`text-sm rounded-md px-3 py-2 border ${netMatches ? "bg-green-50 border-green-200 text-green-800" : "bg-red-50 border-red-200 text-red-700"}`}>
                      {netMatches
                        ? t(lang, "console.upload.matches", { total: formatYenAbs(total) })
                        : printed === null
                          ? t(lang, "console.upload.noPrinted", { total: formatYenAbs(total) })
                          : t(lang, "console.upload.mismatch", { total: formatYenAbs(total), printed: formatYenAbs(printed) })}
                    </p>
                    {wrong.length > 0 && (
                      <p className="text-sm rounded-md px-3 py-2 border bg-red-50 border-red-200 text-red-700">
                        {t(lang, "console.upload.totalsWrong", { items: wrong.map((k) => t(lang, `console.upload.${k}`)).join(", ") })}
                      </p>
                    )}
                    {!matches && (
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={d.saveAnyway} onChange={(e) => update(d.key, (x) => ({ ...x, saveAnyway: e.target.checked }))} />
                        {t(lang, "console.upload.saveAnyway")}
                      </label>
                    )}
                    {d.workerId && d.month && replaces && <p className="text-xs text-amber-800">{t(lang, "console.upload.replaces")}</p>}
                    {d.workerId && d.month && newest && newest > d.month && <p className="text-xs text-amber-800">{t(lang, "console.upload.older", { month: newest })}</p>}
                    {d.saveError && <p className="text-xs text-red-600">{d.saveError}</p>}

                    <div className="flex gap-2 justify-end">
                      <Button variant="outline" onClick={() => setDrafts((list) => list.filter((x) => x.key !== d.key))}>{t(lang, "console.upload.remove")}</Button>
                      <Button onClick={() => save(d)} disabled={!canSave}>{d.status === "saving" ? t(lang, "console.saving") : t(lang, "console.upload.save")}</Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
