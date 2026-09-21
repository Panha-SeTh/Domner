import type { MetadataRoute } from 'next';
import { UNIVERSITIES_DATA } from '@/app/data/universities';
import { CAREERS_DATA } from '@/app/data/careers';
import { MAJORS_DATA } from '@/app/data/majors';
import { SCHOLARSHIPS_DATA } from '@/app/data/scholarships';

const BASE_URL = 'https://domner.app';
const LOCALES = ['en', 'km'] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const routes: MetadataRoute.Sitemap = [];
  const now = new Date();

  // 1. Core Top-Level Routes
  const staticPaths = [
    { path: '', priority: 1.0, changeFrequency: 'daily' as const },
    { path: '/find-your-path', priority: 0.8, changeFrequency: 'monthly' as const },
    { path: '/careers', priority: 0.9, changeFrequency: 'weekly' as const },
    { path: '/majors', priority: 0.9, changeFrequency: 'weekly' as const },
    { path: '/universities', priority: 0.9, changeFrequency: 'weekly' as const },
    { path: '/scholarships', priority: 0.9, changeFrequency: 'daily' as const },
    { path: '/opportunities', priority: 0.8, changeFrequency: 'weekly' as const },
    { path: '/workshops', priority: 0.8, changeFrequency: 'weekly' as const },
    { path: '/verify', priority: 0.8, changeFrequency: 'weekly' as const },
    { path: '/about', priority: 0.7, changeFrequency: 'monthly' as const },
  ];

  for (const item of staticPaths) {
    for (const locale of LOCALES) {
      routes.push({
        url: `${BASE_URL}/${locale}${item.path}`,
        lastModified: now,
        changeFrequency: item.changeFrequency,
        priority: item.priority,
        alternates: {
          languages: {
            en: `${BASE_URL}/en${item.path}`,
            km: `${BASE_URL}/km${item.path}`,
          },
        },
      });
    }
  }

  // 2. Dynamic Universities
  for (const uni of UNIVERSITIES_DATA) {
    for (const locale of LOCALES) {
      routes.push({
        url: `${BASE_URL}/${locale}/universities/${uni.id}`,
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.8,
        alternates: {
          languages: {
            en: `${BASE_URL}/en/universities/${uni.id}`,
            km: `${BASE_URL}/km/universities/${uni.id}`,
          },
        },
      });
    }
  }

  // 3. Dynamic Careers
  for (const career of CAREERS_DATA) {
    for (const locale of LOCALES) {
      routes.push({
        url: `${BASE_URL}/${locale}/careers/${career.id}`,
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.8,
        alternates: {
          languages: {
            en: `${BASE_URL}/en/careers/${career.id}`,
            km: `${BASE_URL}/km/careers/${career.id}`,
          },
        },
      });
    }
  }

  // 4. Dynamic Majors
  for (const major of MAJORS_DATA) {
    for (const locale of LOCALES) {
      routes.push({
        url: `${BASE_URL}/${locale}/majors/${major.id}`,
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.8,
        alternates: {
          languages: {
            en: `${BASE_URL}/en/majors/${major.id}`,
            km: `${BASE_URL}/km/majors/${major.id}`,
          },
        },
      });
    }
  }

  // 5. Dynamic Scholarships
  for (const scholarship of SCHOLARSHIPS_DATA) {
    for (const locale of LOCALES) {
      routes.push({
        url: `${BASE_URL}/${locale}/scholarships/${scholarship.id}`,
        lastModified: now,
        changeFrequency: 'daily',
        priority: 0.8,
        alternates: {
          languages: {
            en: `${BASE_URL}/en/scholarships/${scholarship.id}`,
            km: `${BASE_URL}/km/scholarships/${scholarship.id}`,
          },
        },
      });
    }
  }

  return routes;
}
