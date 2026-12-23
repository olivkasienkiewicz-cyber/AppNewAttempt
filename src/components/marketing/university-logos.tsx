"use client";

import Image from "next/image";
import { useLanguage } from "@/context/LanguageContext";

// Where our tutors study. Sizes are display pixels, picked so the logos look
// equally heavy next to each other; the files are about twice as large.
// To remove a logo, delete its line and add the name to t.home.universities.
const LOGOS = [
  { src: "/brand/universities/ucl.png", name: "UCL", width: 110, height: 40 },
  { src: "/brand/universities/kings.png", name: "King's College London", width: 79, height: 60 },
  { src: "/brand/universities/toronto.png", name: "University of Toronto", width: 92, height: 68 },
  { src: "/brand/universities/vanderbilt.png", name: "Vanderbilt University", width: 212, height: 46 },
  { src: "/brand/universities/esade.png", name: "ESADE", width: 95, height: 30 },
  { src: "/brand/universities/bocconi.png", name: "Bocconi", width: 153, height: 32 },
  { src: "/brand/universities/cbs.png", name: "Copenhagen Business School", width: 107, height: 38 },
  { src: "/brand/universities/amsterdam.png", name: "Universiteit van Amsterdam", width: 195, height: 44 },
];

function Logo({ logo, hidden }: { logo: (typeof LOGOS)[number]; hidden?: boolean }) {
  return (
    <Image
      src={logo.src}
      alt={hidden ? "" : logo.name}
      width={logo.width}
      height={logo.height}
      unoptimized
      className="max-w-none shrink-0"
      style={{ width: logo.width, height: logo.height }}
    />
  );
}

export function UniversityLogos() {
  const { t } = useLanguage();
  return (
    <section className="border-b border-[#0E2A47]/10 bg-white py-12">
      <div className="mx-auto max-w-6xl px-6 text-center">
        <h2 className="text-sm font-semibold text-[#0E2A47]">{t.home.universitiesHeading}</h2>
        {/* Phones: one slowly sliding row. With reduced motion it can be swiped instead. */}
        <div className="-mx-6 mt-6 overflow-hidden motion-reduce:overflow-x-auto md:hidden">
          <ul className="flex w-max animate-[marquee_40s_linear_infinite] items-center motion-reduce:animate-none">
            {[...LOGOS, ...LOGOS].map((logo, i) => (
              <li key={`${logo.src}-${i}`} aria-hidden={i >= LOGOS.length} className="px-5">
                <Logo logo={logo} hidden={i >= LOGOS.length} />
              </li>
            ))}
          </ul>
        </div>
        {/* Desktop: all logos at once */}
        <ul className="mx-auto mt-8 hidden max-w-3xl flex-wrap items-center justify-center gap-x-12 gap-y-8 md:flex">
          {LOGOS.map((logo) => (
            <li key={logo.src}>
              <Logo logo={logo} />
            </li>
          ))}
        </ul>
        <p className="mt-7 text-sm text-[#12202B]/70">
          {t.home.universitiesAlso} {t.home.universities.join(", ")}
        </p>
      </div>
    </section>
  );
}
