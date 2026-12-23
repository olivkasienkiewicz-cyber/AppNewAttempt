import { AboutPage } from '@/components/marketing/pages/about-page';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata('/about', 'pl');

export default function AboutPagePl() {
  return <AboutPage />;
}
