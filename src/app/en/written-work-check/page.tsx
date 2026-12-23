import { WrittenWorkCheckPage } from '@/components/marketing/pages/written-work-check-page';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata('/written-work-check', 'en');

export default function WrittenWorkCheckPageEn() {
  return <WrittenWorkCheckPage />;
}
