import { OpinionsPage } from '@/components/marketing/pages/opinions-page';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata('/opinions', 'en');

export default function OpinionsPageEn() {
  return <OpinionsPage />;
}
