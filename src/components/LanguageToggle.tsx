"use client";

import { useLanguage } from "@/context/LanguageContext";

// Text "EN | PL" switch. `tone="light"` is for use on dark backgrounds
// (e.g. the homepage hero photo).
export function LanguageToggle({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const { locale, setLocale } = useLanguage();

  const active = tone === "light" ? "text-white" : "text-[#0E2A47]";
  const idle =
    tone === "light"
      ? "text-white/55 hover:text-white"
      : "text-[#0E2A47]/45 hover:text-[#0E2A47]";
  const divider = tone === "light" ? "bg-white/35" : "bg-[#0E2A47]/25";

  const option = (code: "en" | "pl", label: string, aria: string) => (
    <button
      type="button"
      onClick={() => setLocale(code)}
      aria-label={aria}
      aria-pressed={locale === code}
      className={`px-1.5 py-1 text-xs font-semibold tracking-[0.12em] transition-colors ${
        locale === code ? active : idle
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="flex items-center">
      {option("en", "EN", "Switch to English")}
      <span aria-hidden className={`h-3 w-px ${divider}`} />
      {option("pl", "PL", "Switch to Polish")}
    </div>
  );
}
