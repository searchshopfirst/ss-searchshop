import { MetadataRoute } from 'next';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://example.com';
  
  const staticPages = [
    '',
    '/buyers-guide',
    '/contact',
    '/for-dealers',
    '/how-it-works',
    '/privacy',
    '/terms',
    '/sell',
    '/vehiscore',
    '/finance',
    '/reviews',
    '/resources',
    '/dealers',
    '/discover',
  ];

  const verticals = ['rv', 'boat', 'cycle', 'atv', 'auto', 'snowmobile'];

  const routes: MetadataRoute.Sitemap = staticPages.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: 'weekly',
    priority: route === '' ? 1 : 0.8,
  }));

  verticals.forEach((vertical) => {
    routes.push({
      url: `${baseUrl}/${vertical}/search`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    });
  });

  return routes;
}
