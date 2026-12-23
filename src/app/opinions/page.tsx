import { OpinionsPage } from '@/components/marketing/pages/opinions-page';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata('/opinions', 'pl');

export default function OpinionsPagePl() {
  return <OpinionsPage />;
}
