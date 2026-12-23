import { TutorsPage } from '@/components/marketing/pages/tutors-page';
import { buildMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const metadata = buildMetadata('/tutors', 'pl');

export default function TutorsPagePl() {
  return <TutorsPage locale="pl" />;
}
