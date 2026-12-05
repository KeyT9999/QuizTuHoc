import React, { useState, useMemo, useEffect, useCallback, useDeferredValue, useTransition, useRef, lazy, Suspense } from 'react';
import type { Course } from '../data/courses';
import type { QuizSetInfo } from '../data/quizSets';
import type { FlashcardSet } from '../data/flashcardData';
import {
  getFlashcardProgress,
  getQuizSetProgressFromMap,
  loadRecentCourseIds,
  readMasteredStorageMap,
} from '../utils/courseStorage';
import type { HomeNavTab } from '../utils/router';
import PassedBadge from './PassedBadge';
import UserAccountMenu from './UserAccountMenu';
import AnnouncementBanner from './AnnouncementBanner';
import HomeBentoHub from './HomeBentoHub';
import { PROGRESS_SYNCED_EVENT } from '../utils/studyProgressEvents';
import { useTheme } from '../context/ThemeContext';
import {
  COURSE_CATEGORIES,
  CATEGORY_META_MAP,
  getCourseCategories,
  courseMatchesCategory,
  type CourseCategory,
  type MajorCategoryKey,
} from '../utils/courseCategories';
import './CourseSelector.css';

const StatsDashboard = lazy(() => import('./StatsDashboard'));
const ThemeHero3DDiorama = lazy(() => import('./ThemeHero3DDiorama'));

const INITIAL_LIBRARY_BATCH = 24;
const LIBRARY_BATCH_STEP = 24;

function formatViNumber(value: number): string {
  return String(Math.max(0, Math.round(value))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

interface CourseProgressSummary {
  totalSets: number;
  totalQuestions: number;
  masteredQuestions: number;
  percent: number;
  isPassed: boolean;
}

const EMPTY_COURSE_PROGRESS: CourseProgressSummary = {
  totalSets: 0,
  totalQuestions: 0,
  masteredQuestions: 0,
  percent: 0,
  isPassed: false,
};

interface CourseSelectorProps {
  courses: Course[];
  quizSets: QuizSetInfo[];
  flashcardSets: FlashcardSet[];
  activeNavTab?: HomeNavTab;
  onChangeNavTab?: (tab: HomeNavTab) => void;
  onSelectCourse: (course: Course) => void;
  onSelectSet?: (set: QuizSetInfo) => void;
  onSelectFlashcard: (fcSet: FlashcardSet) => void;
  onCreateCourseClick: () => void;
  onDeleteCourse: (courseId: string) => void;
}

type SortType = 'default' | 'name_asc' | 'progress_desc' | 'questions_desc';

function isPlainLeftClick(e: React.MouseEvent<HTMLAnchorElement>): boolean {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

function getCourseHref(course: Course): string {
  return course.id === 'flashcard' ? '/flashcards' : `/course/${course.id}`;
}

function readSearchQueryFromUrl(): string {
  try {
    return new URLSearchParams(window.location.search).get('q')?.trim() ?? '';
  } catch {
    return '';
  }
}

interface SubjectTheme {
  primary: string;
  soft: string;
  border: string;
  hoverShadow: string;
  icon: 'book' | 'landmark' | 'folder' | 'code' | 'cloud' | 'globe' | 'tag' | 'cards' | 'grad-cap';
}

function getCourseTheme(course: Course, activeTheme = 'default'): SubjectTheme {
  const courseId = course.id;
  const code = (course.code || courseId).toUpperCase();
  const primaryCat = getCourseCategories(course)[0] || 'it';
  const catMeta = CATEGORY_META_MAP[primaryCat];

  let icon: SubjectTheme['icon'] = catMeta.icon;
  if (code.includes('SDN302') || code.includes('PRC392') || code.includes('CES202') || code.includes('OSP201')) {
    icon = 'cloud';
  } else if (courseId === 'flashcard') {
    icon = 'cards';
  }

  if (activeTheme === 'lotus-zen-sanctuary') {
    return {
      primary: '#A77636',
      soft: 'rgba(247, 236, 214, 0.85)',
      border: 'rgba(167, 118, 54, 0.5)',
      hoverShadow: 'rgba(59, 32, 20, 0.35)',
      icon,
    };
  }

  if (activeTheme === 'fantasy-academy') {
    return {
      primary: '#f59e0b',
      soft: 'rgba(217, 119, 6, 0.16)',
      border: 'rgba(217, 119, 6, 0.4)',
      hoverShadow: 'rgba(217, 119, 6, 0.35)',
      icon,
    };
  }

  if (activeTheme === 'hon-viet') {
    return {
      primary: '#991b1b',
      soft: 'rgba(254, 243, 199, 0.8)',
      border: 'rgba(217, 119, 6, 0.45)',
      hoverShadow: 'rgba(153, 27, 27, 0.25)',
      icon,
    };
  }

  if (activeTheme === 'doraemon-gadget') {
    return {
      primary: '#0096e6',
      soft: 'rgba(56, 189, 248, 0.16)',
      border: 'rgba(56, 189, 248, 0.38)',
      hoverShadow: 'rgba(0, 150, 230, 0.28)',
      icon,
    };
  }

  if (activeTheme === 'billionaire-vault') {
    return {
      primary: '#d4af37',
      soft: 'rgba(212, 175, 55, 0.14)',
      border: 'rgba(212, 175, 55, 0.36)',
      hoverShadow: 'rgba(212, 175, 55, 0.28)',
      icon,
    };
  }

  if (activeTheme === 'shin-kasukabe') {
    return {
      primary: '#ef4444',
      soft: 'rgba(254, 240, 138, 0.45)',
      border: 'rgba(245, 158, 11, 0.48)',
      hoverShadow: 'rgba(239, 68, 68, 0.24)',
      icon,
    };
  }

  if (activeTheme === 'spidey-night') {
    return {
      primary: '#f43f5e',
      soft: 'rgba(225, 29, 72, 0.2)',
      border: 'rgba(56, 189, 248, 0.42)',
      hoverShadow: 'rgba(225, 29, 72, 0.34)',
      icon,
    };
  }

  if (activeTheme === 'cozy-night') {
    return {
      primary: '#38bdf8',
      soft: 'rgba(99, 102, 241, 0.18)',
      border: 'rgba(129, 140, 248, 0.35)',
      hoverShadow: 'rgba(56, 189, 248, 0.28)',
      icon,
    };
  }

  // Modern Light / Default theme
  if (code.includes('MLN111')) {
    return {
      primary: '#8b5cf6',
      soft: '#f5f3ff',
      border: '#ede9fe',
      hoverShadow: 'rgba(139, 92, 246, 0.16)',
      icon: 'book',
    };
  }
  if (code.includes('MLN122')) {
    return {
      primary: '#3b82f6',
      soft: '#eff6ff',
      border: '#dbeafe',
      hoverShadow: 'rgba(59, 130, 246, 0.16)',
      icon: 'landmark',
    };
  }
  if (code.includes('PMG201')) {
    return {
      primary: '#10b981',
      soft: '#ecfdf5',
      border: '#d1fae5',
      hoverShadow: 'rgba(16, 185, 129, 0.16)',
      icon: 'folder',
    };
  }
  if (code.includes('SWD392')) {
    return {
      primary: '#f97316',
      soft: '#fff7ed',
      border: '#ffedd5',
      hoverShadow: 'rgba(249, 115, 22, 0.16)',
      icon: 'code',
    };
  }
  if (code.includes('SDN302')) {
    return {
      primary: '#06b6d4',
      soft: '#ecfeff',
      border: '#cffafe',
      hoverShadow: 'rgba(6, 182, 212, 0.16)',
      icon: 'cloud',
    };
  }
  if (code.includes('JPD')) {
    return {
      primary: '#ec4899',
      soft: '#fdf2f8',
      border: '#fce7f3',
      hoverShadow: 'rgba(236, 72, 153, 0.16)',
      icon: 'globe',
    };
  }
  if (code.includes('CCHN')) {
    return {
      primary: '#f59e0b',
      soft: '#fffbeb',
      border: '#fef3c7',
      hoverShadow: 'rgba(245, 158, 11, 0.16)',
      icon: 'tag',
    };
  }
  if (code.includes('IPR102')) {
    return {
      primary: '#0f766e',
      soft: '#f0fdfa',
      border: '#ccfbf1',
      hoverShadow: 'rgba(15, 118, 110, 0.16)',
      icon: 'landmark',
    };
  }
  if (code.includes('PRM393')) {
    return {
      primary: '#0284c7',
      soft: '#f0f9ff',
      border: '#bae6fd',
      hoverShadow: 'rgba(2, 132, 199, 0.16)',
      icon: 'code',
    };
  }
  if (code.includes('ITE302')) {
    return {
      primary: '#d97706',
      soft: '#fffbeb',
      border: '#fde68a',
      hoverShadow: 'rgba(217, 119, 6, 0.16)',
      icon: 'book',
    };
  }
  if (courseId === 'flashcard') {
    return {
      primary: '#6366f1',
      soft: '#eef2ff',
      border: '#e0e7ff',
      hoverShadow: 'rgba(99, 102, 241, 0.16)',
      icon: 'cards',
    };
  }
  return {
    primary: catMeta.primary,
    soft: catMeta.soft,
    border: catMeta.border,
    hoverShadow: catMeta.hoverShadow,
    icon,
  };
}


function renderSubjectIcon(iconType: SubjectTheme['icon']) {
  switch (iconType) {
    case 'book':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      );
    case 'landmark':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="3" y1="22" x2="21" y2="22" />
          <line x1="6" y1="18" x2="6" y2="11" />
          <line x1="10" y1="18" x2="10" y2="11" />
          <line x1="14" y1="18" x2="14" y2="11" />
          <line x1="18" y1="18" x2="18" y2="11" />
          <polygon points="12 2 20 7 4 7" />
        </svg>
      );
    case 'folder':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
        </svg>
      );
    case 'code':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="16 18 22 12 16 6" />
          <polyline points="8 6 2 12 8 18" />
        </svg>
      );
    case 'cloud':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" />
        </svg>
      );
    case 'globe':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
      );
    case 'tag':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
          <circle cx="7" cy="7" r="1.5" />
        </svg>
      );
    case 'cards':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="7" width="16" height="14" rx="2" />
          <path d="M6 3h12a2 2 0 0 1 2 2v12" />
        </svg>
      );
    default:
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
          <path d="M6 12v5c3 3 9 3 12 0v-5" />
        </svg>
      );
  }
}

