import fs from 'node:fs';
import path from 'node:path';
import { INITIAL_ARTICLES } from '../src/data/articlesCms.ts';
import { DISEASE_GUIDES } from '../src/data/diseaseGuides.ts';
import { buildUnifiedDishes, buildUnifiedFoods } from '../src/utils/encyclopediaEngine.ts';
import { getArticleSlug } from '../src/utils/routing.ts';

function xmlEscape(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const rawSiteUrl = (process.env.SITE_URL || process.env.VITE_SITE_URL || 'https://mizanutra.cv').trim();
const siteUrl = rawSiteUrl.replace(/\/+$/, '');
const rawGuidesFlag = process.env.VITE_ENABLE_CONDITION_GUIDES?.trim().toLowerCase();
const conditionGuidesEnabled = rawGuidesFlag === 'false' || rawGuidesFlag === '0' ? false : true;
const today = new Date().toISOString().slice(0, 10);

const staticRoutes = [
  { path: '/', priority: '1.0', changefreq: 'weekly' },
  { path: '/database', priority: '0.9', changefreq: 'weekly' },
  ...(conditionGuidesEnabled
    ? [{ path: '/conditions', priority: '0.9', changefreq: 'weekly' }]
    : []),
  { path: '/calculators', priority: '0.9', changefreq: 'monthly' },
  { path: '/recipes', priority: '0.8', changefreq: 'monthly' },
  { path: '/compare', priority: '0.8', changefreq: 'monthly' },
  { path: '/ramadan', priority: '0.8', changefreq: 'monthly' },
  { path: '/diary', priority: '0.7', changefreq: 'monthly' },
  { path: '/library', priority: '0.8', changefreq: 'monthly' },
  { path: '/articles', priority: '0.7', changefreq: 'monthly' },
  { path: '/about', priority: '0.6', changefreq: 'monthly' },
  { path: '/quality', priority: '0.7', changefreq: 'weekly' },
  { path: '/privacy', priority: '0.4', changefreq: 'yearly' },
  { path: '/terms', priority: '0.4', changefreq: 'yearly' },
];

const dishes = buildUnifiedDishes().filter((d) => (d.approvalStatus ?? 'approved') === 'approved');
const foods = buildUnifiedFoods().filter((f) => (f.approvalStatus ?? 'approved') === 'approved');
const articles = INITIAL_ARTICLES.filter((a) => a.status === 'published');

const urls: { loc: string; priority: string; changefreq: string }[] = [
  ...staticRoutes.map((r) => ({
    loc: `${siteUrl}${r.path}`,
    priority: r.priority,
    changefreq: r.changefreq,
  })),
  ...(conditionGuidesEnabled
    ? DISEASE_GUIDES.map((g) => ({
        loc: `${siteUrl}/#/conditions/${encodeURIComponent(g.id)}`,
        priority: '0.8',
        changefreq: 'monthly',
      }))
    : []),
  ...dishes.map((d) => ({
    loc: `${siteUrl}/#/dishes/${encodeURIComponent(d.id)}`,
    priority: '0.7',
    changefreq: 'monthly',
  })),
  ...articles.map((a) => ({
    loc: `${siteUrl}/#/articles/${encodeURIComponent(getArticleSlug(a.id))}`,
    priority: '0.7',
    changefreq: 'monthly',
  })),
  ...foods.map((f) => ({
    loc: `${siteUrl}/foods/${encodeURIComponent(f.id)}`,
    priority: '0.6',
    changefreq: 'monthly',
  })),
];

const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...urls.map(
    (u) =>
      `  <url><loc>${xmlEscape(u.loc)}</loc><lastmod>${today}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`
  ),
  '</urlset>',
  '',
].join('\n');

const publicDir = path.resolve(process.cwd(), 'public');
const outPath = path.join(publicDir, 'sitemap.xml');
fs.writeFileSync(outPath, xml, 'utf8');

const robotsTxt = [
  'User-agent: *',
  'Allow: /',
  ...(conditionGuidesEnabled ? [] : ['Disallow: /conditions']),
  `Sitemap: ${siteUrl}/sitemap.xml`,
  '',
].join('\n');
fs.writeFileSync(path.join(publicDir, 'robots.txt'), robotsTxt, 'utf8');

console.log(`Generated sitemap.xml (${urls.length} URLs) and robots.txt for ${siteUrl}`);
