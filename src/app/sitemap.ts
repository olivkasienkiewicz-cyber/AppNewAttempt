import type { MetadataRoute } from 'next';
import { CANONICAL_ORIGIN, MARKETING_PATHS, localePath } from '@/lib/site-routes';
import { SUBJECT_PAGES, subjectPath } from '@/lib/subject-pages';

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [...MARKETING_PATHS, ...SUBJECT_PAGES.map((p) => subjectPath(p.slug))];
  return paths.flatMap((path) => {
    const pl = `${CANONICAL_ORIGIN}${localePath('pl', path)}`;
    const en = `${CANONICAL_ORIGIN}${localePath('en', path)}`;
    const alternates = { languages: { pl, en } };
    return [{ url: pl, alternates }, { url: en, alternates }];
  });
}
