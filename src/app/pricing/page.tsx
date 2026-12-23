import { PricingPage } from '@/components/marketing/pages/pricing-page';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata('/pricing', 'pl');

export default function PricingPagePl() {
  return <PricingPage />;
}
