'use client';

import Link from 'next/link';
import { useLanguage } from '@/context/LanguageContext';
import { localePath } from '@/lib/site-routes';
import { SUBJECT_PAGES, subjectPath } from '@/lib/subject-pages';

// Links to every subject page, on the homepage and in the footer.
export function SubjectLinks({ tone = 'light', className = '' }: { tone?: 'light' | 'dark'; className?: string }) {
  const { locale } = useLanguage();
  const link =
    tone === 'dark'
      ? 'text-[#F7F5F0]/80 hover:text-[#16B8A7]'
      : 'inline-block rounded-full border border-[#0E2A47]/20 px-4 py-2.5 font-medium text-[#0E2A47] hover:border-[#16B8A7] hover:bg-[#16B8A7]/5';
  return (
    <ul className={`flex flex-wrap text-sm ${tone === 'dark' ? 'gap-x-5 gap-y-2' : 'gap-2.5'} ${className}`}>
      {SUBJECT_PAGES.map((p) => (
        <li key={p.slug}>
          <Link href={localePath(locale, subjectPath(p.slug))} className={`transition-colors ${link}`}>
            {p.copy[locale].label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
