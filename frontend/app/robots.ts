import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/admin',
          '/admin/*',
          '/*/admin',
          '/*/admin/*',
          '/profile',
          '/profile/*',
          '/*/profile',
          '/*/profile/*',
          '/saved',
          '/saved/*',
          '/*/saved',
          '/*/saved/*',
          '/auth',
          '/auth/*',
          '/*/auth',
          '/*/auth/*',
          '/*/scholarships/*/quiz',
        ],
      },
    ],
    sitemap: 'https://domner.app/sitemap.xml',
  };
}
