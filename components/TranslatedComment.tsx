"use client";
// Shows a worker's comment as written, with a machine translation underneath.
import { useEffect, useState } from "react";
import { t } from "@/lib/i18n";
import type { ConsoleLang } from "@/lib/console-i18n";

type Kind = "answer" | "question";

// One request per comment and language, even though the screens refresh often.
const requests = new Map<string, Promise<string>>();

function translate(kind: Kind, id: string, target: ConsoleLang): Promise<string> {
  const key = `${kind}:${id}:${target}`;
  let request = requests.get(key);
  if (!request) {
    request = fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, id, target }),
    }).then(async (response) => {
      if (!response.ok) throw new Error("Translation failed");
      return ((await response.json()) as { translated: string }).translated;
    });
    request.catch(() => requests.delete(key));
    requests.set(key, request);
  }
  return request;
}

export default function TranslatedComment({ kind, id, text, lang }: { kind: Kind; id: string; text: string; lang: ConsoleLang }) {
  const [translated, setTranslated] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setTranslated(null);
    setFailed(false);
    translate(kind, id, lang)
      .then((result) => { if (active) setTranslated(result); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [kind, id, lang]);

  return (
    <div className="mt-1">
      <p className="text-sm">“{text}”</p>
      {translated === null && !failed && <p className="text-xs text-[#5C5C5C]">{t(lang, "console.translating")}</p>}
      {translated !== null && translated !== text.trim() && (
        <p className="text-sm border-l-2 border-[#FF810F] pl-2 mt-1">
          {translated} <span className="text-xs text-[#5C5C5C]">({t(lang, "console.machineTranslation")})</span>
        </p>
      )}
      {failed && <p className="text-xs text-[#5C5C5C]">{t(lang, "console.translationFailed")}</p>}
    </div>
  );
}
