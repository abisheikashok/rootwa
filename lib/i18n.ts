import en from "./i18n/en.json";
import vi from "./i18n/vi.json";
import id from "./i18n/id.json";
import ne from "./i18n/ne.json";
import ja from "./i18n/ja.json";

export type Lang = "en" | "vi" | "id" | "ne" | "ja";

const bundles: Record<Lang, Record<string, unknown>> = { en: en as any, vi: vi as any, id: id as any, ne: ne as any, ja: ja as any };

function get(obj: Record<string, unknown>, path: string): string | undefined {
  const parts = path.split(".");
  let cur: unknown = obj;
  for (const p of parts) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[p];
  }
  return typeof cur === "string" ? cur : undefined;
}

export function t(lang: Lang, key: string, vars?: Record<string, string>): string {
  let s = get(bundles[lang], key) ?? get(bundles.en, key) ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
  return s;
}

export const LANG_LABEL: Record<Lang, string> = {
  en: "English", vi: "Tiếng Việt", id: "Bahasa Indonesia", ne: "नेपाली", ja: "日本語",
};
