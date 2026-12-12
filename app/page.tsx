import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { DEMO } from "@/lib/config";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { data: workers, error } = await supabase.from("workers").select("id, display_name, language, nationality").order("display_name");

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="font-oswald font-bold uppercase text-3xl tracking-wide">Rootwa</h1>
      <p className="mt-2 text-[#5C5C5C]">Keep foreign SSW workers through year one. Choose a role to enter the demo.</p>

      {error && <p className="mt-4 text-sm text-red-600">Supabase error: {error.message}</p>}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <RoleCard title="Linh · worker (Vietnamese)" subtitle="Mobile app in her language" href={`/worker/${DEMO.linh}`} accent />
        <RoleCard title="Demo Precision Co. · employer" subtitle="Manufacturing · Aichi" href={`/employer/${DEMO.employer}`} />
        <RoleCard title="Demo Care Home · employer" subtitle="Care · Gifu" href={`/employer/${DEMO.careHome}`} />
        <RoleCard title="Support staff" subtitle="Inbox + risk list + records" href="/staff" />
        <RoleCard title="Admin · reset demo" subtitle="Reset all demo data" href="/admin" muted />
      </div>

      <section className="mt-8">
        <h2 className="font-oswald font-semibold uppercase text-sm tracking-widest text-[#5C5C5C]">All workers (Supabase live check)</h2>
        {!workers ? <p className="mt-2 text-sm text-red-600">Could not load workers.</p>
        : workers.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">No workers found.</p>
        : (
          <ul className="mt-3 flex flex-wrap gap-2">
            {workers.map(w => (
              <li key={w.id}>
                <Link href={`/worker/${w.id}`} className="inline-flex items-center gap-1 rounded-full border bg-white px-3 py-1 text-sm hover:bg-[#FFFAF2]">
                  {w.display_name} <span className="text-[#5C5C5C] text-xs">· {w.language} · {w.nationality}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs text-[#5C5C5C]">{workers ? `${workers.length} workers` : ""} — if you see 15, Supabase is connected.</p>
      </section>
    </div>
  );
}

function RoleCard({ title, subtitle, href, accent, muted }: { title: string; subtitle: string; href: string; accent?: boolean; muted?: boolean }) {
  return (
    <Link href={href} className={`block rounded-lg border p-4 transition hover:shadow-md ${accent ? "bg-[#FF810F] text-white border-[#FF810F] hover:bg-[#e6740e]" : muted ? "bg-white hover:bg-[#FFFAF2]" : "bg-white hover:bg-[#FFFAF2]"}`}>
      <CardTitle className={`text-base ${accent ? "text-white" : ""}`}>{title}</CardTitle>
      <p className={`text-sm mt-1 ${accent ? "text-white/90" : "text-[#5C5C5C]"}`}>{subtitle}</p>
    </Link>
  );
}
