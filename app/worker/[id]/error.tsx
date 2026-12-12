"use client";
export default function WorkerError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-[420px] px-4 py-8">
      <p className="text-sm font-semibold text-red-700">Worker page error</p>
      <pre className="mt-2 text-xs bg-red-50 border border-red-200 rounded-md px-3 py-2 whitespace-pre-wrap break-words">{error.message || String(error)}</pre>
      {error.digest && <p className="text-xs text-[#5C5C5C] mt-1">digest: {error.digest}</p>}
      <button onClick={() => reset()} className="mt-3 text-xs bg-[#FF810F] text-white rounded-md px-3 py-1.5">Try again</button>
    </div>
  );
}
