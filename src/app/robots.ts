import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/referral-copy';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/api/tutor-profiles'],
      // Private app areas have nothing for search engines.
      disallow: ['/api/', '/admin', '/student', '/parent', '/tutor/', '/tutor$', '/account', '/messages', '/notifications', '/checks', '/onboarding', '/post-login', '/confirm-link', '/r/', '/written-work-check/order'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