function getHomeHeroDetails(theme: string) {
  switch (theme) {
    case 'lotus-zen-sanctuary':
      return {
        eyebrow: '🪷 LIÊN HOA PHẬT QUỐC · THIỀN VIỆN TRI THỨC',
        titlePre: 'Tâm an định tĩnh, ',
        titleHighlight: 'trí tuệ khai hoa',
        desc: 'Không gian tu học lấy cảm hứng từ kiến trúc Phật giáo Việt Nam, hoa sen, vàng đồng và thiền định an yên. Chọn một pháp môn ôn luyện để thắp sáng con đường tri thức.',
        badgeIcon: '🪷',
        badgeTitle: 'Liên Hoa Phật Quốc',
      };
    case 'hon-viet':
      return {
        eyebrow: '⭐ HỒN VIỆT · VĂN MIẾU THƯ PHÒNG',
        titlePre: 'Khơi nguồn tri thức, ',
        titleHighlight: 'vững bước tương lai',
        desc: 'Học tập hôm nay – Dựng xây mai sau. Chọn một môn học để xem toàn bộ danh sách đề thi và theo dõi tiến độ ôn tập.',
        badgeIcon: '🪷',
        badgeTitle: 'Tinh hoa Đại Việt',
      };
    case 'fantasy-academy':
      return {
        eyebrow: '⚔️ HỌC VIỆN MA PHÁP · ĐẤU TRƯỜNG TRI THỨC',
        titlePre: 'Hôm nay bạn muốn ',
        titleHighlight: 'chinh phục bí tịch nào?',
        desc: 'Mở khóa từng pho cổ thư, tích lũy điểm kinh nghiệm và thăng hạng học giả thượng thừa.',
        badgeIcon: '📜',
        badgeTitle: 'Học Viện Ma Pháp',
      };
    case 'doraemon-gadget':
      return {
        eyebrow: '🔔 DORAEMON · TÚI THẦN KỲ 4D & ĐỒI SAO STUDY HUB',
        titlePre: 'Hôm nay cùng Doraemon ',
        titleHighlight: 'khám phá môn học nào?',
        desc: 'Đội Chong Chóng Tre, ăn Bánh Mì Ghi Nhớ và đổi giữa 3 bối cảnh hoài niệm (Đồi Sao Đêm · Bầu Trời · Phòng Nobita) để qua môn nhẹ tựa mây bay!',
        badgeIcon: '🔔',
        badgeTitle: 'Doraemon 4D',
      };
    case 'billionaire-vault':
      return {
        eyebrow: '💎 BILLIONAIRE VAULT · BLACK CARD & $100 USD STUDY HUB',
        titlePre: 'Hôm nay đầu tư trí tuệ vào ',
        titleHighlight: 'môn học sinh lời nào?',
        desc: 'Không gian Private Banking đẳng cấp: 3 chất liệu thẻ (Obsidian · Emerald · 24K Gold), Thẻ Đen 3D xoay tương tác, tài sản USD nhảy số và mưa tờ $100 USD thật khi chốt Combo!',
        badgeIcon: '💎',
        badgeTitle: 'Billionaire Vault',
      };
    case 'shin-kasukabe':
      return {
        eyebrow: '🖍️ SHIN KASUKABE · 4 CẢNH 3D & CHOCOBI STUDY HUB',
        titlePre: 'Hôm nay cùng Shin ',
        titleHighlight: 'chinh phục môn nào?',
        desc: 'Đội Phòng Vệ Kasukabe sẵn sàng! Chọn môn học, đổi giữa 4 khung cảnh 3D và gom sao ChocoBi để qua môn cực mượt.',
      };
    case 'spidey-night':
      return {
        eyebrow: '🕷️ SPIDEY NIGHT-VERSE · NEW YORK STUDY HUB',
        titlePre: 'Đêm nay bạn muốn ',
        titleHighlight: 'bắn tơ chinh phục môn nào?',
        desc: 'With great GPA comes great responsibility! Chọn môn học để kích hoạt Spider-Sense và cày đề xuyên màn đêm.',
        badgeIcon: '🕸️',
        badgeTitle: 'Spidey Night-Verse',
      };
    case 'cozy-night':
      return {
        eyebrow: '☕ GÓC HỌC KHUYA · LOFI STUDY HUB',
        titlePre: 'Đêm nay bạn muốn ',
        titleHighlight: 'ôn tập môn nào?',
        desc: 'Bật một bản nhạc lofi yêu thích, nhâm nhi tách trà ấm và bắt đầu phiên ôn tập hiệu quả.',
        badgeIcon: '🎧',
        badgeTitle: 'Lofi Study Night',
      };
    default:
      return {
        eyebrow: 'THƯ VIỆN MÔN HỌC',
        titlePre: 'Hôm nay bạn muốn ',
        titleHighlight: 'ôn môn nào?',
        desc: 'Chọn một môn học để xem toàn bộ danh sách đề thi và theo dõi tiến độ ôn tập.',
        badgeIcon: '🎓',
        badgeTitle: 'Thư viện môn học',
      };
  }
}

interface SubjectCardProps {
  course: Course;
  compact: boolean;
  theme: string;
  mouseEffectsEnabled: boolean;
  progress: CourseProgressSummary;
  flashcardSet?: FlashcardSet;
  onSelectCourse: (course: Course) => void;
  onSelectFlashcard: (fcSet: FlashcardSet) => void;
  onDeleteCourse: (e: React.MouseEvent, course: Course) => void;
}

