"use client";
import type { ConsoleLang } from "@/lib/console-i18n";

export default function LangSelect({ lang, onChange }: { lang: ConsoleLang; onChange: (lang: ConsoleLang) => void }) {
  return (
    <select
      value={lang}
      onChange={(e) => onChange(e.target.value as ConsoleLang)}
      aria-label="Language / 言語"
      className="text-sm border rounded-md px-2 py-1 bg-white min-h-[36px]"
    >
      <option value="ja">日本語</option>
      <option value="en">English</option>
    </select>
  );
}
