import type { Metadata } from 'next';
import type { Locale } from '@/lib/translations';
import { SITE_URL } from '@/lib/referral-copy';
import { localePath } from '@/lib/site-routes';

type PageSeo = { title: string; description: string };

export const PAGE_SEO: Record<string, Record<Locale, PageSeo>> = {
  '/': {
    pl: {
      title: 'Korepetycje IB online 1:1 – matura międzynarodowa | Studilly',
      description:
        'Korepetycje IB online z matematyki, ekonomii, biologii, chemii, angielskiego i TOK, HL i SL. Wybierz korepetytora i termin, zarezerwuj zajęcia online.',
    },
    en: {
      title: 'IB Tutoring Online 1:1 – HL and SL | Studilly',
      description:
        'Online IB tutoring in Maths, Economics, Biology, Chemistry, English and TOK, HL and SL. Choose your tutor and time, and book online.',
    },
  },
  '/tutors': {
    pl: {
      title: 'Korepetytorzy IB – poznaj nasz zespół | Studilly',
      description:
        'Poznaj korepetytorów Studilly: studentów i absolwentów m.in. UCL, University of Toronto, ESADE i SGH. Zobacz ich przedmioty, wyniki i umów zajęcia.',
    },
    en: {
      title: 'IB Tutors – Meet Our Team | Studilly',
      description:
        'Meet the Studilly tutors: students and graduates of UCL, the University of Toronto, ESADE, SGH and more. See their subjects and results, and book a class.',
    },
  },
  '/pricing': {
    pl: {
      title: 'Cennik korepetycji IB, SAT i aplikacji na studia | Studilly',
      description:
        'Ile kosztują korepetycje IB? Jedna stała stawka za godzinę dla wszystkich przedmiotów HL i SL. Zobacz też ceny SAT, aplikacji na studia i sprawdzania prac.',
    },
    en: {
      title: 'IB Tutoring Prices, SAT and University Applications | Studilly',
      description:
        'How much does IB tutoring cost? One flat hourly rate for every subject, HL and SL. See prices for SAT, university applications and written work checks too.',
    },
  },
  '/opinions': {
    pl: {
      title: 'Opinie o korepetycjach IB | Studilly',
      description: 'Zobacz, co uczniowie mówią o zajęciach z matematyki i ekonomii IB ze Studilly.',
    },
    en: {
      title: 'Student Reviews of Our IB Tutoring | Studilly',
      description: 'Read what students say about their IB Maths and Economics classes with Studilly.',
    },
  },
  '/about': {
    pl: {
      title: 'O nas – platforma korepetycji IB | Studilly',
      description:
        'Studilly łączy uczniów IB z korepetytorami, którzy studiują na czołowych uczelniach. Poznaj założycielkę i dowiedz się, jak powstała platforma.',
    },
    en: {
      title: 'About Us – the IB Tutoring Platform | Studilly',
      description:
        'Studilly connects IB students with tutors from leading universities. Meet the founder and find out how the platform started.',
    },
  },
  '/written-work-check': {
    pl: {
      title: 'Sprawdzanie IA, Extended Essay i eseju TOK | Studilly',
      description:
        'Prześlij IA, Extended Essay, esej lub exhibition TOK i odbierz komentarze według kryteriów IB w ciągu 5 dni roboczych. Stała cena za pracę.',
    },
    en: {
      title: 'IA, Extended Essay and TOK Essay Feedback | Studilly',
      description:
        'Send us your IA, Extended Essay, TOK essay or exhibition and get feedback against the IB criteria within 5 working days. One flat price per piece.',
    },
  },
};

// Title, description, canonical address and the PL/EN pairing for one page.
export function buildMetadata(path: string, locale: Locale, seo: PageSeo = PAGE_SEO[path][locale]): Metadata {
  const url = localePath(locale, path);
  return {
    title: seo.title,
    description: seo.description,
    alternates: {
      canonical: url,
      languages: { pl: localePath('pl', path), en: localePath('en', path), 'x-default': localePath('pl', path) },
    },
    openGraph: {
      title: seo.title,
      description: seo.description,
      url,
      siteName: 'Studilly',
      locale: locale === 'pl' ? 'pl_PL' : 'en_GB',
      type: 'website',
      images: [{ url: '/brand/og.png', width: 1200, height: 630, alt: 'Studilly' }],
    },
    twitter: { card: 'summary_large_image', images: ['/brand/og.png'] },
  };
}

export { SITE_URL };