const SubjectCard = React.memo(function SubjectCard({
  course,
  compact,
  theme,
  mouseEffectsEnabled,
  progress,
  flashcardSet,
  onSelectCourse,
  onSelectFlashcard,
  onDeleteCourse,
}: SubjectCardProps) {
  const courseTheme = getCourseTheme(course, theme);
  const courseCategories = getCourseCategories(course);

  const handleCardPointerMove = (e: React.MouseEvent<HTMLElement>) => {
    if (!mouseEffectsEnabled) return;
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const rx = ((y - rect.height / 2) / (rect.height / 2)) * -4.2;
    const ry = ((x - rect.width / 2) / (rect.width / 2)) * 4.2;
    el.style.setProperty('--mouse-x', `${x}px`);
    el.style.setProperty('--mouse-y', `${y}px`);
    el.style.setProperty('--card-rx', `${rx.toFixed(2)}deg`);
    el.style.setProperty('--card-ry', `${ry.toFixed(2)}deg`);
  };

  const handleCardPointerLeave = (e: React.MouseEvent<HTMLElement>) => {
    if (!mouseEffectsEnabled) return;
    const el = e.currentTarget;
    el.style.setProperty('--card-rx', '0deg');
    el.style.setProperty('--card-ry', '0deg');
  };

  const TitleTag = compact ? 'h3' : 'h2';
  const courseHref = getCourseHref(course);

  if (course.id === 'flashcard' && flashcardSet) {
    const total = progress.totalQuestions;
    const known = progress.masteredQuestions;
    const percent = progress.percent;
    const isPassed = progress.isPassed;

    return (
      <article
        className={`subject-card ${compact ? 'subject-card--compact' : ''}`}
        style={{
          '--subj-primary': courseTheme.primary,
          '--subj-soft': courseTheme.soft,
          '--subj-border': courseTheme.border,
          '--subj-hover-shadow': courseTheme.hoverShadow,
        } as React.CSSProperties}
        onMouseMove={mouseEffectsEnabled ? handleCardPointerMove : undefined}
        onMouseLeave={mouseEffectsEnabled ? handleCardPointerLeave : undefined}
      >
        <div className="subject-card-header">
          <div className="subject-icon-box">
            {renderSubjectIcon(courseTheme.icon)}
          </div>

          <div className="subject-info-body">
            <div className="subject-pill-row">
              <span className="subject-code-badge">🔄 Thẻ ghi nhớ</span>
            </div>
            <TitleTag className="subject-code-title">
              <a
                href="/flashcards"
                className="subject-card-title-link"
                aria-label={`FLASHCARD — ${course.name}`}
                onClick={(e) => {
                  if (isPlainLeftClick(e)) {
                    e.preventDefault();
                    onSelectFlashcard(flashcardSet);
                  }
                }}
              >
                FLASHCARD
              </a>
            </TitleTag>
            <p className="subject-name-text">{course.name}</p>
            {!compact && <p className="subject-desc-text">{course.description}</p>}
          </div>

          <div className="subject-top-actions">
            <PassedBadge isPassed={isPassed} />
            <span className="subject-open-arrow" aria-hidden="true">↗</span>
          </div>
        </div>

        <div className="subject-progress-section">
          <div className="subject-progress-header">
            <span className="subject-progress-label">Tiến độ ôn tập</span>
            <span className="subject-progress-percent">{percent}%</span>
          </div>
          <div className="subject-progress-track">
            <div className="subject-progress-bar" style={{ width: `${percent}%` }} />
          </div>
        </div>

        <div className="subject-card-footer">
          <div className="subject-stats-row">
            <div className="subject-stat-item">
              <div className="subject-stat-icon-wrap">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <rect x="2" y="7" width="16" height="14" rx="2" />
                  <path d="M6 3h12a2 2 0 0 1 2 2v12" />
                </svg>
              </div>
              <div className="subject-stat-text">
                <span className="subject-stat-value">{total}</span>
                <span className="subject-stat-label">Thuật ngữ</span>
              </div>
            </div>

            <div className="subject-stat-item">
              <div className="subject-stat-icon-wrap">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <div className="subject-stat-text">
                <span className="subject-stat-value">{known}</span>
                <span className="subject-stat-label">Đã thuộc</span>
              </div>
            </div>
          </div>

          <a
            href="/flashcards"
            className="subject-cta-btn"
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation();
              if (isPlainLeftClick(e)) {
                e.preventDefault();
                onSelectFlashcard(flashcardSet);
              }
            }}
          >
            <span>{known > 0 ? 'Tiếp tục học' : 'Lật thẻ ngay'}</span>
            <span aria-hidden="true">→</span>
          </a>
        </div>
      </article>
    );
  }

  return (
    <article
      className={`subject-card ${compact ? 'subject-card--compact' : ''}`}
      style={{
        '--subj-primary': courseTheme.primary,
        '--subj-soft': courseTheme.soft,
        '--subj-border': courseTheme.border,
        '--subj-hover-shadow': courseTheme.hoverShadow,
      } as React.CSSProperties}
      onMouseMove={mouseEffectsEnabled ? handleCardPointerMove : undefined}
      onMouseLeave={mouseEffectsEnabled ? handleCardPointerLeave : undefined}
    >
      <div className="subject-card-header">
        <div className="subject-icon-box">
          {renderSubjectIcon(courseTheme.icon)}
        </div>

        <div className="subject-info-body">
          <div className="subject-pill-row">
            <span className="subject-code-badge">Môn {course.code}</span>
            {courseCategories.map((catKey) => {
              const cm = CATEGORY_META_MAP[catKey];
              return (
                <span
                  key={catKey}
                  className="subject-major-tag"
                  style={
                    {
                      '--tag-color': cm.primary,
                      '--tag-bg': cm.soft,
                      '--tag-border': cm.border,
                    } as React.CSSProperties
                  }
                >
                  {cm.shortLabel}
                </span>
              );
            })}
            {course.isCustom && (
              <span className="subject-custom-tag">Tự tạo</span>
            )}
          </div>
          <TitleTag className="subject-code-title">
            <a
              href={courseHref}
              className="subject-card-title-link"
              aria-label={`${course.code} — ${course.name}`}
              onClick={(e) => {
                if (isPlainLeftClick(e)) {
                  e.preventDefault();
                  onSelectCourse(course);
                }
              }}
            >
              {course.code}
            </a>
          </TitleTag>
          <p className="subject-name-text">{course.name}</p>
          {!compact && <p className="subject-desc-text">{course.description}</p>}
        </div>

        <div className="subject-top-actions">
          <PassedBadge isPassed={progress.isPassed} />

          {course.isCustom && (
            <button
              type="button"
              className="subject-delete-btn"
              title="Xóa môn học này"
              onClick={(e) => onDeleteCourse(e, course)}
            >
              🗑️
            </button>
          )}

          <span className="subject-open-arrow" aria-hidden="true">↗</span>
        </div>
      </div>

      <div className="subject-progress-section">
        <div className="subject-progress-header">
          <span className="subject-progress-label">Tiến độ ôn tập</span>
          <span className="subject-progress-percent">{progress.percent}%</span>
        </div>
        <div className="subject-progress-track">
          <div className="subject-progress-bar" style={{ width: `${progress.percent}%` }} />
        </div>
      </div>

      <div className="subject-card-footer">
        <div className="subject-stats-row">
          <div className="subject-stat-item">
            <div className="subject-stat-icon-wrap">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
            </div>
            <div className="subject-stat-text">
              <span className="subject-stat-value">{progress.totalSets}</span>
              <span className="subject-stat-label">Bộ đề</span>
            </div>
          </div>

          <div className="subject-stat-item">
            <div className="subject-stat-icon-wrap">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <circle cx="12" cy="12" r="10" />
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            </div>
            <div className="subject-stat-text">
              <span className="subject-stat-value">{progress.totalQuestions}</span>
              <span className="subject-stat-label">Câu hỏi</span>
            </div>
          </div>
        </div>

        <a
          href={courseHref}
          className="subject-cta-btn"
          tabIndex={-1}
          onClick={(e) => {
            e.stopPropagation();
            if (isPlainLeftClick(e)) {
              e.preventDefault();
              onSelectCourse(course);
            }
          }}
        >
          <span>Xem bộ đề ({progress.totalSets})</span>
          <span aria-hidden="true">→</span>
        </a>
      </div>
    </article>
  );
});

