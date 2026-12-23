import { TutorsPage } from '@/components/marketing/pages/tutors-page';
import { buildMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const metadata = buildMetadata('/tutors', 'en');

export default function TutorsPageEn() {
  return <TutorsPage locale="en" />;
}
