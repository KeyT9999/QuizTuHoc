import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT_DIR, SITE_ORIGIN, loadSeoCatalog } from './seoCatalog.mjs';

const EXCLUDED_PATHS = new Set([
  '/home',
  '/stats',
  '/statistics',
  '/admin',
  '/profile',
  '/auth/callback',
  '/course/flashcard',
]);

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildSitemapXml(entries) {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];

  for (const entry of entries) {
    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(entry.loc)}</loc>`);
    lines.push(`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
    lines.push(`    <changefreq>${escapeXml(entry.changefreq)}</changefreq>`);
    lines.push(`    <priority>${escapeXml(entry.priority)}</priority>`);
    lines.push('  </url>');
  }

  lines.push('</urlset>', '');
  return lines.join('\n');
}

export async function generateSitemap() {
  const startedAt = Date.now();
  const catalog = await loadSeoCatalog();
  const lastmod = catalog.generatedDate;

  const entries = [];
  const seenLocs = new Set();

  function addUrl(routePath, priority, changefreq) {
    const normalizedPath = routePath === '/' ? '/' : routePath.replace(/\/+$/, '');
    if (EXCLUDED_PATHS.has(normalizedPath)) {
      throw new Error(`Attempted to include excluded path in sitemap: ${normalizedPath}`);
    }
    const loc = `${SITE_ORIGIN}${normalizedPath}`;
    if (seenLocs.has(loc)) return;
    seenLocs.add(loc);
    entries.push({
      loc,
      lastmod,
      changefreq,
      priority: priority === 1 ? '1.0' : Number(priority).toFixed(2),
    });
  }

  // Core public indexable landing pages
  addUrl('/', 1.0, 'daily');
  addUrl('/courses', 0.95, 'daily');
  addUrl('/flashcards', 0.85, 'weekly');

  // All FPT University courses (flashcard already excluded by loadSeoCatalog)
  let highPriorityCourses = 0;
  let standardPriorityCourses = 0;

  for (const course of catalog.courses) {
    const isHighPriority = course.setCount >= 5 || course.totalQuestions >= 200;
    if (isHighPriority) {
      highPriorityCourses += 1;
    } else {
      standardPriorityCourses += 1;
    }
    addUrl(course.path, isHighPriority ? 0.85 : 0.75, 'weekly');
  }

  const xml = buildSitemapXml(entries);

  const publicDir = path.join(ROOT_DIR, 'public');
  fs.mkdirSync(publicDir, { recursive: true });
  const publicSitemapPath = path.join(publicDir, 'sitemap.xml');
  fs.writeFileSync(publicSitemapPath, xml, 'utf8');

  // Also keep dist/sitemap.xml in sync when dist/ already exists
  const distDir = path.join(ROOT_DIR, 'dist');
  let copiedToDist = false;
  if (fs.existsSync(distDir) && fs.statSync(distDir).isDirectory()) {
    fs.writeFileSync(path.join(distDir, 'sitemap.xml'), xml, 'utf8');
    copiedToDist = true;
  }

  const elapsedMs = Date.now() - startedAt;
  return {
    totalUrls: entries.length,
    courseUrls: catalog.courses.length,
    highPriorityCourses,
    standardPriorityCourses,
    lastmod,
    publicSitemapPath,
    copiedToDist,
    elapsedMs,
  };
}

const isDirectRun =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const stats = await generateSitemap();
  console.log(
    `[seo:sitemap] Generated ${stats.totalUrls} URLs (${stats.courseUrls} courses: ${stats.highPriorityCourses} @ 0.85, ${stats.standardPriorityCourses} @ 0.75) -> public/sitemap.xml${stats.copiedToDist ? ' + dist/sitemap.xml' : ''} in ${stats.elapsedMs}ms`
  );
}