export default function CourseSelector({
  courses,
  quizSets,
  flashcardSets,
  activeNavTab = 'library',
  onChangeNavTab,
  onSelectCourse,
  onSelectSet,
  onSelectFlashcard,
  onCreateCourseClick,
  onDeleteCourse,
}: CourseSelectorProps) {
  const {
    theme,
    openThemeModal,
    mouseEffectsEnabled,
    toggleMouseEffects,
    hoverTranslateEnabled,
    toggleHoverTranslate,
    shinScene,
    setShinScene,
    moneyFinish,
    setMoneyFinish,
    doraemonScene,
    setDoraemonScene,
  } = useTheme();
  const heroDetails = getHomeHeroDetails(theme);
  const [activeTab, setActiveTab] = useState<HomeNavTab>(activeNavTab);
  const [searchQuery, setSearchQuery] = useState<string>(() => readSearchQueryFromUrl());
  const [selectedCategory, setSelectedCategory] = useState<CourseCategory>('all');
  const [sortOrder, setSortOrder] = useState<SortType>('default');
  const [isSortOpen, setIsSortOpen] = useState(false);
  const [homeSubFilter, setHomeSubFilter] = useState<'all' | 'studying' | 'passed' | 'recent'>('all');
  const [homeQuickSearch, setHomeQuickSearch] = useState('');
  const [syncTick, setSyncTick] = useState(0);
  const [visibleLibraryCount, setVisibleLibraryCount] = useState(INITIAL_LIBRARY_BATCH);
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const deferredHomeQuickSearch = useDeferredValue(homeQuickSearch);
  const [, startTransition] = useTransition();
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);
  const [isWideHeroViewport, setIsWideHeroViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth > 960 : false
  );
  const [isHero3DActivated, setIsHero3DActivated] = useState(false);
  const initialThemeRef = useRef(theme);

  // Only load Three.js WebGL diorama on desktop (> 960px) on explicit hero interaction or theme switch
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 961px)');
    const onChange = (e: MediaQueryListEvent) => setIsWideHeroViewport(e.matches);
    setIsWideHeroViewport(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (isWideHeroViewport && theme !== initialThemeRef.current && !isHero3DActivated) {
      setIsHero3DActivated(true);
    }
  }, [isWideHeroViewport, theme, isHero3DActivated]);

  const activateHero3D = useCallback(() => {
    if (isWideHeroViewport) {
      setIsHero3DActivated(true);
    }
  }, [isWideHeroViewport]);

  const renderHeroStageFallback = (height: number) => (
    <div
      className={`home-hero-3d-placeholder theme-hero-emblem--${theme}`}
      style={{ height }}
      role="button"
      tabIndex={0}
      aria-label="Kích hoạt mô hình 3D tương tác"
      onClick={activateHero3D}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') activateHero3D();
      }}
    >
      <div className="home-hero-emblem-aura" aria-hidden="true" />
      {theme === 'hon-viet' ? (
        <svg
          className="home-hero-emblem-svg"
          width="156"
          height="156"
          viewBox="0 0 160 160"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="keytDrumBronze" cx="50%" cy="46%" r="54%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="42%" stopColor="#d97706" />
              <stop offset="82%" stopColor="#92400e" />
              <stop offset="100%" stopColor="#581c0c" />
            </radialGradient>
          </defs>
          <circle cx="80" cy="80" r="68" fill="url(#keytDrumBronze)" stroke="#fef08a" strokeWidth="2.5" />
          <circle cx="80" cy="80" r="56" stroke="#fde68a" strokeWidth="1.4" strokeDasharray="4 4" opacity="0.85" />
          <circle cx="80" cy="80" r="43" stroke="#fef08a" strokeWidth="1.6" opacity="0.9" />
          <circle cx="80" cy="80" r="28" stroke="#fde68a" strokeWidth="1.4" opacity="0.85" />
          <polygon
            points="80,56 84,71 97,63 89,76 104,80 89,84 97,97 84,89 80,104 76,89 63,97 71,84 56,80 71,76 63,63 76,71"
            fill="#fef08a"
          />
          <circle cx="80" cy="80" r="8" fill="#b91c1c" stroke="#fef08a" strokeWidth="1.5" />
        </svg>
      ) : (
        <svg
          className="home-hero-emblem-svg"
          width="138"
          height="138"
          viewBox="0 0 140 140"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="keytHeroCrystalA" x1="20" y1="12" x2="120" y2="128" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#6366f1" />
              <stop offset="52%" stopColor="#3b82f6" />
              <stop offset="100%" stopColor="#06b6d4" />
            </linearGradient>
            <linearGradient id="keytHeroCrystalB" x1="70" y1="16" x2="70" y2="124" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#c7d2fe" stopOpacity="0.18" />
            </linearGradient>
          </defs>
          <circle cx="70" cy="70" r="56" stroke="url(#keytHeroCrystalA)" strokeWidth="1.5" strokeDasharray="5 6" opacity="0.55" />
          <ellipse cx="70" cy="70" rx="60" ry="24" transform="rotate(-24 70 70)" stroke="url(#keytHeroCrystalA)" strokeWidth="1.8" opacity="0.65" />
          <polygon points="70,18 110,56 70,122 30,56" fill="url(#keytHeroCrystalA)" opacity="0.92" />
          <polygon points="70,18 110,56 70,66" fill="url(#keytHeroCrystalB)" opacity="0.55" />
          <polygon points="70,18 30,56 70,66" fill="#ffffff" opacity="0.34" />
          <circle cx="114" cy="36" r="4.5" fill="#06b6d4" />
          <circle cx="28" cy="96" r="3.5" fill="#6366f1" />
        </svg>
      )}
      <span className="theme-diorama-interactive-hint">
        {theme === 'hon-viet'
          ? '🥁 Di chuột hoặc chạm để xoay Trống Đồng 3D'
          : '✨ Di chuột hoặc chạm để xoay Khối Pha Lê 3D'}
      </span>
    </div>
  );

  useEffect(() => {
    const handleProgressSynced = () => setSyncTick((prev) => prev + 1);
    window.addEventListener(PROGRESS_SYNCED_EVENT, handleProgressSynced);
    return () => window.removeEventListener(PROGRESS_SYNCED_EVENT, handleProgressSynced);
  }, []);

  useEffect(() => {
    const syncSearchFromUrl = () => {
      const nextQuery = readSearchQueryFromUrl();
      setSearchQuery((prev) => (prev === nextQuery ? prev : nextQuery));
    };
    window.addEventListener('popstate', syncSearchFromUrl);
    window.addEventListener('app_route_change', syncSearchFromUrl);
    return () => {
      window.removeEventListener('popstate', syncSearchFromUrl);
      window.removeEventListener('app_route_change', syncSearchFromUrl);
    };
  }, []);

  const removeUrlSearchParam = () => {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('q')) {
        url.searchParams.delete('q');
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
        window.dispatchEvent(new Event('app_route_change'));
      }
    } catch {
      // ignore
    }
  };

  const clearLibrarySearch = () => {
    setSearchQuery('');
    removeUrlSearchParam();
  };

  const handleLibrarySearchChange = (value: string) => {
    setSearchQuery(value);
    if (value.trim() === '') {
      removeUrlSearchParam();
    }
  };

  useEffect(() => {
    setActiveTab(activeNavTab);
  }, [activeNavTab]);

  const switchTab = (tab: HomeNavTab) => {
    setActiveTab(tab);
    if (onChangeNavTab) {
      onChangeNavTab(tab);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const openLibraryWithCategory = (cat: CourseCategory) => {
    startTransition(() => {
      setSelectedCategory(cat);
      setVisibleLibraryCount(INITIAL_LIBRARY_BATCH);
    });
    switchTab('library');
  };

  const handleDeleteCourse = useCallback((e: React.MouseEvent, course: Course) => {
    e.stopPropagation();
    const confirmed = window.confirm(
      `Bạn có chắc chắn muốn xóa môn học "${course.name}" (${course.code}) cùng toàn bộ các đề thi tự tạo thuộc môn này không?`
    );
    if (confirmed) {
      onDeleteCourse(course.id);
    }
  }, [onDeleteCourse]);

  // Đếm số lượng môn học thuộc từng khối ngành (bao gồm các môn học chung 2-3 ngành)
  const categoryCounts = useMemo(() => {
    const counts: Record<CourseCategory, number> = {
      all: courses.length,
      it: 0,
      economics: 0,
      marketing: 0,
      media: 0,
      design: 0,
      politics: 0,
      language: 0,
    };
    for (const c of courses) {
      for (const cat of getCourseCategories(c)) {
        counts[cat] = (counts[cat] || 0) + 1;
      }
    }
    return counts;
  }, [courses]);

  // Tổng hợp dữ liệu thống kê học tập & tiến độ cho cả Trang chủ và Thống kê (O(C + S) single pass)
  const studyStats = useMemo(() => {
    void syncTick;
    const recentIds = loadRecentCourseIds();
    const courseMap = new Map<string, Course>();
    for (const c of courses) {
      courseMap.set(c.id, c);
    }

    // Single pass over quizSets using one localStorage scan (zero per-set IPC calls)
    const masteredMap = readMasteredStorageMap();
    const courseAggMap = new Map<
      string,
      { totalSets: number; totalQuestions: number; masteredQuestions: number }
    >();
    let totalQuestions = 0;
    let totalMastered = 0;
    const startedSets: Array<{
      set: QuizSetInfo;
      course: Course | undefined;
      total: number;
      mastered: number;
      percent: number;
    }> = [];
    const completedSets: QuizSetInfo[] = [];

    for (const set of quizSets) {
      const prog = getQuizSetProgressFromMap(set, masteredMap);
      totalQuestions += prog.total;
      totalMastered += prog.mastered;

      if (set.courseId) {
        const agg = courseAggMap.get(set.courseId);
        if (agg) {
          agg.totalSets += 1;
          agg.totalQuestions += prog.total;
          agg.masteredQuestions += prog.mastered;
        } else {
          courseAggMap.set(set.courseId, {
            totalSets: 1,
            totalQuestions: prog.total,
            masteredQuestions: prog.mastered,
          });
        }
      }

      if (prog.mastered > 0) {
        startedSets.push({
          set,
          course: set.courseId ? courseMap.get(set.courseId) : undefined,
          total: prog.total,
          mastered: prog.mastered,
          percent: prog.percent,
        });
      }
      if (prog.total > 0 && prog.percent >= 100) {
        completedSets.push(set);
      }
    }

    startedSets.sort((a, b) => {
      if (b.percent !== a.percent) return b.percent - a.percent;
      return b.mastered - a.mastered;
    });

    const fcProg = flashcardSets.length > 0
      ? getFlashcardProgress(flashcardSets[0])
      : { total: 0, known: 0, percent: 0 };

    const courseProgressMap = new Map<string, CourseProgressSummary>();

    const studiedCourses: Course[] = [];
    const inProgressCourses: Course[] = [];
    const passedCourses: Course[] = [];

    for (const course of courses) {
      if (course.id === 'flashcard' && flashcardSets.length > 0) {
        const isPassed = (course as any).isPassed === true || fcProg.percent >= 100;
        courseProgressMap.set(course.id, {
          totalSets: 1,
          totalQuestions: fcProg.total,
          masteredQuestions: fcProg.known,
          percent: fcProg.percent,
          isPassed,
        });
        if (fcProg.known > 0 || fcProg.percent > 0) {
          studiedCourses.push(course);
          if (fcProg.percent > 0 && fcProg.percent < 100) inProgressCourses.push(course);
        }
        if (isPassed) passedCourses.push(course);
        continue;
      }

      const agg = courseAggMap.get(course.id);
      const cTotalSets = agg?.totalSets ?? 0;
      const cTotalQuestions = agg?.totalQuestions ?? 0;
      const cMasteredQuestions = agg?.masteredQuestions ?? 0;
      const cPercent = cTotalQuestions > 0 ? Math.round((cMasteredQuestions / cTotalQuestions) * 100) : 0;
      const isPassed = (course as any).isPassed === true || (cTotalQuestions > 0 && cPercent >= 100);
      courseProgressMap.set(course.id, {
        totalSets: cTotalSets,
        totalQuestions: cTotalQuestions,
        masteredQuestions: cMasteredQuestions,
        percent: cPercent,
        isPassed,
      });

      if (cMasteredQuestions > 0 || cPercent > 0) {
        studiedCourses.push(course);
        if (cPercent < 100) {
          inProgressCourses.push(course);
        }
      }
      if (isPassed) {
        passedCourses.push(course);
      }
    }

    // Sắp xếp môn đã học theo tiến độ giảm dần, rồi theo số câu đã thuộc
    studiedCourses.sort((a, b) => {
      const pA = courseProgressMap.get(a.id)!;
      const pB = courseProgressMap.get(b.id)!;
      if (pB.percent !== pA.percent) return pB.percent - pA.percent;
      return pB.masteredQuestions - pA.masteredQuestions;
    });

    // Danh sách môn vừa xem gần đây
    const recentCourses: Course[] = [];
    for (const id of recentIds) {
      const found = courseMap.get(id);
      if (found) recentCourses.push(found);
    }

    // Gộp môn đang học (>0%) + môn vừa xem gần đây (không trùng lặp)
    const activeOrRecentIds = new Set<string>();
    const activeOrRecentCourses: Course[] = [];
    for (const c of [...studiedCourses, ...recentCourses]) {
      if (!activeOrRecentIds.has(c.id)) {
        activeOrRecentIds.add(c.id);
        activeOrRecentCourses.push(c);
      }
    }

    // Top 9 môn tiêu biểu có nhiều bộ đề nhất
    const featuredCourses = [...courses]
      .filter((c) => c.id !== 'flashcard')
      .sort((a, b) => {
        const pA = courseProgressMap.get(a.id)!;
        const pB = courseProgressMap.get(b.id)!;
        if (pB.totalSets !== pA.totalSets) return pB.totalSets - pA.totalSets;
        return pB.totalQuestions - pA.totalQuestions;
      })
      .slice(0, 9);

    const overallPercent = totalQuestions > 0 ? Math.round((totalMastered / totalQuestions) * 100) : 0;

    let studiedCoursesTotalQuestions = 0;
    for (const c of studiedCourses) {
      studiedCoursesTotalQuestions += courseProgressMap.get(c.id)?.totalQuestions ?? 0;
    }

    // Thống kê theo 7 khối ngành FPTU
    const majorKeys: MajorCategoryKey[] = [
      'it',
      'economics',
      'marketing',
      'media',
      'design',
      'politics',
      'language',
    ];

    const majorStats = majorKeys.map((key) => {
      const meta = CATEGORY_META_MAP[key];
      const majorCourses = courses.filter((c) => getCourseCategories(c).includes(key));
      let mStudiedCourses = 0;
      let mPassedCourses = 0;
      let mTotalSets = 0;
      let mTotalQuestions = 0;
      let mMasteredQuestions = 0;

      for (const c of majorCourses) {
        const p = courseProgressMap.get(c.id);
        if (!p) continue;
        mTotalSets += p.totalSets;
        mTotalQuestions += p.totalQuestions;
        mMasteredQuestions += p.masteredQuestions;
        if (p.masteredQuestions > 0 || p.percent > 0) mStudiedCourses++;
        if (p.isPassed) mPassedCourses++;
      }

      const mPercent = mTotalQuestions > 0 ? Math.round((mMasteredQuestions / mTotalQuestions) * 100) : 0;

      return {
        key,
        meta,
        totalCourses: majorCourses.length,
        studiedCourses: mStudiedCourses,
        passedCourses: mPassedCourses,
        totalSets: mTotalSets,
        totalQuestions: mTotalQuestions,
        masteredQuestions: mMasteredQuestions,
        percent: mPercent,
      };
    });

    return {
      courseProgressMap,
      studiedCourses,
      inProgressCourses,
      passedCourses,
      recentCourses,
      activeOrRecentCourses,
      featuredCourses,
      totalQuestions,
      totalMastered,
      studiedCoursesTotalQuestions,
      overallPercent,
      startedSets,
      completedSets,
      flashcardTotal: fcProg.total,
      flashcardKnown: fcProg.known,
      flashcardPercent: fcProg.percent,
      majorStats,
    };
  }, [courses, quizSets, flashcardSets, syncTick]);

  // Compute filtered & sorted courses for Library tab (uses deferred query to keep typing instant)
  const displayedCourses = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();

    // 1. Filter by search & category
    let list = courses.filter((course) => {
      // Category filter
      if (!courseMatchesCategory(course, selectedCategory)) {
        return false;
      }
      // Search filter
      if (q) {
        const matchName = course.name.toLowerCase().includes(q);
        const matchCode = course.code.toLowerCase().includes(q);
        const matchDesc = course.description.toLowerCase().includes(q);
        return matchName || matchCode || matchDesc;
      }
      return true;
    });

    // 2. Sort
    if (sortOrder === 'name_asc') {
      list = [...list].sort((a, b) => a.code.localeCompare(b.code));
    } else if (sortOrder === 'progress_desc') {
      list = [...list].sort((a, b) => {
        const pA = studyStats.courseProgressMap.get(a.id)?.percent ?? 0;
        const pB = studyStats.courseProgressMap.get(b.id)?.percent ?? 0;
        return pB - pA;
      });
    } else if (sortOrder === 'questions_desc') {
      list = [...list].sort((a, b) => {
        const qA = studyStats.courseProgressMap.get(a.id)?.totalQuestions ?? 0;
        const qB = studyStats.courseProgressMap.get(b.id)?.totalQuestions ?? 0;
        return qB - qA;
      });
    }

    return list;
  }, [courses, deferredSearchQuery, selectedCategory, sortOrder, studyStats.courseProgressMap]);

  // Reset progressive batch size whenever library filter/sort/search changes
  useEffect(() => {
    setVisibleLibraryCount(INITIAL_LIBRARY_BATCH);
  }, [deferredSearchQuery, selectedCategory, sortOrder]);

  const visibleDisplayedCourses = useMemo(
    () => displayedCourses.slice(0, visibleLibraryCount),
    [displayedCourses, visibleLibraryCount]
  );
  const hasMoreLibraryCourses = visibleLibraryCount < displayedCourses.length;

  // Progressively load next batch of subject cards as user scrolls near bottom
  useEffect(() => {
    if (activeTab !== 'library' || !hasMoreLibraryCourses) return;
    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          startTransition(() => {
            setVisibleLibraryCount((prev) =>
              Math.min(prev + LIBRARY_BATCH_STEP, displayedCourses.length)
            );
          });
        }
      },
      { rootMargin: '100px 0px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [activeTab, hasMoreLibraryCourses, displayedCourses.length, startTransition]);

  // Danh sách môn hiển thị ở khu vực "Đang học & Gần đây" trên Trang chủ
  const homeActiveList = useMemo(() => {
    if (homeSubFilter === 'studying') return studyStats.studiedCourses;
    if (homeSubFilter === 'passed') return studyStats.passedCourses;
    if (homeSubFilter === 'recent') return studyStats.recentCourses;
    return studyStats.activeOrRecentCourses;
  }, [homeSubFilter, studyStats]);

  const homeQuickMatches = useMemo(() => {
    const q = deferredHomeQuickSearch.trim().toLowerCase();
    if (!q) return [];
    return courses
      .filter(
        (c) =>
          c.code.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [courses, deferredHomeQuickSearch]);

  const hotShortcutCourses = useMemo(() => {
    const codes = ['MLN111', 'HCM202', 'PMG201c', 'SWD392', 'SDN302'];
    return codes
      .map((code) => courses.find((c) => c.code.toLowerCase() === code.toLowerCase()))
      .filter((c): c is Course => Boolean(c));
  }, [courses]);

  const renderCourseCard = (course: Course, compact = false) => (
    <SubjectCard
      key={course.id}
      course={course}
      compact={compact}
      theme={theme}
      mouseEffectsEnabled={mouseEffectsEnabled}
      progress={studyStats.courseProgressMap.get(course.id) ?? EMPTY_COURSE_PROGRESS}
      flashcardSet={flashcardSets[0]}
      onSelectCourse={onSelectCourse}
      onSelectFlashcard={onSelectFlashcard}
      onDeleteCourse={handleDeleteCourse}
    />
  );

  return (
    <div className={`home-dashboard theme-${theme} home-${theme}`}>
      {/* ====================================================================
          1. HEADER NAVIGATION
          ==================================================================== */}
      <header className="home-navbar">
        <div className="home-navbar-inner">
          {/* Brand Logo */}
          <a
            href="/home"
            className="home-brand"
            aria-label="KEYT — Quiz tự học, về Trang chủ"
            onClick={(e) => {
              if (isPlainLeftClick(e)) {
                e.preventDefault();
                switchTab('home');
              }
            }}
          >
            <div className="home-logo-box">K</div>
            <div className="home-brand-text">
              <span className="home-brand-name">KEYT</span>
              <span className="home-brand-subtitle">Quiz tự học</span>
            </div>
          </a>

          {/* Nav Links */}
          <nav className="home-nav-links" aria-label="Điều hướng chính">
            <a
              href="/home"
              className={`home-nav-item ${activeTab === 'home' ? 'active' : ''}`}
              aria-current={activeTab === 'home' ? 'page' : undefined}
              onClick={(e) => {
                if (isPlainLeftClick(e)) {
                  e.preventDefault();
                  switchTab('home');
                }
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
              <span>Trang chủ</span>
            </a>

            <a
              href="/courses"
              className={`home-nav-item ${activeTab === 'library' ? 'active' : ''}`}
              aria-current={activeTab === 'library' ? 'page' : undefined}
              onClick={(e) => {
                if (isPlainLeftClick(e)) {
                  e.preventDefault();
                  switchTab('library');
                }
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
              </svg>
              <span>Thư viện</span>
            </a>

            <a
              href="/stats"
              className={`home-nav-item ${activeTab === 'stats' ? 'active' : ''}`}
              aria-current={activeTab === 'stats' ? 'page' : undefined}
              onClick={(e) => {
                if (isPlainLeftClick(e)) {
                  e.preventDefault();
                  switchTab('stats');
                }
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <line x1="18" y1="20" x2="18" y2="10" />
                <line x1="12" y1="20" x2="12" y2="4" />
                <line x1="6" y1="20" x2="6" y2="14" />
              </svg>
              <span>Thống kê</span>
            </a>

            {/* Quick Toggle: Hover Auto-Translate (Default OFF) */}
            <button
              type="button"
              className={`global-mouse-fx-toggle-btn global-translate-toggle-btn ${hoverTranslateEnabled ? 'is-on' : 'is-off'}`}
              onClick={toggleHoverTranslate}
              title={
                hoverTranslateEnabled
                  ? 'Đang BẬT chế độ di chuột vào tự dịch tiếng Việt (Bấm để tắt)'
                  : 'Đang TẮT chế độ di chuột vào tự dịch (Mặc định tắt — Bấm để bật)'
              }
              aria-pressed={hoverTranslateEnabled}
            >
              <span>🌐</span>
              <span>{hoverTranslateEnabled ? 'Tự dịch: Bật' : 'Tự dịch: Tắt'}</span>
            </button>

            {/* Quick Toggle: Mouse Sparkle Effect */}
            <button
              type="button"
              className={`global-mouse-fx-toggle-btn ${mouseEffectsEnabled ? 'is-on' : 'is-off'}`}
              onClick={toggleMouseEffects}
              title={
                mouseEffectsEnabled
                  ? 'Đang BẬT hiệu ứng di chuột lấp lánh (Bấm để tắt chống rối mắt)'
                  : 'Đang TẮT hiệu ứng di chuột lấp lánh (Bấm để bật lại)'
              }
            >
              <span>{mouseEffectsEnabled ? '✨' : '🛡️'}</span>
              <span>{mouseEffectsEnabled ? 'Hiệu ứng chuột: Bật' : 'Hiệu ứng chuột: Tắt'}</span>
            </button>

            {/* Global Theme Selector Button */}
            <button
              type="button"
              className="global-theme-toggle-btn"
              onClick={openThemeModal}
              title="Đổi giao diện học tập"
            >
              <span>🎨</span>
              <span>Giao diện</span>
            </button>

            {/* User Avatar / Google Account Menu */}
            <UserAccountMenu />
          </nav>
        </div>
      </header>

      <AnnouncementBanner />

      {/* ====================================================================
          TAB 1: TRANG CHỦ (HERO + TIẾN ĐỘ ĐANG HỌC / GẦN ĐÂY + LỐI TẮT NGÀNH)
          ==================================================================== */}
      {activeTab === 'home' && (
        <>
          <section className="home-hero">
            <div className="home-hero-left">
              <span className="home-hero-eyebrow">{heroDetails.eyebrow}</span>
              <h1 className="home-hero-title">
                {heroDetails.titlePre}
                <span className="home-gradient-text">{heroDetails.titleHighlight}</span>
              </h1>
              <p className="home-hero-desc">{heroDetails.desc}</p>

              <div className="home-hero-cta-row">
                <a
                  href="/courses"
                  className="home-hero-primary-btn"
                  onClick={(e) => {
                    if (isPlainLeftClick(e)) {
                      e.preventDefault();
                      switchTab('library');
                    }
                  }}
                >
                  <span>📚 Khám phá Thư viện ({courses.length} môn)</span>
                  <span aria-hidden="true">→</span>
                </a>
                <a
                  href="/stats"
                  className="home-hero-secondary-btn"
                  onClick={(e) => {
                    if (isPlainLeftClick(e)) {
                      e.preventDefault();
                      switchTab('stats');
                    }
                  }}
                >
                  <span>📊 Xem Thống kê học tập</span>
                </a>
              </div>

              {/* Instant Quick Search right inside Home Hero */}
              <div className="home-quick-search-wrap">
                <div className="home-quick-search-box">
                  <span className="home-quick-search-icon" aria-hidden="true">
                    🔍
                  </span>
                  <input
                    type="search"
                    className="home-quick-search-input"
                    placeholder="Tìm nhanh mã môn học (VD: MLN111, SWD392, PMG201c)..."
                    value={homeQuickSearch}
                    onChange={(e) => setHomeQuickSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && homeQuickMatches.length > 0) {
                        onSelectCourse(homeQuickMatches[0]);
                        setHomeQuickSearch('');
                      } else if (e.key === 'Escape') {
                        setHomeQuickSearch('');
                      }
                    }}
                  />
                  {homeQuickSearch && (
                    <button
                      type="button"
                      className="home-quick-search-clear"
                      onClick={() => setHomeQuickSearch('')}
                      aria-label="Xóa tìm kiếm"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {homeQuickMatches.length > 0 && (
                  <div className="home-quick-dropdown" role="listbox">
                    {homeQuickMatches.map((match) => {
                      const prog = studyStats.courseProgressMap.get(match.id);
                      return (
                        <a
                          key={match.id}
                          href={getCourseHref(match)}
                          className="home-quick-option"
                          onClick={(e) => {
                            if (isPlainLeftClick(e)) {
                              e.preventDefault();
                              onSelectCourse(match);
                              setHomeQuickSearch('');
                            }
                          }}
                        >
                          <span className="home-quick-code">{match.code}</span>
                          <span className="home-quick-name">{match.name}</span>
                          <span className="home-quick-prog">
                            {prog ? `${prog.percent}% · ${prog.totalSets} đề` : ''}
                          </span>
                        </a>
                      );
                    })}
                  </div>
                )}

                {hotShortcutCourses.length > 0 && !homeQuickSearch && (
                  <div className="home-quick-shortcuts">
                    <span className="home-quick-shortcuts-lbl">Môn hot:</span>
                    {hotShortcutCourses.map((c) => (
                      <a
                        key={c.id}
                        href={getCourseHref(c)}
                        className="home-quick-shortcut-chip"
                        onClick={(e) => {
                          if (isPlainLeftClick(e)) {
                            e.preventDefault();
                            onSelectCourse(c);
                          }
                        }}
                      >
                        {c.code}
                      </a>
                    ))}
                  </div>
                )}
              </div>

              {theme === 'shin-kasukabe' && (
                <div className="shin-home-scene-bar" role="group" aria-label="Chọn cảnh Kasukabe">
                  <span className="shin-home-scene-label">🎬 Đổi cảnh 3D:</span>
                  {(
                    [
                      { id: 'room', label: '📚 Phòng học' },
                      { id: 'meadow', label: '🌿 Bãi cỏ' },
                      { id: 'hills', label: '☁️ Đồi cừu' },
                      { id: 'rain', label: '🌧️ Phố mưa (Dark)' },
                    ] as const
                  ).map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      className={`shin-home-scene-chip ${shinScene === sc.id ? 'is-active' : ''}`}
                      onClick={() => setShinScene(sc.id)}
                      aria-pressed={shinScene === sc.id}
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
              )}

              {theme === 'billionaire-vault' && (
                <div className="money-home-finish-bar" role="group" aria-label="Chọn chất liệu Billionaire Vault">
                  <span className="money-home-finish-label">💳 Chất liệu thẻ:</span>
                  {(
                    [
                      { id: 'obsidian', label: '🖤 Obsidian Black' },
                      { id: 'emerald', label: '💚 Emerald Old Money' },
                      { id: 'gold', label: '🏆 24K Gold Vault' },
                    ] as const
                  ).map((fin) => (
                    <button
                      key={fin.id}
                      type="button"
                      className={`money-home-finish-chip ${moneyFinish === fin.id ? 'is-active' : ''}`}
                      onClick={() => setMoneyFinish(fin.id)}
                      aria-pressed={moneyFinish === fin.id}
                    >
                      {fin.label}
                    </button>
                  ))}
                </div>
              )}

              {theme === 'doraemon-gadget' && (
                <div className="doraemon-home-scene-bar" role="group" aria-label="Chọn bối cảnh Doraemon">
                  <span className="doraemon-home-scene-label">🚪 Bối cảnh 4D:</span>
                  {(
                    [
                      { id: 'starry', label: '🌌 Đồi Sao Đêm' },
                      { id: 'sky', label: '☁️ Bầu Trời Chong Chóng' },
                      { id: 'room', label: '🚪 Phòng Nobita' },
                    ] as const
                  ).map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      className={`doraemon-home-scene-chip ${doraemonScene === sc.id ? 'is-active' : ''}`}
                      onClick={() => setDoraemonScene(sc.id)}
                      aria-pressed={doraemonScene === sc.id}
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="home-hero-right" onPointerEnter={activateHero3D}>
              <div className="home-hero-3d-stage" style={{ minHeight: 224 }}>
                {isWideHeroViewport && isHero3DActivated ? (
                  <Suspense fallback={renderHeroStageFallback(224)}>
                    <ThemeHero3DDiorama theme={theme} height={224} />
                  </Suspense>
                ) : (
                  renderHeroStageFallback(224)
                )}
              </div>
            </div>
          </section>

          {/* Bento Dashboard Cá nhân hóa: Học tiếp 1 bấm + Tiến độ & Streak 7 ngày + Top Học Bá Live */}
          <HomeBentoHub
            courses={courses}
            quizSets={quizSets}
            flashcardSets={flashcardSets}
            studiedCourses={studyStats.studiedCourses}
            passedCourses={studyStats.passedCourses}
            startedSets={studyStats.startedSets}
            completedSetsCount={studyStats.completedSets.length}
            totalMastered={studyStats.totalMastered}
            studiedCoursesTotalQuestions={studyStats.studiedCoursesTotalQuestions}
            flashcardKnown={studyStats.flashcardKnown}
            onSelectCourse={onSelectCourse}
            onSelectSet={onSelectSet}
            onSwitchTab={switchTab}
          />

          {/* Khu vực 1: Môn đang học (Tiến độ > 0%) & Vừa xem gần đây */}
          <section className="home-section-block">
            <div className="home-section-header">
              <div>
                <h2 className="home-section-title">⚡ Môn đang ôn tập &amp; Vừa xem gần đây</h2>
                <p className="home-section-subtitle">
                  Các môn học bạn đã có tiến độ làm bài (&gt; 0%) hoặc vừa mở xem gần nhất để tiếp tục học ngay.
                </p>
              </div>

              <div className="home-subfilter-pills">
                <button
                  type="button"
                  className={`home-subfilter-pill ${homeSubFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setHomeSubFilter('all')}
                >
                  Tất cả ({studyStats.activeOrRecentCourses.length})
                </button>
                <button
                  type="button"
                  className={`home-subfilter-pill ${homeSubFilter === 'studying' ? 'active' : ''}`}
                  onClick={() => setHomeSubFilter('studying')}
                >
                  Tiến độ &gt; 0% ({studyStats.studiedCourses.length})
                </button>
                <button
                  type="button"
                  className={`home-subfilter-pill ${homeSubFilter === 'passed' ? 'active' : ''}`}
                  onClick={() => setHomeSubFilter('passed')}
                >
                  Đã Pass ({studyStats.passedCourses.length})
                </button>
                <button
                  type="button"
                  className={`home-subfilter-pill ${homeSubFilter === 'recent' ? 'active' : ''}`}
                  onClick={() => setHomeSubFilter('recent')}
                >
                  Vừa xem ({studyStats.recentCourses.length})
                </button>
              </div>
            </div>

            {homeActiveList.length === 0 ? (
              <div className="home-empty-progress-banner">
                <div className="home-empty-progress-left">
                  <span className="home-empty-progress-icon">🚀</span>
                  <div>
                    <h3>Bạn chưa có môn nào ở mục này</h3>
                    <p>
                      Hãy chọn một môn học bất kỳ bên dưới hoặc mở <strong>Thư viện {courses.length} môn</strong> để bắt đầu làm đề — hệ thống sẽ tự động lưu lại tiến độ và các môn bạn vừa học tại đây!
                    </p>
                  </div>
                </div>
                <a
                  href="/courses"
                  className="home-empty-btn"
                  onClick={(e) => {
                    if (isPlainLeftClick(e)) {
                      e.preventDefault();
                      switchTab('library');
                    }
                  }}
                >
                  Mở Thư viện {courses.length} môn →
                </a>
              </div>
            ) : (
              <div className="home-cards-grid home-cards-grid--compact">
                {homeActiveList.map((course) => renderCourseCard(course, true))}
              </div>
            )}
          </section>

          {/* Khu vực 2: Khám phá nhanh theo 7 khối ngành FPTU */}
          <section className="home-section-block">
            <div className="home-section-header">
              <div>
                <h2 className="home-section-title">🎓 Khám phá theo 7 Khối ngành FPT University</h2>
                <p className="home-section-subtitle">
                  Bấm vào từng khối ngành để lọc toàn bộ các môn chuyên ngành và môn học giao thoa (2–4 ngành học chung).
                </p>
              </div>
              <a
                href="/courses"
                className="home-section-link-btn"
                onClick={(e) => {
                  if (isPlainLeftClick(e)) {
                    e.preventDefault();
                    openLibraryWithCategory('all');
                  }
                }}
              >
                Xem tất cả {courses.length} môn →
              </a>
            </div>

            <div className="home-major-grid">
              {studyStats.majorStats.map((m) => (
                <div
                  key={m.key}
                  className="home-major-card"
                  style={
                    {
                      '--major-color': m.meta.primary,
                      '--major-soft': m.meta.soft,
                      '--major-border': m.meta.border,
                    } as React.CSSProperties
                  }
                  onClick={() => openLibraryWithCategory(m.key)}
                  role="button"
                  tabIndex={0}
                >
                  <div className="home-major-card-top">
                    <span className="home-major-badge">{m.meta.shortLabel}</span>
                    <span className="home-major-count">{m.totalCourses} môn</span>
                  </div>
                  <h3 className="home-major-title">{m.meta.label}</h3>
                  <p className="home-major-meta">
                    {m.totalSets} bộ đề · {formatViNumber(m.totalQuestions)} câu hỏi
                  </p>
                  <div className="home-major-progress-row">
                    <span>Đã học: {m.studiedCourses}/{m.totalCourses} môn</span>
                    <strong>{m.percent}%</strong>
                  </div>
                  <div className="home-major-bar-track">
                    <div className="home-major-bar-fill" style={{ width: `${m.percent}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Khu vực 3: Môn học tiêu biểu nhiều bộ đề nhất */}
          <section className="home-section-block" style={{ marginBottom: 40 }}>
            <div className="home-section-header">
              <div>
                <h2 className="home-section-title">🔥 Môn học tiêu biểu nhiều bộ đề nhất</h2>
                <p className="home-section-subtitle">
                  Các môn đại cương, chính trị, quản lý dự án và chuyên ngành có kho đề lớn nhất tại FPTU.
                </p>
              </div>
              <a
                href="/courses"
                className="home-section-link-btn"
                onClick={(e) => {
                  if (isPlainLeftClick(e)) {
                    e.preventDefault();
                    switchTab('library');
                  }
                }}
              >
                Mở toàn bộ Thư viện ({courses.length} môn) →
              </a>
            </div>

            <div className="home-cards-grid home-cards-grid--compact">
              {studyStats.featuredCourses.map((course) => renderCourseCard(course, true))}
            </div>
          </section>
        </>
      )}

      {/* ====================================================================
          TAB 2: THƯ VIỆN (TOÀN BỘ 207 MÔN HỌC & 566 BỘ ĐỀ + BỘ LỌC 7 NGÀNH)
          ==================================================================== */}
      {activeTab === 'library' && (
        <>
          <section className="home-hero">
            <div className="home-hero-left">
              <span className="home-hero-eyebrow">{heroDetails.eyebrow}</span>
              <h1 className="home-hero-title">
                {heroDetails.titlePre}
                <span className="home-gradient-text">{heroDetails.titleHighlight}</span>
              </h1>
              <p className="home-hero-desc">{heroDetails.desc}</p>

              {theme === 'shin-kasukabe' && (
                <div className="shin-home-scene-bar" role="group" aria-label="Chọn cảnh Kasukabe">
                  <span className="shin-home-scene-label">🎬 Đổi cảnh 3D:</span>
                  {(
                    [
                      { id: 'room', label: '📚 Phòng học' },
                      { id: 'meadow', label: '🌿 Bãi cỏ' },
                      { id: 'hills', label: '☁️ Đồi cừu' },
                      { id: 'rain', label: '🌧️ Phố mưa (Dark)' },
                    ] as const
                  ).map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      className={`shin-home-scene-chip ${shinScene === sc.id ? 'is-active' : ''}`}
                      onClick={() => setShinScene(sc.id)}
                      aria-pressed={shinScene === sc.id}
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
              )}

              {theme === 'billionaire-vault' && (
                <div className="money-home-finish-bar" role="group" aria-label="Chọn chất liệu Billionaire Vault">
                  <span className="money-home-finish-label">💳 Chất liệu thẻ:</span>
                  {(
                    [
                      { id: 'obsidian', label: '🖤 Obsidian Black' },
                      { id: 'emerald', label: '💚 Emerald Old Money' },
                      { id: 'gold', label: '🏆 24K Gold Vault' },
                    ] as const
                  ).map((fin) => (
                    <button
                      key={fin.id}
                      type="button"
                      className={`money-home-finish-chip ${moneyFinish === fin.id ? 'is-active' : ''}`}
                      onClick={() => setMoneyFinish(fin.id)}
                      aria-pressed={moneyFinish === fin.id}
                    >
                      {fin.label}
                    </button>
                  ))}
                </div>
              )}

              {theme === 'doraemon-gadget' && (
                <div className="doraemon-home-scene-bar" role="group" aria-label="Chọn bối cảnh Doraemon">
                  <span className="doraemon-home-scene-label">🚪 Bối cảnh 4D:</span>
                  {(
                    [
                      { id: 'starry', label: '🌌 Đồi Sao Đêm' },
                      { id: 'sky', label: '☁️ Bầu Trời Chong Chóng' },
                      { id: 'room', label: '🚪 Phòng Nobita' },
                    ] as const
                  ).map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      className={`doraemon-home-scene-chip ${doraemonScene === sc.id ? 'is-active' : ''}`}
                      onClick={() => setDoraemonScene(sc.id)}
                      aria-pressed={doraemonScene === sc.id}
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="home-hero-right" onPointerEnter={activateHero3D}>
              <div className="home-hero-3d-stage" style={{ minHeight: 250 }}>
                {isWideHeroViewport && isHero3DActivated ? (
                  <Suspense fallback={renderHeroStageFallback(250)}>
                    <ThemeHero3DDiorama theme={theme} height={250} />
                  </Suspense>
                ) : (
                  renderHeroStageFallback(250)
                )}
              </div>
            </div>
          </section>

          <section className="home-search-filter-section">
            <div className="home-search-row">
              <div className="home-search-input-wrap">
                <svg
                  className="home-search-icon"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  type="text"
                  className="home-search-input"
                  placeholder="Tìm kiếm mã môn hoặc tên môn học (VD: IPR102, SWD392, MKT, JPD...)"
                  value={searchQuery}
                  onChange={(e) => handleLibrarySearchChange(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="home-search-clear-btn"
                    onClick={clearLibrarySearch}
                    title="Xóa tìm kiếm"
                  >
                    ✕
                  </button>
                )}
              </div>

              <div className="home-sort-dropdown-wrap">
                <button
                  type="button"
                  className="home-sort-btn"
                  onClick={() => setIsSortOpen((prev) => !prev)}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <line x1="4" y1="6" x2="20" y2="6" />
                    <line x1="7" y1="12" x2="17" y2="12" />
                    <line x1="10" y1="18" x2="14" y2="18" />
                  </svg>
                  <span>Sắp xếp</span>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>

                {isSortOpen && (
                  <div className="home-sort-menu">
                    <button
                      type="button"
                      className={`home-sort-option ${sortOrder === 'default' ? 'active' : ''}`}
                      onClick={() => {
                        startTransition(() => setSortOrder('default'));
                        setIsSortOpen(false);
                      }}
                    >
                      Mặc định
                    </button>
                    <button
                      type="button"
                      className={`home-sort-option ${sortOrder === 'name_asc' ? 'active' : ''}`}
                      onClick={() => {
                        startTransition(() => setSortOrder('name_asc'));
                        setIsSortOpen(false);
                      }}
                    >
                      Mã môn A → Z
                    </button>
                    <button
                      type="button"
                      className={`home-sort-option ${sortOrder === 'progress_desc' ? 'active' : ''}`}
                      onClick={() => {
                        startTransition(() => setSortOrder('progress_desc'));
                        setIsSortOpen(false);
                      }}
                    >
                      Tiến độ cao nhất
                    </button>
                    <button
                      type="button"
                      className={`home-sort-option ${sortOrder === 'questions_desc' ? 'active' : ''}`}
                      onClick={() => {
                        startTransition(() => setSortOrder('questions_desc'));
                        setIsSortOpen(false);
                      }}
                    >
                      Nhiều câu hỏi nhất
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="home-category-chips">
              {COURSE_CATEGORIES.map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  className={`home-category-chip ${selectedCategory === cat.key ? 'active' : ''}`}
                  onClick={() => startTransition(() => setSelectedCategory(cat.key))}
                >
                  {cat.key === 'all' ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                      <rect x="3" y="3" width="7" height="7" />
                      <rect x="14" y="3" width="7" height="7" />
                      <rect x="14" y="14" width="7" height="7" />
                      <rect x="3" y="14" width="7" height="7" />
                    </svg>
                  ) : cat.key === 'it' ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <polyline points="16 18 22 12 16 6" />
                      <polyline points="8 6 2 12 8 18" />
                    </svg>
                  ) : cat.key === 'economics' ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <line x1="3" y1="22" x2="21" y2="22" />
                      <line x1="6" y1="18" x2="6" y2="11" />
                      <line x1="10" y1="18" x2="10" y2="11" />
                      <line x1="14" y1="18" x2="14" y2="11" />
                      <line x1="18" y1="18" x2="18" y2="11" />
                      <polygon points="12 2 20 7 4 7" />
                    </svg>
                  ) : cat.key === 'marketing' ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                      <circle cx="7" cy="7" r="1.5" />
                    </svg>
                  ) : cat.key === 'media' ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                    </svg>
                  ) : cat.key === 'design' ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <path d="M12 19l7-7 3 3-7 7-3-3z" />
                      <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
                      <path d="M2 2l7.586 7.586" />
                      <circle cx="11" cy="11" r="2" />
                    </svg>
                  ) : cat.key === 'politics' ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="2" y1="12" x2="22" y2="12" />
                      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                    </svg>
                  )}
                  <span>{cat.label}</span>
                  <span className="home-category-count">{categoryCounts[cat.key]}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="home-cards-container" aria-label="Danh sách môn học">
            <div className="home-cards-grid">
              {displayedCourses.length === 0 ? (
                <div className="home-empty-state">
                  <h3>Không tìm thấy môn học nào</h3>
                  <p>Thử tìm với từ khóa khác hoặc bấm hiển thị tất cả môn học.</p>
                  <button
                    type="button"
                    className="home-empty-btn"
                    onClick={() => {
                      clearLibrarySearch();
                      setSelectedCategory('all');
                    }}
                  >
                    Hiển thị tất cả môn học
                  </button>
                </div>
              ) : (
                visibleDisplayedCourses.map((course) => renderCourseCard(course))
              )}

              {/* Thẻ Tạo môn học mới */}
              <article
                className="subject-card-add"
                onClick={onCreateCourseClick}
                tabIndex={0}
                role="button"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') onCreateCourseClick();
                }}
              >
                <div className="add-card-body">
                  <div className="add-icon-circle">+</div>
                  <div className="add-info-text">
                    <span className="home-hero-eyebrow" style={{ marginBottom: 6 }}>MÔN HỌC CỦA BẠN</span>
                    <h3>Tạo môn học mới</h3>
                    <p>
                      Thêm môn học mới để tổ chức, dán đề và theo dõi lộ trình ôn tập của riêng bạn.
                    </p>
                  </div>
                </div>

                <div className="add-card-footer">
                  <button
                    type="button"
                    className="add-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCreateCourseClick();
                    }}
                  >
                    <span>Tạo môn học</span>
                    <span aria-hidden="true">→</span>
                  </button>
                </div>
              </article>
            </div>

            {hasMoreLibraryCourses && (
              <div className="home-load-more-bar" ref={loadMoreSentinelRef}>
                <span className="home-load-more-status">
                  Đang hiển thị {visibleDisplayedCourses.length} / {displayedCourses.length} môn học
                </span>
                <div className="home-load-more-actions">
                  <button
                    type="button"
                    className="home-load-more-btn"
                    onClick={() =>
                      startTransition(() =>
                        setVisibleLibraryCount((prev) =>
                          Math.min(prev + LIBRARY_BATCH_STEP, displayedCourses.length)
                        )
                      )
                    }
                  >
                    Xem thêm {Math.min(LIBRARY_BATCH_STEP, displayedCourses.length - visibleDisplayedCourses.length)} môn →
                  </button>
                  <button
                    type="button"
                    className="home-load-more-btn home-load-more-btn--secondary"
                    onClick={() =>
                      startTransition(() => setVisibleLibraryCount(displayedCourses.length))
                    }
                  >
                    Hiển thị tất cả
                  </button>
                </div>
              </div>
            )}
          </section>
        </>
      )}

      {/* ====================================================================
          TAB 3: THỐNG KÊ HỌC TẬP CÁ NHÂN (PERSONAL ANALYTICS DASHBOARD v2)
          ==================================================================== */}
      {activeTab === 'stats' && (
        <Suspense
          fallback={
            <div className="app-error-state" role="status" aria-live="polite">
              <h3>Đang tải bảng thống kê...</h3>
              <p>Vui lòng đợi trong giây lát.</p>
            </div>
          }
        >
          <StatsDashboard
            courses={courses}
            quizSets={quizSets}
            flashcardSets={flashcardSets}
            courseProgressMap={studyStats.courseProgressMap}
            studiedCourses={studyStats.studiedCourses}
            inProgressCourses={studyStats.inProgressCourses}
            passedCourses={studyStats.passedCourses}
            startedSets={studyStats.startedSets}
            completedSets={studyStats.completedSets}
            totalMastered={studyStats.totalMastered}
            studiedCoursesTotalQuestions={studyStats.studiedCoursesTotalQuestions}
            flashcardTotal={studyStats.flashcardTotal}
            flashcardKnown={studyStats.flashcardKnown}
            flashcardPercent={studyStats.flashcardPercent}
            majorStats={studyStats.majorStats}
            onSelectCourse={onSelectCourse}
            onSelectSet={onSelectSet}
            onSelectFlashcard={onSelectFlashcard}
            onSwitchTab={switchTab}
            onOpenMajorLibrary={(major) => openLibraryWithCategory(major)}
          />
        </Suspense>
      )}

      {/* ====================================================================
          5. FOOTER
          ==================================================================== */}
      <footer className="home-footer">
        <div className="home-footer-inner">
          <span>KEYT © 2026 · Nền tảng ôn thi trắc nghiệm sinh viên</span>
          <div className="home-footer-links">
            <a
              href="/courses"
              onClick={(e) => {
                if (isPlainLeftClick(e)) {
                  e.preventDefault();
                  switchTab('library');
                }
              }}
            >
              Thư viện môn học
            </a>
            {flashcardSets.length > 0 && (
              <a
                href="/flashcards"
                onClick={(e) => {
                  if (isPlainLeftClick(e)) {
                    e.preventDefault();
                    onSelectFlashcard(flashcardSets[0]);
                  }
                }}
              >
                Flashcard
              </a>
            )}
            <a href="#privacy">Privacy & Legal</a>
            <a href="#contact">Contact Support</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
