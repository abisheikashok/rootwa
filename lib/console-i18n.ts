"use client";

// Language helpers for the employer and staff screens (Japanese or English).
import { useEffect, useState } from "react";
import { t } from "./i18n";
import type { Signal } from "./risk";

export type ConsoleLang = "en" | "ja";

const STORAGE_KEY = "rootwa.consoleLang";

/** Japanese by default; the choice is remembered across the employer, staff and record pages. */
export function useConsoleLang() {
  const [lang, setLang] = useState<ConsoleLang>("ja");

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "ja") setLang(saved);
  }, []);

  function change(next: ConsoleLang) {
    setLang(next);
    window.localStorage.setItem(STORAGE_KEY, next);
  }

  return [lang, change] as const;
}

/** Translate fixed database values such as team names; unknown values are shown as stored. */
export function teamLabel(lang: ConsoleLang, name: string): string {
  if (name === "Whole company") return t(lang, "console.team.whole");
  const line = name.match(/^Line (.+)$/);
  if (line) return t(lang, "console.team.line", { id: line[1] });
  const floor = name.match(/^Floor (.+)$/);
  if (floor) return t(lang, "console.team.floor", { id: floor[1] });
  return name;
}

export function reasonLabel(lang: ConsoleLang, signal: Signal): string {
  const vars = { ...signal.vars };
  if (vars.topic) vars.topic = t(lang, `console.topic.${vars.topic}`);
  return t(lang, `console.reason.${signal.key}`, vars);
}

export function formatDate(lang: ConsoleLang, value: string | Date): string {
  return new Date(value).toLocaleDateString(lang === "ja" ? "ja-JP" : "en-US");
}

export function doneByLabel(lang: ConsoleLang, doneBy: string | null): string {
  if (doneBy === "Manager") return t(lang, "console.doneBy.manager");
  if (doneBy === "Support staff") return t(lang, "console.doneBy.staff");
  return doneBy ?? "—";
}
