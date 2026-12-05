import { useEffect } from 'react';
import type { Course } from '../data/courses';
import type { QuizSetInfo } from '../data/quizSets';
import type { FlashcardSet } from '../data/flashcardData';
import type { AppRoute } from './router';
import { calculateCourseProgress } from './courseStorage';

export const SITE_ORIGIN = 'https://www.quiztuhoc.io.vn';
export const SITE_NAME = 'Quiz Tự Học — KEYT';
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/og-cover.png`;

export const ROBOTS_INDEX =
  'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
export const ROBOTS_NOINDEX_NOFOLLOW = 'noindex, nofollow';
export const ROBOTS_NOINDEX_FOLLOW = 'noindex, follow';

const DYNAMIC_JSONLD_ID = 'dynamic-seo-jsonld';
const PRERENDER_JSONLD_ID = 'prerender-seo-jsonld';
const STATIC_JSONLD_ID = 'static-seo-jsonld';

export interface PageSeoConfig {
  title: string;
  description: string;
  canonical?: string | null;
  robots?: string;
  ogType?: 'website' | 'article';
  ogTitle?: string;
  ogDescription?: string;
  ogUrl?: string;
  ogImage?: string;
  jsonLd?: Record<string, unknown> | null;
}

export interface RouteSeoParams {
  route: AppRoute;
  pathname: string;
  search?: string;
  selectedCourse: Course | null;
  selectedSet: QuizSetInfo | null;
  selectedKnowledgeGroupId?: string | null;
  selectedKnowledgeGroupLabel?: string | null;
  currentFlashcardSet?: FlashcardSet | null;
  courses: Course[];
  quizSets: QuizSetInfo[];
}

function normalizeText(value: string | undefined | null): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

function truncateText(text: string, maxLen: number): string {
  const clean = normalizeText(text);
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace > Math.floor(maxLen * 0.6) ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.replace(/[,.;:\-–—\s]+$/, '')}…`;
}

function normalizePathname(pathname: string): string {
  return pathname.replace(/\/+/g, '/').replace(/\/$/, '') || '/';
}

