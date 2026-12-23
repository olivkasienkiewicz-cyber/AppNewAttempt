import { HomePage } from '@/components/marketing/pages/home-page';
import { OrganizationJsonLd } from '@/components/marketing/json-ld';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata('/', 'en');

export default function HomePageEn() {
  return <><OrganizationJsonLd /><HomePage /></>;
}
