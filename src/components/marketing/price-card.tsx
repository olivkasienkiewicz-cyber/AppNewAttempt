"use client";

import { useLanguage } from "@/context/LanguageContext";
import type { translations } from "@/lib/translations";

type Tier = (typeof translations)["en"]["pricing"]["tiers"][number];

// One hourly price. Services in the first-class offer also show the badge
// and the discounted first-class price.
export function PriceCard({ tier }: { tier: Tier }) {
  const { t } = useLanguage();
  return (
    <div
      className={`rounded-md border bg-white p-6 ${
        tier.firstClassPrice ? "border-[#16B8A7]" : "border-[#0E2A47]/10"
      }`}
    >
      {tier.firstClassPrice && (
        <span className="mb-3 inline-block rounded-full bg-[#0E2A47] px-3 py-1 text-xs font-semibold text-white">
          {t.pricing.offerBadge}
        </span>
      )}
      <p className="text-xs font-semibold uppercase tracking-widest text-[#16B8A7]">{tier.label}</p>
      <div className="my-3 border-t border-dashed border-[#0E2A47]/15" />
      <p className="font-[family-name:var(--font-instrument-serif)] text-4xl text-[#0E2A47]">{tier.price}</p>
      <p className="text-sm text-[#0E2A47]/70">{tier.unit}</p>
      {tier.firstClassPrice && (
        <p className="mt-3 text-sm font-semibold text-[#0E2A47]">
          {tier.firstClassPrice} <span className="font-normal text-[#0E2A47]/70">{t.pricing.offerFirstClass}</span>
        </p>
      )}
      <p className="mt-3 text-sm text-[#12202B]/70">{tier.note}</p>
    </div>
  );
}

export function FirstClassOfferBanner({ className = "" }: { className?: string }) {
  const { t } = useLanguage();
  return (
    <div className={`rounded-md bg-[#0E2A47] p-6 text-white md:p-8 ${className}`}>
      <p className="font-[family-name:var(--font-instrument-serif)] text-3xl text-[#7CD8C5] md:text-4xl">
        {t.pricing.offerTitle}
      </p>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/80">{t.pricing.offerBody}</p>
    </div>
  );
}
