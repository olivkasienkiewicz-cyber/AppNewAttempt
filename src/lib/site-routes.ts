import type { Locale } from '@/lib/translations';

// The address the site is really served from: studilly.com redirects to www.
// Canonical links and the sitemap must use this one, or Google sees redirects.
export const CANONICAL_ORIGIN = 'https://www.studilly.com';

// Public pages exist at two addresses so Google can index both languages:
// Polish at the root ("/pricing") and English under "/en" ("/en/pricing").
// Everything else (login, dashboards, admin) has one address and takes its
// language from the studilly_locale cookie.
export const MARKETING_PATHS = ['/', '/tutors', '/pricing', '/opinions', '/about', '/written-work-check'] as const;
export const SUBJECT_BASE = '/korepetycje';

function isMarketingPath(path: string): boolean {
  return (MARKETING_PATHS as readonly string[]).includes(path) || path.startsWith(`${SUBJECT_BASE}/`);
}

function stripEn(pathname: string): string {
  if (pathname === '/en') return '/';
  return pathname.startsWith('/en/') ? pathname.slice(3) : pathname;
}

// The language a public address stands for, or null for app pages.
export function localeFromPath(pathname: string): Locale | null {
  if (!isMarketingPath(stripEn(pathname))) return null;
  return pathname === '/en' || pathname.startsWith('/en/') ? 'en' : 'pl';
}

// Address of a page in the given language. App pages are returned unchanged.
export function localePath(locale: Locale, path: string): string {
  const base = stripEn(path);
  if (!isMarketingPath(base) || locale === 'pl') return base;
  return base === '/' ? '/en' : `/en${base}`;
}
