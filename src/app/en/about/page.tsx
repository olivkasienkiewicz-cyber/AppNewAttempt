import { AboutPage } from '@/components/marketing/pages/about-page';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata('/about', 'en');

export default function AboutPageEn() {
  return <AboutPage />;
}
