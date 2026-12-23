import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SubjectPage } from '@/components/marketing/pages/subject-page';
import { buildMetadata } from '@/lib/seo';
import { getSubjectPage, subjectPath } from '@/lib/subject-pages';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = getSubjectPage(slug);
  if (!page) notFound();
  return buildMetadata(subjectPath(slug), 'en', page.copy.en);
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  return <SubjectPage slug={slug} locale="en" />;
}
