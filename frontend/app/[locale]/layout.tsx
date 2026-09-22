import type {Metadata, Viewport} from 'next';
import {hasLocale} from 'next-intl';
import {Nunito, Kantumruy_Pro} from 'next/font/google';
import {notFound} from 'next/navigation';
import {routing} from '@/src/i18n/routing';
import Providers from './providers';
import '../globals.css';

const nunito = Nunito({
  variable: '--font-nunito',
  subsets: ['latin'],
  display: 'swap',
  weight: ['400', '500', '600', '700', '800', '900'],
});

const kantumruyPro = Kantumruy_Pro({
  variable: '--font-kantumruy-pro',
  subsets: ['khmer', 'latin'],
  display: 'swap',
  weight: ['400', '500', '600', '700'],
});

export const viewport: Viewport = {
  themeColor: [
    {media: '(prefers-color-scheme: light)', color: '#E2F1F1'},
    {media: '(prefers-color-scheme: dark)', color: '#0A0D12'},
  ],
};

export async function generateStaticParams() {
  return routing.locales.map((locale) => ({locale}));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{locale: string}>;
}): Promise<Metadata> {
  const {locale} = await params;
  const isKm = locale === 'km';

  const titleText = isKm
    ? 'Domner (ដំណើរ) — ដឹកនាំអនាគតរបស់អ្នកដោយទំនុកចិត្ត'
    : 'Domner — Navigate Your Future with Confidence';

  const descText = isKm
    ? 'Domner ជួយសិស្សរកឃើញ វាយតម្លៃ ផ្ទៀងផ្ទាត់ និងប្រៀបធៀបព័ត៌មានឌីជីថលអំពីអាជីព មុខជំនាញ សាកលវិទ្យាល័យ និងអាហារូបករណ៍ ដើម្បីឱ្យពួកគេអាចសម្រេចចិត្តបានត្រឹមត្រូវ។'
    : 'Domner helps students discover, evaluate, verify, and compare digital information about careers, majors, universities, and scholarships so they can make informed decisions.';

  return {
    metadataBase: new URL('https://domner.app'),
    applicationName: 'Domner',
    verification: {
      google: 'ndFrLBDSe8EtkKi3CVekC1hqE6r_DuecpEeNKecW2hk',
    },
    title: {
      default: titleText,
      template: '%s | Domner',
    },
    description: descText,
    keywords: [
      'Domner',
      'domner',
      'ដំណើរ',
      'domner.app',
      'Domner App',
      'Domner Cambodia',
      'MyPath',
      'MyPath Domner',
      'scholarships in Cambodia',
      'universities in Cambodia',
      'majors Cambodia',
      'career guidance Cambodia',
      'education Cambodia',
    ],
    authors: [{ name: 'Domner Team', url: 'https://domner.app' }],
    creator: 'Domner',
    publisher: 'Domner',
    alternates: {
      canonical: `/${locale}`,
      languages: {
        en: '/en',
        km: '/km',
      },
    },
    openGraph: {
      type: 'website',
      locale: isKm ? 'km_KH' : 'en_US',
      url: `https://domner.app/${locale}`,
      siteName: 'Domner',
      title: titleText,
      description: descText,
    },
    twitter: {
      card: 'summary_large_image',
      title: titleText,
      description: descText,
    },
    icons: {
      icon: [
        { url: '/favicon.ico', sizes: 'any' },
        { url: '/icon.png', type: 'image/png', sizes: '512x512' },
      ],
      apple: [
        { url: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
      ],
      shortcut: '/favicon.ico',
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{locale: string}>;
}) {
  const {locale} = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  const messages = (await import(`../../messages/${locale}.json`)).default;

  const websiteSchema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': 'https://domner.app/#website',
        url: 'https://domner.app',
        name: 'Domner',
        alternateName: [
          'domner.app',
          'ដំណើរ',
          'Domner App',
          'Domner Cambodia',
          'MyPath Domner',
        ],
        description:
          locale === 'km'
            ? 'Domner ជួយសិស្សរកឃើញ វាយតម្លៃ ផ្ទៀងផ្ទាត់ និងប្រៀបធៀបព័ត៌មានឌីជីថលអំពីអាជីព មុខជំនាញ សាកលវិទ្យាល័យ និងអាហារូបករណ៍ ដើម្បីឱ្យពួកគេអាចសម្រេចចិត្តបានត្រឹមត្រូវ។'
            : 'Domner helps students discover, evaluate, verify, and compare digital information about careers, majors, universities, and scholarships so they can make informed decisions.',
        inLanguage: ['en', 'km'],
      },
      {
        '@type': 'EducationalOrganization',
        '@id': 'https://domner.app/#organization',
        name: 'Domner',
        alternateName: ['domner.app', 'ដំណើរ'],
        url: 'https://domner.app',
        logo: 'https://domner.app/icon.png',
      },
    ],
  };

  return (
    <html lang={locale} suppressHydrationWarning className={`${nunito.variable} ${kantumruyPro.variable} antialiased`}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
        />
      </head>
      <body suppressHydrationWarning className="min-h-screen flex flex-col">
        <Providers locale={locale} messages={messages}>
          <main id="main-content" className="flex-1">
            {children}
          </main>
        </Providers>
      </body>
    </html>
  );
}
