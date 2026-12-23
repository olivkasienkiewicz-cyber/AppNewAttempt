import { CANONICAL_ORIGIN } from '@/lib/site-routes';

// Structured data that tells Google what the page is about. "<" is escaped
// so no text can close the script tag.
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}

export function OrganizationJsonLd() {
  return (
    <JsonLd
      data={{
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'Studilly',
        url: CANONICAL_ORIGIN,
        logo: `${CANONICAL_ORIGIN}/icon.png`,
        email: 'olivia@studilly.com',
        telephone: '+48666233344',
        sameAs: ['https://instagram.com/studilly.platform'],
      }}
    />
  );
}
