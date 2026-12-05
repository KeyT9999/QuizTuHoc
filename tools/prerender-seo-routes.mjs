import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT_DIR, SITE_ORIGIN, formatViNumber, loadSeoCatalog } from './seoCatalog.mjs';

const OG_IMAGE_URL = `${SITE_ORIGIN}/og-cover.png`;
const NOSCRIPT_START_MARKER = '<!-- SEO_PRERENDER_NOSCRIPT_START -->';
const NOSCRIPT_END_MARKER = '<!-- SEO_PRERENDER_NOSCRIPT_END -->';
const ROBOTS_INDEX_CONTENT = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function serializeJsonLd(data) {
  const json = JSON.stringify(data);
  // Validate round-trip JSON parsing and guard against </script> injection
  JSON.parse(json);
  return json.replace(/</g, '\\u003c');
}

function stripParenthetical(text) {
  return String(text || '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncateAtWord(text, maxLength) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) return clean;
  const budget = Math.max(8, maxLength - 1);
  const slice = clean.slice(0, budget);
  const lastSpace = slice.lastIndexOf(' ');
  const base = lastSpace >= Math.floor(budget * 0.6) ? slice.slice(0, lastSpace) : slice;
  return `${base.replace(/[\s,.;:\-/–—]+$/u, '')}…`;
}

/**
 * Build a unique, high-CTR Vietnamese SEO title in the 45-65 char sweet spot.
 */
function buildCourseTitle(course) {
  const code = course.code;
  const fullName = course.name;
  const shortName = stripParenthetical(fullName) || fullName;

  const candidates = [
    `${code} — ${fullName} | Ôn Thi Trắc Nghiệm FPT · Quiz Tự Học`,
    `${code} — ${fullName} | Ôn Thi FPT · Quiz Tự Học`,
    `${code} — ${fullName} | Quiz Tự Học`,
    `${code} — ${shortName} | Ôn Thi Trắc Nghiệm FPT · Quiz Tự Học`,
    `${code} — ${shortName} | Ôn Thi FPT · Quiz Tự Học`,
    `${code} — ${shortName} | Quiz Tự Học`,
  ];

  for (const candidate of candidates) {
    if (candidate.length >= 45 && candidate.length <= 65) {
      return candidate;
    }
  }

  for (const candidate of candidates) {
    if (candidate.length <= 65) {
      return candidate;
    }
  }

  const suffix = ' | Quiz Tự Học';
  const prefix = `${code} — `;
  const maxNameLen = 65 - prefix.length - suffix.length;
  return `${prefix}${truncateAtWord(shortName, maxNameLen)}${suffix}`;
}

/**
 * Build a unique, keyword-rich Vietnamese meta description in the 120-160 char window.
 */
function buildCourseDescription(course) {
  const code = course.code;
  const fullName = course.name;
  const shortName = stripParenthetical(fullName) || fullName;
  const setsStr = String(course.setCount);
  const qStr = formatViNumber(course.totalQuestions);

  const candidates = [
    `Ôn thi trắc nghiệm ${code} (${fullName}) Đại học FPT: ${setsStr} bộ đề FE, ${qStr} câu hỏi có đáp án, giải thích AI miễn phí tại Quiz Tự Học.`,
    `Ôn thi ${code} (${fullName}) Đại học FPT: ${setsStr} bộ đề FE, ${qStr} câu trắc nghiệm có đáp án & giải thích AI miễn phí tại Quiz Tự Học.`,
    `Ôn thi ${code} (${fullName}) FPT: ${setsStr} bộ đề FE, ${qStr} câu trắc nghiệm có đáp án, giải thích AI miễn phí tại Quiz Tự Học.`,
    `Ôn thi ${code} (${shortName}) Đại học FPT: ${setsStr} bộ đề FE, ${qStr} câu trắc nghiệm có đáp án, giải thích AI miễn phí tại Quiz Tự Học.`,
    `Ôn thi ${code} (${shortName}) FPT: ${setsStr} bộ đề FE, ${qStr} câu trắc nghiệm có đáp án, giải thích AI tại Quiz Tự Học.`,
    `Ôn thi trắc nghiệm môn ${code} (${fullName}) Đại học FPT gồm ${setsStr} bộ đề Final Exam, ${qStr} câu hỏi có đáp án, giải thích AI miễn phí tại Quiz Tự Học.`,
  ];

  for (const candidate of candidates) {
    if (candidate.length >= 120 && candidate.length <= 160) {
      return candidate;
    }
  }

  // Fallback with graceful word-boundary trimming if course name is exceptionally long
  const prefix = `Ôn thi ${code} (`;
  const suffix = `) FPT: ${setsStr} bộ đề FE, ${qStr} câu trắc nghiệm có đáp án, giải thích AI tại Quiz Tự Học.`;
  const maxNameLen = Math.max(16, 158 - prefix.length - suffix.length);
  return `${prefix}${truncateAtWord(shortName, maxNameLen)}${suffix}`;
}

function upsertTitle(html, title) {
  const tag = `<title>${escapeHtml(title)}</title>`;
  if (/<title>[\s\S]*?<\/title>/i.test(html)) {
    return html.replace(/<title>[\s\S]*?<\/title>/i, () => tag);
  }
  return html.replace(/<\/head>/i, () => `    ${tag}\n  </head>`);
}

function upsertMeta(html, attrName, attrValue, content) {
  const escapedKey = escapeRegExp(attrValue);
  const tag = `<meta ${attrName}="${escapeHtml(attrValue)}" content="${escapeHtml(content)}" />`;
  const regex = new RegExp(
    `<meta\\s+[^>]*\\b${attrName}=["']${escapedKey}["'][^>]*\\/?>`,
    'i'
  );
  if (regex.test(html)) {
    return html.replace(regex, () => tag);
  }
  return html.replace(/<\/head>/i, () => `    ${tag}\n  </head>`);
}

function upsertCanonical(html, canonicalUrl) {
  const tag = `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`;
  const regex = /<link\s+[^>]*\brel=["']canonical["'][^>]*\/?>/i;
  if (regex.test(html)) {
    return html.replace(regex, () => tag);
  }
  return html.replace(/<\/head>/i, () => `    ${tag}\n  </head>`);
}

function upsertPrerenderJsonLd(html, jsonLdObj) {
  const scriptTag = `<script type="application/ld+json" id="prerender-seo-jsonld">${serializeJsonLd(jsonLdObj)}</script>`;
  const existingRegex = /<script\s+[^>]*\bid=["']prerender-seo-jsonld["'][^>]*>[\s\S]*?<\/script>/i;
  if (existingRegex.test(html)) {
    return html.replace(existingRegex, () => scriptTag);
  }
  return html.replace(/<\/head>/i, () => `    ${scriptTag}\n  </head>`);
}

function replaceNoscriptBlock(html, noscriptInnerHtml) {
  const wrapped = `${NOSCRIPT_START_MARKER}\n    <noscript>\n${noscriptInnerHtml}\n    </noscript>\n    ${NOSCRIPT_END_MARKER}`;
  const markerRegex = new RegExp(
    `${escapeRegExp(NOSCRIPT_START_MARKER)}[\\s\\S]*?${escapeRegExp(NOSCRIPT_END_MARKER)}`,
    'i'
  );
  if (markerRegex.test(html)) {
    return html.replace(markerRegex, () => wrapped);
  }
  return html.replace(/<\/body>/i, () => `    ${wrapped}\n  </body>`);
}

function applySeoToTemplate(templateHtml, config) {
  let html = templateHtml;

  if (config.title) {
    html = upsertTitle(html, config.title);
    html = upsertMeta(html, 'property', 'og:title', config.ogTitle || config.title);
    html = upsertMeta(html, 'name', 'twitter:title', config.twitterTitle || config.title);
    html = upsertMeta(html, 'property', 'og:image:alt', config.ogImageAlt || config.title);
    html = upsertMeta(html, 'name', 'twitter:image:alt', config.twitterImageAlt || config.ogImageAlt || config.title);
  }

  if (config.description) {
    html = upsertMeta(html, 'name', 'description', config.description);
    html = upsertMeta(html, 'property', 'og:description', config.ogDescription || config.description);
    html = upsertMeta(html, 'name', 'twitter:description', config.twitterDescription || config.description);
  }

  html = upsertMeta(html, 'name', 'robots', config.robots || ROBOTS_INDEX_CONTENT);
  html = upsertCanonical(html, config.canonicalUrl);
  html = upsertMeta(html, 'property', 'og:type', config.ogType || 'website');
  html = upsertMeta(html, 'property', 'og:url', config.ogUrl || config.canonicalUrl);
  html = upsertMeta(html, 'property', 'og:image', OG_IMAGE_URL);
  html = upsertMeta(html, 'name', 'twitter:card', 'summary_large_image');
  html = upsertMeta(html, 'name', 'twitter:image', OG_IMAGE_URL);

  if (config.jsonLd) {
    html = upsertPrerenderJsonLd(html, config.jsonLd);
  }

  if (config.noscriptHtml) {
    html = replaceNoscriptBlock(html, config.noscriptHtml);
  }

  return html;
}

function buildCoursesIndexNoscript(catalog) {
  const byCategory = new Map(catalog.categories.map((cat) => [cat.key, []]));
  for (const course of catalog.courses) {
    const list = byCategory.get(course.primaryCategory);
    if (list) {
      list.push(course);
    } else {
      const fallback = byCategory.get('it') || [];
      fallback.push(course);
      byCategory.set('it', fallback);
    }
  }

  const sections = [];
  for (const cat of catalog.categories) {
    const courses = byCategory.get(cat.key) || [];
    if (courses.length === 0) continue;
    const items = courses
      .map(
        (c) =>
          `          <li><a href="${escapeHtml(c.path)}">${escapeHtml(c.code)} — ${escapeHtml(c.name)}</a> (${c.setCount} bộ đề · ${formatViNumber(c.totalQuestions)} câu)</li>`
      )
      .join('\n');
    sections.push(
      `      <section>\n        <h2>${escapeHtml(cat.label)} (${courses.length} môn)</h2>\n        <ul>\n${items}\n        </ul>\n      </section>`
    );
  }

  return [
    '      <main style="max-width:960px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;line-height:1.6">',
    `        <nav aria-label="Breadcrumb"><a href="/">Trang chủ</a> / <span>Thư viện môn học</span></nav>`,
    `        <h1>Thư viện ${catalog.courseCount} môn học trắc nghiệm Đại học FPT — Quiz Tự Học (KEYT)</h1>`,
    `        <p>Tổng hợp ${catalog.courseCount} môn học, ${catalog.quizSetCount} bộ đề Final Exam và ${formatViNumber(catalog.totalQuestions)} câu hỏi trắc nghiệm chuẩn có đáp án, hỗ trợ giải thích AI và <a href="/flashcards">Flashcard thuật ngữ</a> miễn phí cho sinh viên FPT University.</p>`,
    ...sections,
    '      </main>',
  ].join('\n');
}

function buildFlashcardsNoscript(catalog) {
  const setsHtml = catalog.flashcardSets
    .map((set) => {
      const termsHtml = set.cards
        .map(
          (card) =>
            `          <dt><strong>${escapeHtml(card.term)}</strong></dt>\n          <dd>${escapeHtml(card.definition)}</dd>`
        )
        .join('\n');
      return [
        '      <section>',
        `        <h2>${escapeHtml(set.title)} (${set.cardCount} thuật ngữ)</h2>`,
        `        <p>${escapeHtml(set.description)}</p>`,
        '        <dl>',
        termsHtml,
        '        </dl>',
        '      </section>',
      ].join('\n');
    })
    .join('\n');

  return [
    '      <main style="max-width:960px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;line-height:1.6">',
    '        <nav aria-label="Breadcrumb"><a href="/">Trang chủ</a> / <a href="/courses">Thư viện môn học</a> / <span>Flashcard</span></nav>',
    '        <h1>Flashcard Thuật Ngữ FPT University — Thẻ Lật Ghi Nhớ Nhanh</h1>',
    `        <p>Ôn tập nhanh ${catalog.totalFlashcards} thuật ngữ trọng tâm quản lý dự án (PMG201c) bằng hệ thống thẻ lật Flashcard thông minh. Khám phá thêm <a href="/course/pmg201c">16 bộ đề PMG201c</a> hoặc <a href="/courses">toàn bộ ${catalog.courseCount} môn học FPT</a>.</p>`,
    setsHtml,
    '      </main>',
  ].join('\n');
}

function buildHomeNoscript(catalog) {
  const featured = catalog.courses
    .slice()
    .sort((a, b) => b.setCount - a.setCount || b.totalQuestions - a.totalQuestions)
    .slice(0, 12);

  const featuredItems = featured
    .map(
      (c) =>
        `          <li><a href="${escapeHtml(c.path)}">${escapeHtml(c.code)} — ${escapeHtml(c.name)}</a> (${c.setCount} bộ đề · ${formatViNumber(c.totalQuestions)} câu)</li>`
    )
    .join('\n');

  return [
    '      <main style="max-width:960px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;line-height:1.6">',
    '        <h1>Quiz Tự Học (KEYT) — Ôn Thi Trắc Nghiệm FPT University</h1>',
    `        <p>Nền tảng luyện đề trắc nghiệm miễn phí cho sinh viên Đại học FPT với ${catalog.courseCount} môn học, ${catalog.quizSetCount} bộ đề Final Exam và ${formatViNumber(catalog.totalQuestions)} câu hỏi có đáp án, giải thích AI chi tiết.</p>`,
    '        <nav aria-label="Điều hướng chính"><a href="/courses">Thư viện môn học</a> · <a href="/flashcards">Flashcard thuật ngữ</a></nav>',
    '        <section>',
    '          <h2>Môn học nổi bật tại Đại học FPT</h2>',
    '          <ul>',
    featuredItems,
    '          </ul>',
    '        </section>',
    '      </main>',
  ].join('\n');
}

function buildCourseNoscript(course, relatedCourses, catalog) {
  const setItems = course.quizSets
    .map((set) => {
      const countText = set.questionCount > 0 ? ` (${formatViNumber(set.questionCount)} câu)` : '';
      const descText = set.description ? ` — ${escapeHtml(set.description)}` : '';
      return `          <li><strong>${escapeHtml(set.title)}</strong>${countText}${descText}</li>`;
    })
    .join('\n');

  const relatedItems = relatedCourses
    .map(
      (rel) =>
        `          <li><a href="${escapeHtml(rel.path)}">${escapeHtml(rel.code)} — ${escapeHtml(rel.name)}</a> (${rel.setCount} bộ đề)</li>`
    )
    .join('\n');

  const lines = [
    '      <main style="max-width:960px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;line-height:1.6">',
    `        <nav aria-label="Breadcrumb"><a href="/">Trang chủ</a> / <a href="/courses">Thư viện môn học</a> / <span>${escapeHtml(course.code)}</span></nav>`,
    `        <h1>${escapeHtml(course.code)} — ${escapeHtml(course.name)}</h1>`,
    `        <p>${escapeHtml(course.description || `Tổng hợp đề thi trắc nghiệm môn ${course.code} (${course.name}) Đại học FPT có đáp án chi tiết.`)}</p>`,
    `        <p><strong>Thống kê:</strong> ${course.setCount} bộ đề thi trắc nghiệm · ${formatViNumber(course.totalQuestions)} câu hỏi có đáp án · Khối ngành: ${escapeHtml(course.categoryLabels.join(', '))}.</p>`,
    '        <section>',
    `          <h2>Danh sách bộ đề ôn thi ${escapeHtml(course.code)}</h2>`,
    '          <ul>',
    setItems,
    '          </ul>',
    '        </section>',
  ];

  if (relatedCourses.length > 0) {
    lines.push(
      '        <section>',
      `          <h2>Môn học cùng khối ngành ${escapeHtml(course.primaryCategoryLabel)}</h2>`,
      '          <ul>',
      relatedItems,
      '          </ul>',
      '        </section>'
    );
  }

  lines.push(
    `        <p><a href="/courses">← Quay lại thư viện ${catalog.courseCount} môn học FPT</a> · <a href="/flashcards">Ôn tập Flashcard</a> · <a href="/">Trang chủ Quiz Tự Học</a></p>`,
    '      </main>'
  );

  return lines.join('\n');
}

/**
 * Write a flat `.html` file matching Vercel's `cleanUrls: true` + `trailingSlash: false`
 * (e.g. `['courses']` -> `dist/courses.html`, `['course', 'pmg201c']` -> `dist/course/pmg201c.html`),
 * removing any legacy directory-index path at the same route so zero 308 redirects occur.
 */
function writeFlatRouteHtml(distDir, routeSegments, html) {
  const legacyDirPath = path.join(distDir, ...routeSegments);
  if (fs.existsSync(legacyDirPath) && fs.statSync(legacyDirPath).isDirectory()) {
    fs.rmSync(legacyDirPath, { recursive: true, force: true });
  }

  const parentSegments = routeSegments.slice(0, -1);
  const fileName = `${routeSegments[routeSegments.length - 1]}.html`;
  const parentDir = path.join(distDir, ...parentSegments);
  fs.mkdirSync(parentDir, { recursive: true });

  const targetFile = path.join(parentDir, fileName);
  fs.writeFileSync(targetFile, html, 'utf8');
  return targetFile;
}

export async function prerenderSeoRoutes() {
  const startedAt = Date.now();
  const distDir = path.join(ROOT_DIR, 'dist');
  const distIndexPath = path.join(distDir, 'index.html');

  if (!fs.existsSync(distIndexPath)) {
    throw new Error(`dist/index.html not found at ${distIndexPath}. Run "vite build" first.`);
  }

  const templateHtml = fs.readFileSync(distIndexPath, 'utf8');
  if (!templateHtml.includes('<div id="root"></div>')) {
    throw new Error('dist/index.html is missing <div id="root"></div> mount node.');
  }

  const catalog = await loadSeoCatalog();

  // Pre-group courses by primary category for related internal links
  const coursesByPrimaryCategory = new Map();
  for (const course of catalog.courses) {
    const list = coursesByPrimaryCategory.get(course.primaryCategory) || [];
    list.push(course);
    coursesByPrimaryCategory.set(course.primaryCategory, list);
  }
  for (const list of coursesByPrimaryCategory.values()) {
    list.sort((a, b) => b.setCount - a.setCount || b.totalQuestions - a.totalQuestions || a.code.localeCompare(b.code));
  }

  // Clean dist/course/ before regenerating flat course HTML files so no stale subdirectories remain
  const distCourseDir = path.join(distDir, 'course');
  if (fs.existsSync(distCourseDir)) {
    fs.rmSync(distCourseDir, { recursive: true, force: true });
  }
  fs.mkdirSync(distCourseDir, { recursive: true });

  let routesPrerendered = 0;
  let errorCount = 0;
  const courseTitles = new Map();
  const courseDescriptions = new Map();
  let minTitleLen = Infinity;
  let maxTitleLen = 0;
  let minDescLen = Infinity;
  let maxDescLen = 0;

  // 1. Prerender /courses
  {
    const coursesTitle = `Thư Viện ${catalog.courseCount} Môn Học FPT University | Quiz Tự Học`;
    const coursesDescription = `Khám phá thư viện ${catalog.courseCount} môn học Đại học FPT với ${catalog.quizSetCount} bộ đề FE và ${formatViNumber(catalog.totalQuestions)} câu trắc nghiệm có đáp án tại Quiz Tự Học.`;
    const coursesUrl = `${SITE_ORIGIN}/courses`;
    const coursesJsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${SITE_ORIGIN}/` },
            { '@type': 'ListItem', position: 2, name: 'Thư viện môn học', item: coursesUrl },
          ],
        },
        {
          '@type': 'CollectionPage',
          '@id': `${coursesUrl}#collection`,
          name: `Thư viện ${catalog.courseCount} môn học trắc nghiệm Đại học FPT`,
          url: coursesUrl,
          description: coursesDescription,
          inLanguage: 'vi',
          isPartOf: {
            '@type': 'WebSite',
            '@id': `${SITE_ORIGIN}/#website`,
            name: 'Quiz Tự Học — KEYT',
            url: `${SITE_ORIGIN}/`,
          },
          mainEntity: {
            '@type': 'ItemList',
            name: 'Danh sách môn học FPT University',
            numberOfItems: catalog.courses.length,
            itemListElement: catalog.courses.map((course, idx) => ({
              '@type': 'ListItem',
              position: idx + 1,
              name: `${course.code} — ${course.name}`,
              url: course.url,
            })),
          },
        },
      ],
    };

    const html = applySeoToTemplate(templateHtml, {
      title: coursesTitle,
      description: coursesDescription,
      canonicalUrl: coursesUrl,
      ogUrl: coursesUrl,
      jsonLd: coursesJsonLd,
      noscriptHtml: buildCoursesIndexNoscript(catalog),
    });
    writeFlatRouteHtml(distDir, ['courses'], html);
    routesPrerendered += 1;
  }

  // 2. Prerender /home (consolidates canonical cleanly into /)
  {
    const rootUrl = `${SITE_ORIGIN}/`;
    const html = applySeoToTemplate(templateHtml, {
      canonicalUrl: rootUrl,
      ogUrl: rootUrl,
      noscriptHtml: buildHomeNoscript(catalog),
    });
    writeFlatRouteHtml(distDir, ['home'], html);
    routesPrerendered += 1;
  }

  // 3. Prerender /flashcards
  {
    const flashcardsTitle = 'Flashcard Thuật Ngữ FPT (PMG201c) — Thẻ Ghi Nhớ | Quiz Tự Học';
    const flashcardsDescription = `Học nhanh ${catalog.totalFlashcards} thuật ngữ PMG201c bằng thẻ lật Flashcard thông minh, ghi nhớ định nghĩa quản lý dự án chuẩn thi FE Đại học FPT tại Quiz Tự Học.`;
    const flashcardsUrl = `${SITE_ORIGIN}/flashcards`;
    const flashcardsJsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${SITE_ORIGIN}/` },
            { '@type': 'ListItem', position: 2, name: 'Thư viện môn học', item: `${SITE_ORIGIN}/courses` },
            { '@type': 'ListItem', position: 3, name: 'Flashcard thuật ngữ', item: flashcardsUrl },
          ],
        },
        {
          '@type': 'LearningResource',
          '@id': `${flashcardsUrl}#resource`,
          name: 'Thuật ngữ Flashcard PMG201c — Quiz Tự Học (KEYT)',
          description: flashcardsDescription,
          url: flashcardsUrl,
          inLanguage: 'vi',
          educationalLevel: 'Đại học FPT',
          learningResourceType: 'Flashcard',
          isAccessibleForFree: true,
          provider: {
            '@type': 'EducationalOrganization',
            '@id': `${SITE_ORIGIN}/#organization`,
            name: 'Quiz Tự Học (KEYT)',
            url: `${SITE_ORIGIN}/`,
          },
        },
      ],
    };

    const html = applySeoToTemplate(templateHtml, {
      title: flashcardsTitle,
      description: flashcardsDescription,
      canonicalUrl: flashcardsUrl,
      ogUrl: flashcardsUrl,
      jsonLd: flashcardsJsonLd,
      noscriptHtml: buildFlashcardsNoscript(catalog),
    });
    writeFlatRouteHtml(distDir, ['flashcards'], html);
    routesPrerendered += 1;
  }

  // 4. Prerender /course/<id> for EVERY course
  for (const course of catalog.courses) {
    const title = buildCourseTitle(course);
    const description = buildCourseDescription(course);

    if (courseTitles.has(title)) {
      errorCount += 1;
      console.error(`[seo:prerender] Duplicate title for ${course.id} and ${courseTitles.get(title)}: ${title}`);
    }
    courseTitles.set(title, course.id);

    if (courseDescriptions.has(description)) {
      errorCount += 1;
      console.error(`[seo:prerender] Duplicate description for ${course.id} and ${courseDescriptions.get(description)}`);
    }
    courseDescriptions.set(description, course.id);

    minTitleLen = Math.min(minTitleLen, title.length);
    maxTitleLen = Math.max(maxTitleLen, title.length);
    minDescLen = Math.min(minDescLen, description.length);
    maxDescLen = Math.max(maxDescLen, description.length);

    const listedSets = course.quizSets.slice(0, 20);
    const courseJsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${SITE_ORIGIN}/` },
            { '@type': 'ListItem', position: 2, name: 'Thư viện môn học', item: `${SITE_ORIGIN}/courses` },
            { '@type': 'ListItem', position: 3, name: course.code, item: course.url },
          ],
        },
        {
          '@type': 'Course',
          '@id': `${course.url}#course`,
          name: `${course.code} — ${course.name}`,
          courseCode: course.code,
          description,
          url: course.url,
          inLanguage: 'vi',
          educationalLevel: 'Đại học FPT',
          isAccessibleForFree: true,
          provider: {
            '@type': 'EducationalOrganization',
            '@id': `${SITE_ORIGIN}/#organization`,
            name: 'Quiz Tự Học (KEYT)',
            url: `${SITE_ORIGIN}/`,
          },
        },
        {
          '@type': 'ItemList',
          '@id': `${course.url}#exam-sets`,
          name: `Danh sách bộ đề thi trắc nghiệm ${course.code}`,
          numberOfItems: listedSets.length,
          itemListElement: listedSets.map((set, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: set.title,
            description: set.description || `Bộ đề trắc nghiệm ${course.code} (${set.questionCount} câu hỏi có đáp án).`,
          })),
        },
      ],
    };

    const relatedCourses = (coursesByPrimaryCategory.get(course.primaryCategory) || [])
      .filter((candidate) => candidate.id !== course.id)
      .slice(0, 6);

    const html = applySeoToTemplate(templateHtml, {
      title,
      description,
      canonicalUrl: course.url,
      ogUrl: course.url,
      jsonLd: courseJsonLd,
      noscriptHtml: buildCourseNoscript(course, relatedCourses, catalog),
    });

    writeFlatRouteHtml(distDir, ['course', course.id], html);
    routesPrerendered += 1;
  }

  if (errorCount > 0) {
    throw new Error(`[seo:prerender] Completed with ${errorCount} SEO validation error(s).`);
  }

  const elapsedMs = Date.now() - startedAt;
  return {
    routesPrerendered,
    courseRoutes: catalog.courses.length,
    minTitleLen,
    maxTitleLen,
    minDescLen,
    maxDescLen,
    errorCount,
    elapsedMs,
  };
}

const isDirectRun =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const stats = await prerenderSeoRoutes();
  console.log(
    `[seo:prerender] Prerendered ${stats.routesPrerendered} flat .html routes (${stats.courseRoutes} dist/course/<id>.html + dist/{courses,home,flashcards}.html) | title len ${stats.minTitleLen}-${stats.maxTitleLen} | desc len ${stats.minDescLen}-${stats.maxDescLen} | ${stats.errorCount} errors in ${stats.elapsedMs}ms`
  );
}