function getQueryParam(search: string | undefined, key: string): string {
  if (!search) return '';
  try {
    return normalizeText(new URLSearchParams(search).get(key));
  } catch {
    return '';
  }
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  const selector = `meta[${attr}="${key}"]`;
  const matches = Array.from(document.head.querySelectorAll<HTMLMetaElement>(selector));
  const el = matches[0] ?? document.createElement('meta');
  if (matches.length === 0) {
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
  for (let i = 1; i < matches.length; i += 1) {
    matches[i].remove();
  }
}

function upsertCanonical(href: string | null | undefined): void {
  const matches = Array.from(document.head.querySelectorAll<HTMLLinkElement>('link[rel="canonical"]'));
  if (!href) {
    for (const el of matches) {
      el.remove();
    }
    return;
  }
  const el = matches[0] ?? document.createElement('link');
  if (matches.length === 0) {
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
  for (let i = 1; i < matches.length; i += 1) {
    matches[i].remove();
  }
}

function syncDynamicJsonLd(jsonLd: Record<string, unknown> | null | undefined): void {
  // Remove any build-time prerendered route schema so SPA transitions never leave stale Course JSON-LD.
  const prerenderNodes = document.head.querySelectorAll<HTMLScriptElement>(
    `script[type="application/ld+json"]#${PRERENDER_JSONLD_ID}`
  );
  prerenderNodes.forEach((node) => node.remove());

  const existing = Array.from(
    document.head.querySelectorAll<HTMLScriptElement>(
      `script[type="application/ld+json"]#${DYNAMIC_JSONLD_ID}`
    )
  );

  if (!jsonLd) {
    existing.forEach((node) => node.remove());
    return;
  }

  const el = existing[0] ?? document.createElement('script');
  if (existing.length === 0) {
    el.type = 'application/ld+json';
    el.id = DYNAMIC_JSONLD_ID;
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(jsonLd);

  for (let i = 1; i < existing.length; i += 1) {
    existing[i].remove();
  }
}

export function updatePageSeo(config: PageSeoConfig): void {
  if (typeof document === 'undefined' || !document.head) return;

  const title = normalizeText(config.title) || SITE_NAME;
  const description = normalizeText(config.description);
  const robots = config.robots ?? ROBOTS_INDEX;
  const ogTitle = normalizeText(config.ogTitle) || title;
  const ogDescription = normalizeText(config.ogDescription) || description;
  const ogUrl = config.ogUrl ?? config.canonical ?? `${SITE_ORIGIN}/`;
  const ogImage = config.ogImage ?? DEFAULT_OG_IMAGE;

  document.title = title;

  upsertMeta('name', 'description', description);
  upsertMeta('name', 'robots', robots);
  upsertCanonical(config.canonical);

  upsertMeta('property', 'og:type', config.ogType ?? 'website');
  upsertMeta('property', 'og:locale', 'vi_VN');
  upsertMeta('property', 'og:site_name', SITE_NAME);
  upsertMeta('property', 'og:title', ogTitle);
  upsertMeta('property', 'og:description', ogDescription);
  upsertMeta('property', 'og:url', ogUrl);
  upsertMeta('property', 'og:image', ogImage);

  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', ogTitle);
  upsertMeta('name', 'twitter:description', ogDescription);
  upsertMeta('name', 'twitter:image', ogImage);

  syncDynamicJsonLd(config.jsonLd);
}

function buildHomeJsonLd(title: string, description: string, url: string): Record<string, unknown> {
  const hasStaticJsonLd =
    typeof document !== 'undefined' && Boolean(document.getElementById(STATIC_JSONLD_ID));

  const webPageNode = {
    '@type': 'WebPage',
    name: title,
    description,
    url,
    inLanguage: 'vi',
    isPartOf: {
      '@type': 'WebSite',
      '@id': `${SITE_ORIGIN}/#website`,
      name: SITE_NAME,
      url: `${SITE_ORIGIN}/`,
    },
  };

  if (hasStaticJsonLd) {
    return {
      '@context': 'https://schema.org',
      ...webPageNode,
    };
  }

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        name: SITE_NAME,
        alternateName: 'Quiz Tự Học KEYT',
        url: `${SITE_ORIGIN}/`,
        inLanguage: 'vi',
        potentialAction: {
          '@type': 'SearchAction',
          target: `${SITE_ORIGIN}/courses?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'EducationalOrganization',
        name: SITE_NAME,
        url: `${SITE_ORIGIN}/`,
        logo: `${SITE_ORIGIN}/favicon.svg`,
        description,
      },
      webPageNode,
    ],
  };
}

function buildCourseTitle(course: Course): string {
  const code = normalizeText(course.code) || course.id.toUpperCase();
  const name = normalizeText(course.name);
  const suffix = ' | Ôn Thi FPT · Quiz Tự Học';
  const base = name.toLowerCase().includes(code.toLowerCase()) ? name : `${code} — ${name}`;
  const full = `${base}${suffix}`;
  if (full.length <= 72) return full;
  const maxBaseLen = Math.max(20, 72 - suffix.length);
  return `${truncateText(base, maxBaseLen)}${suffix}`;
}

function buildCourseDescription(
  course: Course,
  setCount: number,
  questionCount: number
): string {
  const code = normalizeText(course.code) || course.id.toUpperCase();
  const name = normalizeText(course.name);
  const statsPart =
    setCount > 0
      ? questionCount > 0
        ? `gồm ${setCount} bộ đề (${questionCount.toLocaleString('vi-VN')} câu hỏi)`
        : `gồm ${setCount} bộ đề trắc nghiệm`
      : 'tổng hợp đề thi trắc nghiệm mới nhất';
  const raw = `Ôn thi trắc nghiệm ${code} (${name}) FPT University ${statsPart}, có đáp án và giải thích AI miễn phí trên Quiz Tự Học (KEYT).`;
  return truncateText(raw, 160);
}

export function buildRouteSeoConfig(params: RouteSeoParams): PageSeoConfig {
  const {
    route,
    pathname,
    search,
    selectedCourse,
    selectedSet,
    selectedKnowledgeGroupId,
    selectedKnowledgeGroupLabel,
    currentFlashcardSet,
    courses,
    quizSets,
  } = params;

  const cleanPath = normalizePathname(pathname);
  const publicCourseCount = courses.filter((c) => !c.isCustom).length;
  const totalSetCount = quizSets.filter((s) => !s.id.startsWith('custom_')).length;

  // 1. Course list routes: /, /home, /courses, /stats
  if (route.type === 'course_list') {
    if (route.tab === 'stats') {
      return {
        title: 'Thống Kê Học Tập Cá Nhân | Quiz Tự Học (KEYT)',
        description:
          'Theo dõi tiến độ ôn thi, chuỗi ngày học (streak), XP và phân bổ năng lực theo 7 khối ngành FPT University trên Quiz Tự Học (KEYT).',
        canonical: `${SITE_ORIGIN}/stats`,
        robots: ROBOTS_NOINDEX_NOFOLLOW,
        jsonLd: null,
      };
    }

    if (route.tab === 'home' || cleanPath === '/') {
      const title =
        route.tab === 'home'
          ? `Trang Chủ — Quiz Tự Học (KEYT) | Ôn Thi ${publicCourseCount}+ Môn FPT`
          : `Quiz Tự Học (KEYT) — Ôn Thi Trắc Nghiệm ${publicCourseCount}+ Môn FPT University`;
      const description = truncateText(
        `Nền tảng ôn thi trắc nghiệm Đại học FPT miễn phí với ${publicCourseCount}+ môn học, ${totalSetCount}+ bộ đề FE (PMG201c, MLN111, ITE302c, SWD392), Flashcard và giải thích AI.`,
        158
      );
      const canonical = `${SITE_ORIGIN}/`;
      return {
        title,
        description,
        canonical,
        robots: ROBOTS_INDEX,
        jsonLd: buildHomeJsonLd(title, description, canonical),
      };
    }

    // Library route: /courses (supports ?q= from WebSite SearchAction)
    const query = getQueryParam(search, 'q');
    const canonical = `${SITE_ORIGIN}/courses`;
    const title = query
      ? truncateText(`Tìm "${query}" — Thư Viện Môn Học FPT | Quiz Tự Học (KEYT)`, 72)
      : `Thư Viện ${publicCourseCount}+ Môn Học FPT University — ${totalSetCount}+ Bộ Đề | KEYT`;
    const description = query
      ? truncateText(
          `Kết quả tìm kiếm "${query}" trong thư viện ${publicCourseCount}+ môn học và ${totalSetCount}+ bộ đề thi trắc nghiệm FPT University trên Quiz Tự Học (KEYT).`,
          158
        )
      : truncateText(
          `Khám phá thư viện ${publicCourseCount}+ môn học và ${totalSetCount}+ bộ đề thi trắc nghiệm Đại học FPT theo 7 khối ngành: CNTT, Kinh tế, Marketing, Truyền thông, Thiết kế, Lý luận & Ngôn ngữ.`,
          158
        );

    return {
      title,
      description,
      canonical,
      robots: ROBOTS_INDEX,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Trang chủ',
                item: `${SITE_ORIGIN}/`,
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Thư viện môn học',
                item: canonical,
              },
            ],
          },
          {
            '@type': 'CollectionPage',
            name: title,
            description,
            url: canonical,
            inLanguage: 'vi',
            isPartOf: {
              '@type': 'WebSite',
              '@id': `${SITE_ORIGIN}/#website`,
              name: SITE_NAME,
              url: `${SITE_ORIGIN}/`,
            },
          },
        ],
      },
    };
  }

  // 2. Course detail page: /course/:courseId
  if (route.type === 'course_detail') {
    if (!selectedCourse) {
      return {
        title: 'Không tìm thấy môn học | Quiz Tự Học (KEYT)',
        description:
          'Môn học bạn tìm không tồn tại hoặc đã bị xóa. Quay lại thư viện môn học FPT University trên Quiz Tự Học (KEYT).',
        canonical: `${SITE_ORIGIN}/courses`,
        robots: ROBOTS_NOINDEX_FOLLOW,
        jsonLd: null,
      };
    }

    const courseSets = quizSets.filter((s) => s.courseId === selectedCourse.id);
    const progress = calculateCourseProgress(selectedCourse.id, quizSets);
    const courseCode = normalizeText(selectedCourse.code) || selectedCourse.id.toUpperCase();
    const courseName = normalizeText(selectedCourse.name);
    const canonical = `${SITE_ORIGIN}/course/${selectedCourse.id}`;
    const title = buildCourseTitle(selectedCourse);
    const description = buildCourseDescription(
      selectedCourse,
      courseSets.length,
      progress.totalQuestions
    );

    const graph: Array<Record<string, unknown>> = [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Trang chủ',
            item: `${SITE_ORIGIN}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Thư viện môn học',
            item: `${SITE_ORIGIN}/courses`,
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: courseCode,
            item: canonical,
          },
        ],
      },
      {
        '@type': 'Course',
        name: courseName.toLowerCase().includes(courseCode.toLowerCase())
          ? courseName
          : `${courseCode} — ${courseName}`,
        courseCode,
        description: truncateText(selectedCourse.description || description, 260),
        url: canonical,
        inLanguage: 'vi',
        educationalLevel: 'Đại học FPT',
        provider: {
          '@type': 'EducationalOrganization',
          '@id': `${SITE_ORIGIN}/#organization`,
          name: SITE_NAME,
          url: `${SITE_ORIGIN}/`,
        },
      },
    ];

    if (courseSets.length > 0) {
      graph.push({
        '@type': 'ItemList',
        name: `Danh sách bộ đề trắc nghiệm ${courseCode}`,
        numberOfItems: courseSets.length,
        itemListElement: courseSets.slice(0, 20).map((setItem, index) => {
          const itemDesc = truncateText(setItem.description, 160);
          return {
            '@type': 'ListItem',
            position: index + 1,
            name: normalizeText(setItem.title),
            ...(itemDesc ? { description: itemDesc } : {}),
          };
        }),
      });
    }

    return {
      title,
      description,
      canonical,
      robots: selectedCourse.isCustom ? ROBOTS_NOINDEX_NOFOLLOW : ROBOTS_INDEX,
      jsonLd: selectedCourse.isCustom
        ? null
        : {
            '@context': 'https://schema.org',
            '@graph': graph,
          },
    };
  }

  // 3. Flashcards page: /flashcards
  if (route.type === 'flashcard') {
    const fcTitle = normalizeText(currentFlashcardSet?.title) || 'Thuật ngữ PMG201c';
    const cardCount = currentFlashcardSet?.cards.length ?? 0;
    const canonical = `${SITE_ORIGIN}/flashcards`;
    const title = truncateText(
      `Flashcard ${fcTitle} — Lật Thẻ Ghi Nhớ FPT | Quiz Tự Học`,
      68
    );
    const description = truncateText(
      `Ôn tập nhanh ${cardCount > 0 ? `${cardCount} ` : ''}thẻ ghi nhớ Flashcard ${fcTitle} cho sinh viên FPT University. Lật thẻ thông minh, theo dõi tiến độ đã thuộc miễn phí trên Quiz Tự Học (KEYT).`,
      158
    );

    return {
      title,
      description,
      canonical,
      robots: ROBOTS_INDEX,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Trang chủ',
                item: `${SITE_ORIGIN}/`,
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Flashcard thuật ngữ',
                item: canonical,
              },
            ],
          },
          {
            '@type': 'LearningResource',
            name: `Flashcard ${fcTitle}`,
            description,
            url: canonical,
            inLanguage: 'vi',
            learningResourceType: 'Flashcard',
            educationalLevel: 'Đại học FPT',
            provider: {
              '@type': 'EducationalOrganization',
              '@id': `${SITE_ORIGIN}/#organization`,
              name: SITE_NAME,
              url: `${SITE_ORIGIN}/`,
            },
          },
        ],
      },
    };
  }

  // 4. Quiz page (gated behind QuizAuthGate): /course/:courseId/:setId
  if (route.type === 'quiz') {
    const courseCode = normalizeText(selectedCourse?.code) || route.courseId.toUpperCase();
    const setTitle = normalizeText(selectedSet?.title) || 'Luyện Đề Trắc Nghiệm';
    const groupSuffix =
      selectedKnowledgeGroupId && selectedKnowledgeGroupLabel
        ? ` · ${normalizeText(selectedKnowledgeGroupLabel)}`
        : '';
    const parentCanonical = `${SITE_ORIGIN}/course/${route.courseId}`;
    return {
      title: truncateText(`${setTitle}${groupSuffix} (${courseCode}) | Quiz Tự Học`, 72),
      description: truncateText(
        `Làm bài trắc nghiệm ${setTitle} môn ${courseCode} trên Quiz Tự Học (KEYT). Xem toàn bộ danh sách bộ đề ${courseCode} tại trang môn học.`,
        158
      ),
      canonical: parentCanonical,
      ogUrl: parentCanonical,
      robots: ROBOTS_NOINDEX_FOLLOW,
      jsonLd: null,
    };
  }

  // 5. New custom quiz page: /course/:courseId/new-quiz
  if (route.type === 'new_quiz') {
    const courseCode = normalizeText(selectedCourse?.code) || route.courseId.toUpperCase();
    return {
      title: `Tạo Bộ Đề Mới (${courseCode}) | Quiz Tự Học (KEYT)`,
      description: `Dán câu hỏi và đáp án để tạo bộ đề ôn thi trắc nghiệm cá nhân cho môn ${courseCode} trên Quiz Tự Học (KEYT).`,
      canonical: `${SITE_ORIGIN}/course/${route.courseId}/new-quiz`,
      robots: ROBOTS_NOINDEX_NOFOLLOW,
      jsonLd: null,
    };
  }

  // 6. Private / utility routes: /profile, /admin, /auth/callback
  if (route.type === 'profile') {
    return {
      title: 'Hồ Sơ Học Tập & Tiến Độ | Quiz Tự Học (KEYT)',
      description: 'Quản lý tài khoản Google, XP, chuỗi ngày học và tiến độ ôn thi cá nhân trên Quiz Tự Học (KEYT).',
      canonical: `${SITE_ORIGIN}/profile`,
      robots: ROBOTS_NOINDEX_NOFOLLOW,
      jsonLd: null,
    };
  }

  if (route.type === 'admin') {
    return {
      title: 'Quản Trị Hệ Thống | Quiz Tự Học (KEYT)',
      description: 'Trang quản trị hệ thống Quiz Tự Học (KEYT).',
      canonical: `${SITE_ORIGIN}/admin`,
      robots: ROBOTS_NOINDEX_NOFOLLOW,
      jsonLd: null,
    };
  }

  return {
    title: 'Đang Đăng Nhập Google | Quiz Tự Học (KEYT)',
    description: 'Đang hoàn tất xác thực đăng nhập Google và đồng bộ tiến độ học tập trên Quiz Tự Học (KEYT).',
    canonical: `${SITE_ORIGIN}/auth/callback`,
    robots: ROBOTS_NOINDEX_NOFOLLOW,
    jsonLd: null,
  };
}

export function useRouteSeo(params: RouteSeoParams): void {
  const {
    route,
    pathname,
    search,
    selectedCourse,
    selectedSet,
    selectedKnowledgeGroupId,
    selectedKnowledgeGroupLabel,
    currentFlashcardSet,
    courses,
    quizSets,
  } = params;

  useEffect(() => {
    const seoConfig = buildRouteSeoConfig({
      route,
      pathname,
      search,
      selectedCourse,
      selectedSet,
      selectedKnowledgeGroupId,
      selectedKnowledgeGroupLabel,
      currentFlashcardSet,
      courses,
      quizSets,
    });
    updatePageSeo(seoConfig);
  }, [
    route,
    pathname,
    search,
    selectedCourse,
    selectedSet,
    selectedKnowledgeGroupId,
    selectedKnowledgeGroupLabel,
    currentFlashcardSet,
    courses,
    quizSets,
  ]);
}
