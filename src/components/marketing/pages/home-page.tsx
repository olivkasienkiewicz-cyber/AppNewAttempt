"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { ReferralSection } from "@/components/marketing/referral-section";
import { SubjectLinks } from "@/components/marketing/subject-links";
import { useLanguage } from "@/context/LanguageContext";
import { localePath } from "@/lib/site-routes";

type TutorPreview = {
  id: number;
  name: string;
  subject: string;
  photoUrl: string | null;
};

export function HomePage() {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const { data: session, status } = useSession();

  const role = (session?.user as { role?: 'tutor' | 'student' | 'parent' | null } | undefined)?.role;
  const dashboardHref = role === 'tutor' ? '/tutor' : role === 'student' || role === 'parent' ? '/student' : '/post-login';
  const isSignedIn = status === 'authenticated';

  const goToLogin = () => router.push("/login");
  const goToDashboard = () => router.push(dashboardHref);

  const [tutorPreviews, setTutorPreviews] = useState<TutorPreview[]>([]);
  useEffect(() => {
    fetch('/api/tutor-profiles')
      .then((res) => (res.ok ? res.json() : []))
      .then((data: TutorPreview[]) => setTutorPreviews(data))
      .catch(() => {});
  }, []);
  const heroTutors = tutorPreviews.filter((tutor) => tutor.photoUrl).slice(0, 5);

  return (
    <main className="min-h-screen bg-[#F7F5F0] text-[#12202B]">
      {/* Hero — full-bleed photo with the header sitting on top */}
      <section className="relative isolate overflow-hidden bg-[#0E2A47] text-white">
        <SiteHeader overlay />
        <Image
          src="/brand/hero-students.jpg"
          alt=""
          fill
          sizes="100vw"
          preload
          className="-z-20 scale-105 object-cover object-[55%_center] blur-[1px]"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0E2A47] from-35% via-[#0E2A47]/75 to-[#0E2A47]/25 md:from-0% bg-gradient-to-r md:from-[#0E2A47] md:via-[#0E2A47]/85 md:to-[#0E2A47]/35" />

        <div className="mx-auto flex min-h-[100svh] max-w-6xl flex-col justify-end px-6 pb-12 pt-32 md:min-h-[700px] md:justify-center md:pb-24 md:pt-36">
          <div className="max-w-2xl">
            <span aria-hidden className="block h-px w-14 bg-[#16B8A7]" />
            <h1 className="mt-6 font-[family-name:var(--font-instrument-serif)] text-[2.75rem] leading-[1.04] sm:text-5xl md:text-[4rem]">
              {t.home.heroTitle}{" "}
              <span className="italic text-[#7CD8C5]">{t.home.heroTitleAccent}</span>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-white/80 md:text-lg">
              {t.home.heroSubtitle}
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              {isSignedIn ? (
                <button
                  type="button"
                  onClick={goToDashboard}
                  className="w-full rounded-full bg-[#16B8A7] px-7 py-3.5 text-sm font-semibold text-white shadow-lg shadow-black/20 transition-colors hover:bg-[#129888] sm:w-auto"
                >
                  {role === 'tutor' ? t.nav.myAccount : t.home.ctaBookClass}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={goToLogin}
                  className="w-full rounded-full bg-[#16B8A7] px-7 py-3.5 text-sm font-semibold text-white shadow-lg shadow-black/20 transition-colors hover:bg-[#129888] sm:w-auto"
                >
                  {t.nav.bookFirstClass}
                </button>
              )}
              <Link
                href={localePath(locale, isSignedIn ? "/tutors" : "/pricing")}
                className="w-full rounded-full border border-white/40 px-7 py-3.5 text-center text-sm font-semibold text-white transition-colors hover:border-white hover:bg-white/5 sm:w-auto"
              >
                {isSignedIn ? t.home.ctaFindTutor : t.home.ctaPrices}
              </Link>
            </div>

            <Link href={localePath(locale, "/tutors")} className="group mt-9 flex items-center gap-4">
              {heroTutors.length > 0 && (
                <div className="flex -space-x-2.5">
                  {heroTutors.map((tutor) => (
                    <div
                      key={tutor.id}
                      className="h-10 w-10 overflow-hidden rounded-full bg-[#7CD8C5]/30 ring-2 ring-[#0E2A47]"
                    >
                      <Image
                        src={tutor.photoUrl as string}
                        alt={tutor.name}
                        width={40}
                        height={40}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              )}
              <div className="text-sm leading-tight">
                <p className="font-semibold text-white group-hover:text-[#7CD8C5] transition-colors">
                  {t.home.heroMeetTutors} →
                </p>
                <p className="mt-1 text-white/60">{t.home.heroScores}</p>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Where our tutors study — plain text, no university logos */}
      <section className="border-b border-[#0E2A47]/10 bg-white py-10">
        <div className="mx-auto max-w-6xl px-6 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#12202B]/50">
            {t.home.universitiesHeading}
          </p>
          {/* Phones: one slowly sliding row */}
          <div className="relative mt-5 overflow-hidden md:hidden [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
            <ul className="flex w-max animate-[marquee_40s_linear_infinite] motion-reduce:animate-none">
              {[...t.home.universities, ...t.home.universities].map((name, i) => (
                <li
                  key={`${name}-${i}`}
                  aria-hidden={i >= t.home.universities.length}
                  className="whitespace-nowrap px-4 font-[family-name:var(--font-instrument-serif)] text-xl text-[#0E2A47]/80"
                >
                  {name}
                </li>
              ))}
            </ul>
          </div>
          {/* Desktop: wrapped list */}
          <ul className="mt-5 hidden flex-wrap items-center justify-center gap-x-6 gap-y-3 md:flex">
            {t.home.universities.map((name) => (
              <li
                key={name}
                className="font-[family-name:var(--font-instrument-serif)] text-xl text-[#0E2A47]/80 md:text-2xl"
              >
                {name}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* How it works — swipeable cards on phones, a row of four on desktop */}
      <section className="bg-[#0E2A47] py-20 text-white">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex items-end justify-between gap-4">
            <h2 className="font-[family-name:var(--font-instrument-serif)] text-4xl">
              {t.home.howItWorksHeading}
            </h2>
            <span className="pb-1 text-xs font-semibold uppercase tracking-[0.18em] text-white/50 md:hidden">
              {t.home.swipeHint} →
            </span>
          </div>
          <div className="-mx-6 mt-10 flex snap-x snap-mandatory scroll-px-6 gap-4 overflow-x-auto px-6 pb-2 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden">
            {t.home.steps.map((s) => (
              <div
                key={s.step}
                className="flex min-h-[320px] w-[80%] shrink-0 snap-start flex-col justify-between rounded-3xl border border-[#16B8A7]/45 bg-white/[0.03] p-7 ring-1 ring-[#16B8A7]/20 ring-offset-4 ring-offset-[#0E2A47] sm:w-[55%] md:min-h-[300px] md:w-auto"
              >
                <div>
                  <h3 className="text-xl font-semibold">{s.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-white/70">{s.body}</p>
                </div>
                <span className="font-[family-name:var(--font-instrument-serif)] text-[7rem] leading-none text-[#16B8A7]/40">
                  {s.step}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Subject coverage */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="font-[family-name:var(--font-instrument-serif)] text-3xl text-[#0E2A47]">
            {t.home.subjectsHeading}
          </h2>
          <p className="mt-2 text-[#12202B]/70">{t.home.subjectsSubheading}</p>
          <p className="mt-1 text-sm text-[#12202B]/50">{t.home.additionalServicesNote}</p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {t.home.groups.map((g) => (
              <div
                key={g.group}
                className="rounded-md border border-[#0E2A47]/10 p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-widest text-[#16B8A7]">
                    {g.group}
                  </span>
                  <span className="rounded-full bg-[#7CD8C5]/30 px-2 py-0.5 text-[10px] font-semibold text-[#0E2A47]">
                    {t.home.hlSlBadge}
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#0E2A47]">{g.label}</p>
              </div>
            ))}
          </div>
          <h3 className="mt-12 text-lg font-semibold text-[#0E2A47]">{t.home.subjectPagesHeading}</h3>
          <SubjectLinks className="mt-4" />
        </div>
      </section>

      {/* Meet our tutors */}
      {tutorPreviews.length > 0 && (
        <section className="mx-auto max-w-6xl px-6 py-16">
          <h2 className="font-[family-name:var(--font-instrument-serif)] text-3xl text-[#0E2A47]">
            {t.home.tutorsSectionHeading}
          </h2>
          <p className="mt-2 text-[#12202B]/70">{t.home.tutorsSectionSubheading}</p>
          <div className="mt-6 flex flex-wrap gap-4">
            {tutorPreviews.map((tutor) => (
              <div
                key={tutor.id}
                title={tutor.name}
                className="h-16 w-16 overflow-hidden rounded-full bg-[#7CD8C5]/30"
              >
                {tutor.photoUrl && (
                  <Image
                    src={tutor.photoUrl}
                    alt={tutor.name}
                    width={64}
                    height={64}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
            ))}
          </div>
          <Link
            href={localePath(locale, "/tutors")}
            className="mt-6 inline-block text-sm font-semibold text-[#16B8A7] hover:underline"
          >
            {t.home.tutorsSectionCta} →
          </Link>
        </section>
      )}

      {/* University application support */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="font-[family-name:var(--font-instrument-serif)] text-3xl text-[#0E2A47]">
            {t.home.applicationSupportHeading}
          </h2>
          <p className="mt-2 text-[#12202B]/70">
            {t.home.applicationSupportSubheading}
          </p>
          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            {t.home.applicationServices.map((service) => (
              <div
                key={service.title}
                className="rounded-md border border-[#0E2A47]/10 p-6"
              >
                <h3 className="font-semibold text-[#0E2A47]">{service.title}</h3>
                <p className="mt-2 text-sm text-[#12202B]/70">{service.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Refer a friend */}
      <ReferralSection isSignedIn={isSignedIn} />

      {/* Closing CTA */}
      <section className="mx-auto max-w-6xl px-6 py-20 text-center">
        <h2 className="font-[family-name:var(--font-instrument-serif)] text-3xl text-[#0E2A47]">
          {t.home.closingHeading}
        </h2>
        {isSignedIn ? (
          <button
            type="button"
            onClick={goToDashboard}
            className="mt-6 inline-block rounded-full bg-[#16B8A7] px-8 py-3 text-sm font-semibold text-white hover:bg-[#129888] transition-colors"
          >
            {role === 'tutor' ? t.nav.myAccount : t.home.ctaBookClass}
          </button>
        ) : (
          <button
            type="button"
            onClick={goToLogin}
            className="mt-6 inline-block rounded-full bg-[#16B8A7] px-8 py-3 text-sm font-semibold text-white hover:bg-[#129888] transition-colors"
          >
            {t.nav.bookFirstClass}
          </button>
        )}
      </section>

      <SiteFooter />
    </main>
  );
}
