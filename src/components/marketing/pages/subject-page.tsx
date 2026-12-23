import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Check } from 'lucide-react';
import { BookTutorButton } from '@/components/marketing/book-tutor-button';
import { JsonLd } from '@/components/marketing/json-ld';
import { SiteFooter } from '@/components/marketing/site-footer';
import { SiteHeader } from '@/components/marketing/site-header';
import { StartBookingButton } from '@/components/marketing/start-booking-button';
import { sql } from '@/lib/db';
import { SITE_URL } from '@/lib/referral-copy';
import { localePath } from '@/lib/site-routes';
import { getSubjectPage, subjectPath, type SubjectPage as Page } from '@/lib/subject-pages';
import { translations, type Locale } from '@/lib/translations';

const serif = 'font-[family-name:var(--font-instrument-serif)]';

const UI = {
  pl: { from: 'od', perHour: 'za godzinę', perPiece: 'za sprawdzenie', prices: 'Pełny cennik', check: 'Zamów sprawdzenie', tutors: 'Twoi korepetytorzy', allTutors: 'Zobacz wszystkich korepetytorów', faq: 'Najczęstsze pytania' },
  en: { from: 'from', perHour: 'per hour', perPiece: 'per check', prices: 'All prices', check: 'Order a check', tutors: 'Your tutors', allTutors: 'See all tutors', faq: 'Common questions' },
} as const;

type Tutor = { id: number; name: string; subject: string; bio: string; photoUrl: string | null };

async function loadTutors(page: Page): Promise<Tutor[]> {
  if (!page.tutorPattern) return [];
  try {
    const rows = await sql`
      SELECT id, name, subject, bio, photo_url FROM tutor_profiles ORDER BY display_order ASC, id ASC
    `;
    return rows
      .map((r) => ({
        id: r.id as number,
        name: r.name as string,
        subject: (r.subject as string | null) ?? '',
        bio: (r.bio as string | null) ?? '',
        photoUrl: (r.photo_url as string | null) ?? null,
      }))
      .filter((tutor) => page.tutorPattern!.test(tutor.subject));
  } catch (err) {
    // The page is still useful without the tutor list.
    console.error('subject page: could not load tutors', err);
    return [];
  }
}

export async function SubjectPage({ slug, locale }: { slug: string; locale: Locale }) {
  const page = getSubjectPage(slug);
  if (!page) notFound();
  const c = page.copy[locale];
  const ui = UI[locale];
  const t = translations[locale];
  const tutors = await loadTutors(page);
  const currency = locale === 'pl' ? 'zł' : 'PLN';

  const cta =
    page.ctaPath === 'login' ? (
      <StartBookingButton label={t.nav.bookFirstClass} className="w-full sm:w-auto" />
    ) : (
      <Link
        href={localePath(locale, page.ctaPath)}
        className="w-full rounded-full bg-[#16B8A7] px-7 py-3.5 text-center text-sm font-semibold text-white transition-colors hover:bg-[#129888] sm:w-auto"
      >
        {ui.check}
      </Link>
    );

  return (
    <main className="min-h-screen bg-[#F7F5F0] text-[#12202B]">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Service',
          name: c.h1,
          description: c.description,
          url: `${SITE_URL}${localePath(locale, subjectPath(slug))}`,
          provider: { '@type': 'Organization', name: 'Studilly', url: SITE_URL },
          areaServed: 'PL',
        }}
      />
      <SiteHeader />

      <section className="mx-auto max-w-4xl px-6 py-16 md:py-20">
        <h1 className={`${serif} text-4xl text-[#0E2A47] md:text-5xl`}>{c.h1}</h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[#12202B]/80">{c.intro}</p>
        <p className="mt-6 text-[#0E2A47]">
          <span className="text-2xl font-semibold">
            {page.priceFrom ? `${ui.from} ` : ''}{page.price} {currency}
          </span>{' '}
          <span className="text-[#12202B]/70">{page.perPiece ? ui.perPiece : ui.perHour}</span>
        </p>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
          {cta}
          <Link
            href={localePath(locale, '/pricing')}
            className="w-full rounded-full border border-[#0E2A47]/25 px-7 py-3.5 text-center text-sm font-semibold text-[#0E2A47] transition-colors hover:border-[#0E2A47] sm:w-auto"
          >
            {ui.prices}
          </Link>
        </div>
      </section>

      <section className="bg-white py-16">
        <div className="mx-auto grid max-w-4xl gap-12 px-6 md:grid-cols-2">
          {c.sections.map((s) => (
            <div key={s.heading}>
              <h2 className={`${serif} text-3xl text-[#0E2A47]`}>{s.heading}</h2>
              <ul className="mt-5 space-y-3">
                {s.items.map((item) => (
                  <li key={item} className="flex gap-3 text-[#12202B]/85">
                    <Check aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-[#16B8A7]" strokeWidth={2} />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {tutors.length > 0 && (
        <section className="mx-auto max-w-4xl px-6 py-16">
          <h2 className={`${serif} text-3xl text-[#0E2A47]`}>{ui.tutors}</h2>
          <div className="mt-8 space-y-10">
            {tutors.map((tutor) => (
              <div key={tutor.id} className="grid gap-5 sm:grid-cols-[96px_1fr]">
                <div className="h-24 w-24 overflow-hidden rounded-full bg-[#7CD8C5]/30">
                  {tutor.photoUrl && (
                    <Image src={tutor.photoUrl} alt={tutor.name} width={96} height={96} className="h-full w-full object-cover" />
                  )}
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-[#0E2A47]">{tutor.name}</h3>
                  <p className="mt-1 text-sm font-medium text-[#0E2A47]/70">{tutor.subject}</p>
                  <p lang="en" className="mt-2 text-sm leading-relaxed text-[#12202B]/80">{tutor.bio}</p>
                  <BookTutorButton tutorName={tutor.name} label={t.home.ctaBookClass} />
                </div>
              </div>
            ))}
          </div>
          <Link href={localePath(locale, '/tutors')} className="mt-10 inline-block font-semibold text-[#0E2A47] underline hover:text-[#16B8A7]">
            {ui.allTutors}
          </Link>
        </section>
      )}

      <section className="bg-white py-16">
        <div className="mx-auto max-w-4xl px-6">
          <h2 className={`${serif} text-3xl text-[#0E2A47]`}>{ui.faq}</h2>
          <dl className="mt-8 space-y-7">
            {c.faq.map((f) => (
              <div key={f.q}>
                <dt className="font-semibold text-[#0E2A47]">{f.q}</dt>
                <dd className="mt-2 leading-relaxed text-[#12202B]/80">{f.a}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-10 flex">{cta}</div>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
