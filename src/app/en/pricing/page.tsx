import { PricingPage } from '@/components/marketing/pages/pricing-page';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata('/pricing', 'en');

export default function PricingPageEn() {
  return <PricingPage />;
}
