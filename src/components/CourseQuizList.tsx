import React, { useState, useMemo, useRef, useEffect } from 'react';
import type { Course } from '../data/courses';
import type { QuizSetInfo } from '../data/quizSets';
import { getQuizSetProgress, calculateCourseProgress } from '../utils/courseStorage';
import PassedBadge from './PassedBadge';
import UserAccountMenu from './UserAccountMenu';
import { useAuth } from '../context/AuthContext';
import { PROGRESS_SYNCED_EVENT } from '../utils/studyProgressEvents';
import { useTheme } from '../context/ThemeContext';
import ZenTempleWatermark from './ZenTempleWatermark';
import LotusFlowerSvg from './LotusFlowerSvg';
import './CourseQuizList.css';

interface CourseQuizListProps {
  course: Course;
  quizSets: QuizSetInfo[];
  onSelectSet: (set: QuizSetInfo) => void;
  onBack: () => void;
  onNavigateTab?: (tab: 'home' | 'library' | 'stats') => void;
  onCreateQuizSet: () => void;
  onDeleteQuizSet?: (setId: string) => void;
}

type SortType = 'default' | 'name_asc' | 'progress_desc' | 'questions_desc' | 'questions_asc';

function isPlainLeftClick(e: React.MouseEvent<HTMLAnchorElement>): boolean {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

// 4-Color Accent System Cycling
const CARD_COLOR_THEMES = [
  {
    key: 'purple',
    accent: '#6366f1',
    borderLeft: '#8b5cf6',
    badgeBg: '#f5f3ff',
    badgeText: '#6d28d9',
    badgeBorder: '#ede9fe',
    btnBg: '#4f46e5',
    btnHover: '#4338ca',
  },
  {
    key: 'blue',
    accent: '#3b82f6',
    borderLeft: '#3b82f6',
    badgeBg: '#eff6ff',
    badgeText: '#1d4ed8',
    badgeBorder: '#dbeafe',
    btnBg: '#2563eb',
    btnHover: '#1d4ed8',
  },
  {
    key: 'green',
    accent: '#10b981',
    borderLeft: '#10b981',
    badgeBg: '#ecfdf5',
    badgeText: '#047857',
    badgeBorder: '#d1fae5',
    btnBg: '#10b981',
    btnHover: '#059669',
  },
  {
    key: 'orange',
    accent: '#f97316',
    borderLeft: '#f97316',
    badgeBg: '#fff7ed',
    badgeText: '#c2410c',
    badgeBorder: '#ffedd5',
    btnBg: '#f97316',
    btnHover: '#ea580c',
  },
];

function getCardColorTheme(index: number, activeTheme: string) {
  if (activeTheme === 'hon-viet') {
    const HON_VIET_ACCENTS = [
      {
        accent: '#b91c1c',
        borderLeft: '#d97706',
        badgeBg: 'rgba(254, 243, 199, 0.85)',
        badgeText: '#851015',
        badgeBorder: 'rgba(217, 119, 6, 0.4)',
        btnBg: '#991b1b',
        btnHover: '#7f1d1d',
      },
      {
        accent: '#d97706',
        borderLeft: '#b91c1c',
        badgeBg: 'rgba(254, 243, 199, 0.85)',
        badgeText: '#92400e',
        badgeBorder: 'rgba(217, 119, 6, 0.4)',
        btnBg: '#991b1b',
        btnHover: '#7f1d1d',
      },
      {
        accent: '#047857',
        borderLeft: '#d97706',
        badgeBg: 'rgba(236, 253, 245, 0.85)',
        badgeText: '#065f46',
        badgeBorder: 'rgba(16, 185, 129, 0.4)',
        btnBg: '#991b1b',
        btnHover: '#7f1d1d',
      },
      {
        accent: '#c2410c',
        borderLeft: '#b91c1c',
        badgeBg: 'rgba(255, 237, 213, 0.85)',
        badgeText: '#9a3412',
        badgeBorder: 'rgba(234, 88, 12, 0.4)',
        btnBg: '#991b1b',
        btnHover: '#7f1d1d',
      },
    ];
    return HON_VIET_ACCENTS[index % HON_VIET_ACCENTS.length];
  }

  if (activeTheme === 'fantasy-academy') {
    const FANTASY_ACCENTS = [
      {
        accent: '#f59e0b',
        borderLeft: '#f59e0b',
        badgeBg: 'rgba(217, 119, 6, 0.18)',
        badgeText: '#fef3c7',
        badgeBorder: 'rgba(217, 119, 6, 0.45)',
        btnBg: '#d97706',
        btnHover: '#b45309',
      },
      {
        accent: '#10b981',
        borderLeft: '#10b981',
        badgeBg: 'rgba(16, 185, 129, 0.18)',
        badgeText: '#a7f3d0',
        badgeBorder: 'rgba(16, 185, 129, 0.45)',
        btnBg: '#059669',
        btnHover: '#047857',
      },
      {
        accent: '#3b82f6',
        borderLeft: '#3b82f6',
        badgeBg: 'rgba(59, 130, 246, 0.18)',
        badgeText: '#bfdbfe',
        badgeBorder: 'rgba(59, 130, 246, 0.45)',
        btnBg: '#2563eb',
        btnHover: '#1d4ed8',
      },
      {
        accent: '#ec4899',
        borderLeft: '#ec4899',
        badgeBg: 'rgba(236, 72, 153, 0.18)',
        badgeText: '#fbcfe8',
        badgeBorder: 'rgba(236, 72, 153, 0.45)',
        btnBg: '#db2777',
        btnHover: '#be185d',
      },
    ];
    return FANTASY_ACCENTS[index % FANTASY_ACCENTS.length];
  }

  if (activeTheme === 'doraemon-gadget') {
    const DORAEMON_ACCENTS = [
      {
        accent: '#0096e6',
        borderLeft: '#38bdf8',
        badgeBg: 'rgba(56, 189, 248, 0.16)',
        badgeText: '#7dd3fc',
        badgeBorder: 'rgba(56, 189, 248, 0.45)',
        btnBg: '#0096e6',
        btnHover: '#0284c7',
      },
      {
        accent: '#f472b6',
        borderLeft: '#f472b6',
        badgeBg: 'rgba(244, 114, 182, 0.16)',
        badgeText: '#fbcfe8',
        badgeBorder: 'rgba(244, 114, 182, 0.45)',
        btnBg: '#ec4899',
        btnHover: '#db2777',
      },
      {
        accent: '#facc15',
        borderLeft: '#facc15',
        badgeBg: 'rgba(250, 204, 21, 0.16)',
        badgeText: '#fef08a',
        badgeBorder: 'rgba(250, 204, 21, 0.45)',
        btnBg: '#d97706',
        btnHover: '#b45309',
      },
      {
        accent: '#ef4444',
        borderLeft: '#ef4444',
        badgeBg: 'rgba(239, 68, 68, 0.16)',
        badgeText: '#fecaca',
        badgeBorder: 'rgba(239, 68, 68, 0.45)',
        btnBg: '#dc2626',
        btnHover: '#b91c1c',
      },
    ];
    return DORAEMON_ACCENTS[index % DORAEMON_ACCENTS.length];
  }

  if (activeTheme === 'billionaire-vault') {
    const MONEY_ACCENTS = [
      {
        accent: '#d4af37',
        borderLeft: '#d4af37',
        badgeBg: 'rgba(212, 175, 55, 0.16)',
        badgeText: '#f3d37a',
        badgeBorder: 'rgba(212, 175, 55, 0.45)',
        btnBg: '#b8860b',
        btnHover: '#d4af37',
      },
      {
        accent: '#10b981',
        borderLeft: '#10b981',
        badgeBg: 'rgba(16, 185, 129, 0.16)',
        badgeText: '#6ee7b7',
        badgeBorder: 'rgba(16, 185, 129, 0.44)',
        btnBg: '#047857',
        btnHover: '#059669',
      },
      {
        accent: '#f59e0b',
        borderLeft: '#f3d37a',
        badgeBg: 'rgba(245, 158, 11, 0.16)',
        badgeText: '#fde68a',
        badgeBorder: 'rgba(245, 158, 11, 0.44)',
        btnBg: '#b45309',
        btnHover: '#d97706',
      },
      {
        accent: '#34d399',
        borderLeft: '#d4af37',
        badgeBg: 'rgba(52, 211, 153, 0.15)',
        badgeText: '#a7f3d0',
        badgeBorder: 'rgba(52, 211, 153, 0.4)',
        btnBg: '#065f46',
        btnHover: '#047857',
      },
    ];
    return MONEY_ACCENTS[index % MONEY_ACCENTS.length];
  }

  if (activeTheme === 'shin-kasukabe') {
    const SHIN_ACCENTS = [
      {
        accent: '#ef4444',
        borderLeft: '#ef4444',
        badgeBg: 'rgba(239, 68, 68, 0.14)',
        badgeText: '#dc2626',
        badgeBorder: 'rgba(239, 68, 68, 0.36)',
        btnBg: '#ef4444',
        btnHover: '#dc2626',
      },
      {
        accent: '#10b981',
        borderLeft: '#10b981',
        badgeBg: 'rgba(16, 185, 129, 0.14)',
        badgeText: '#047857',
        badgeBorder: 'rgba(16, 185, 129, 0.38)',
        btnBg: '#10b981',
        btnHover: '#059669',
      },
      {
        accent: '#f59e0b',
        borderLeft: '#f59e0b',
        badgeBg: 'rgba(245, 158, 11, 0.16)',
        badgeText: '#b45309',
        badgeBorder: 'rgba(245, 158, 11, 0.42)',
        btnBg: '#f59e0b',
        btnHover: '#d97706',
      },
      {
        accent: '#0ea5e9',
        borderLeft: '#0ea5e9',
        badgeBg: 'rgba(14, 165, 233, 0.15)',
        badgeText: '#0369a1',
        badgeBorder: 'rgba(14, 165, 233, 0.38)',
        btnBg: '#0ea5e9',
        btnHover: '#0284c7',
      },
    ];
    return SHIN_ACCENTS[index % SHIN_ACCENTS.length];
  }

  if (activeTheme === 'spidey-night') {
    const SPIDEY_ACCENTS = [
      {
        accent: '#f43f5e',
        borderLeft: '#e11d48',
        badgeBg: 'rgba(225, 29, 72, 0.2)',
        badgeText: '#fecdd3',
        badgeBorder: 'rgba(244, 63, 94, 0.48)',
        btnBg: '#e11d48',
        btnHover: '#be123c',
      },
      {
        accent: '#38bdf8',
        borderLeft: '#2563eb',
        badgeBg: 'rgba(56, 189, 248, 0.18)',
        badgeText: '#bae6fd',
        badgeBorder: 'rgba(56, 189, 248, 0.45)',
        btnBg: '#2563eb',
        btnHover: '#1d4ed8',
      },
      {
        accent: '#fbbf24',
        borderLeft: '#f59e0b',
        badgeBg: 'rgba(245, 158, 11, 0.18)',
        badgeText: '#fef3c7',
        badgeBorder: 'rgba(251, 191, 36, 0.45)',
        btnBg: '#d97706',
        btnHover: '#b45309',
      },
      {
        accent: '#a78bfa',
        borderLeft: '#7c3aed',
        badgeBg: 'rgba(139, 92, 246, 0.18)',
        badgeText: '#ede9fe',
        badgeBorder: 'rgba(167, 139, 250, 0.45)',
        btnBg: '#7c3aed',
        btnHover: '#6d28d9',
      },
    ];
    return SPIDEY_ACCENTS[index % SPIDEY_ACCENTS.length];
  }

  if (activeTheme === 'cozy-night') {
    const COZY_ACCENTS = [
      {
        accent: '#38bdf8',
        borderLeft: '#38bdf8',
        badgeBg: 'rgba(56, 189, 248, 0.16)',
        badgeText: '#bae6fd',
        badgeBorder: 'rgba(56, 189, 248, 0.35)',
        btnBg: '#0284c7',
        btnHover: '#0369a1',
      },
      {
        accent: '#818cf8',
        borderLeft: '#818cf8',
        badgeBg: 'rgba(129, 140, 248, 0.16)',
        badgeText: '#e0e7ff',
        badgeBorder: 'rgba(129, 140, 248, 0.35)',
        btnBg: '#6366f1',
        btnHover: '#4f46e5',
      },
      {
        accent: '#f472b6',
        borderLeft: '#f472b6',
        badgeBg: 'rgba(244, 114, 182, 0.16)',
        badgeText: '#fce7f3',
        badgeBorder: 'rgba(244, 114, 182, 0.35)',
        btnBg: '#db2777',
        btnHover: '#be185d',
      },
      {
        accent: '#34d399',
        borderLeft: '#34d399',
        badgeBg: 'rgba(52, 211, 153, 0.16)',
        badgeText: '#d1fae5',
        badgeBorder: 'rgba(52, 211, 153, 0.35)',
        btnBg: '#059669',
        btnHover: '#047857',
      },
    ];
    return COZY_ACCENTS[index % COZY_ACCENTS.length];
  }

  if (activeTheme === 'lotus-zen-sanctuary') {
    const LOTUS_ZEN_ACCENTS = [
      {
        accent: '#A77636',
        borderLeft: '#A77636',
        badgeBg: 'rgba(167, 118, 54, 0.16)',
        badgeText: '#634115',
        badgeBorder: 'rgba(167, 118, 54, 0.48)',
        btnBg: '#A77636',
        btnHover: '#8C5E22',
      },
      {
        accent: '#42665C',
        borderLeft: '#42665C',
        badgeBg: 'rgba(66, 102, 92, 0.15)',
        badgeText: '#1F453B',
        badgeBorder: 'rgba(66, 102, 92, 0.45)',
        btnBg: '#42665C',
        btnHover: '#2E4C44',
      },
      {
        accent: '#7B3026',
        borderLeft: '#7B3026',
        badgeBg: 'rgba(123, 48, 38, 0.14)',
        badgeText: '#6E2219',
        badgeBorder: 'rgba(123, 48, 38, 0.42)',
        btnBg: '#7B3026',
        btnHover: '#5E221B',
      },
      {
        accent: '#B8893A',
        borderLeft: '#B8893A',
        badgeBg: 'rgba(184, 137, 58, 0.16)',
        badgeText: '#6B4912',
        badgeBorder: 'rgba(184, 137, 58, 0.46)',
        btnBg: '#A77636',
        btnHover: '#8C5E22',
      },
    ];
    return LOTUS_ZEN_ACCENTS[index % LOTUS_ZEN_ACCENTS.length];
  }

  return CARD_COLOR_THEMES[index % CARD_COLOR_THEMES.length];
}

// Academic study illustration for hero right side
function CourseHeroVisual({ theme }: { theme?: string }) {
  if (theme === 'doraemon-gadget') {
    return (
      <div
        className="course-hero-doraemon-visual"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '260px',
          height: '185px',
          position: 'relative',
        }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 240 175" width="235" height="170" fill="none">
          <defs>
            <radialGradient id="doraCourseGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.4" />
              <stop offset="55%" stopColor="#f472b6" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#07142b" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="doraDoorGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f9a8d4" />
              <stop offset="55%" stopColor="#f472b6" />
              <stop offset="100%" stopColor="#db2777" />
            </linearGradient>
            <radialGradient id="doraCourseBell" cx="35%" cy="30%" r="65%">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="50%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#ca8a04" />
            </radialGradient>
          </defs>
          <circle cx="120" cy="88" r="78" fill="url(#doraCourseGlow)" />
          {/* Orbiting Sky Ring */}
          <ellipse
            cx="120"
            cy="92"
            rx="84"
            ry="26"
            transform="rotate(-12 120 92)"
            stroke="#38bdf8"
            strokeWidth="2.4"
            strokeDasharray="7 6"
          />
          {/* Iconic Pink Anywhere Door */}
          <rect x="74" y="30" width="64" height="108" rx="6" fill="url(#doraDoorGrad)" stroke="#fbcfe8" strokeWidth="2.5" />
          <rect x="82" y="38" width="48" height="42" rx="3" fill="rgba(255,255,255,0.18)" stroke="#fce7f3" strokeWidth="1.5" />
          <rect x="82" y="88" width="48" height="42" rx="3" fill="rgba(255,255,255,0.18)" stroke="#fce7f3" strokeWidth="1.5" />
          <circle cx="124" cy="84" r="4.5" fill="#fde047" stroke="#854d0e" strokeWidth="1.5" />
          {/* Floating Golden Bell Emblem */}
          <circle cx="158" cy="112" r="24" fill="url(#doraCourseBell)" stroke="#854d0e" strokeWidth="2.5" />
          <path d="M135 107 Q158 102 181 107" stroke="#854d0e" strokeWidth="2.2" />
          <circle cx="158" cy="119" r="4" fill="#1e293b" />
          <line x1="158" y1="123" x2="158" y2="133" stroke="#1e293b" strokeWidth="2.5" strokeLinecap="round" />
          {/* Floating Take-copter above Door */}
          <rect x="84" y="18" width="44" height="4" rx="2" fill="#facc15" />
          <rect x="104" y="21" width="4" height="9" fill="#f59e0b" />
          {/* Twinkling Stars */}
          <text x="34" y="54" fontSize="16" fill="#fde047">★</text>
          <text x="192" y="58" fontSize="14" fill="#7dd3fc">✦</text>
        </svg>
      </div>
    );
  }

  if (theme === 'billionaire-vault') {
    return (
      <div
        className="course-hero-money-visual"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '280px',
          height: '190px',
          position: 'relative',
        }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 260 180" width="250" height="175" fill="none">
          <defs>
            <radialGradient id="moneyCourseGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#d4af37" stopOpacity="0.34" />
              <stop offset="55%" stopColor="#10b981" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#08090c" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="moneyCardBg" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#171921" />
              <stop offset="50%" stopColor="#08090c" />
              <stop offset="100%" stopColor="#1a150b" />
            </linearGradient>
            <linearGradient id="moneyGoldLine" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#d4af37" />
              <stop offset="100%" stopColor="#9a7322" />
            </linearGradient>
          </defs>
          <circle cx="130" cy="90" r="82" fill="url(#moneyCourseGlow)" />
          {/* Tilted Emerald $100 Reserve Layer behind card */}
          <rect
            x="48"
            y="42"
            width="164"
            height="100"
            rx="12"
            transform="rotate(-7 130 92)"
            fill="#072219"
            stroke="#10b981"
            strokeOpacity="0.65"
            strokeWidth="1.5"
          />
          {/* Main Obsidian Titanium Black Card */}
          <rect
            x="44"
            y="42"
            width="172"
            height="106"
            rx="13"
            fill="url(#moneyCardBg)"
            stroke="url(#moneyGoldLine)"
            strokeWidth="2"
          />
          <rect
            x="52"
            y="50"
            width="156"
            height="90"
            rx="8"
            fill="none"
            stroke="rgba(212,175,55,0.35)"
            strokeWidth="1"
          />
          {/* 24K Gold EMV Chip */}
          <rect x="64" y="76" width="26" height="20" rx="4" fill="url(#moneyGoldLine)" />
          <line x1="64" y1="86" x2="90" y2="86" stroke="#5c3d08" strokeWidth="1" />
          <line x1="77" y1="76" x2="77" y2="96" stroke="#5c3d08" strokeWidth="1" />
          {/* Brand & USD Mark */}
          <text x="62" y="67" fill="#f3d37a" fontSize="8.8" fontWeight="800" letterSpacing="1.1" fontFamily="Georgia, serif">
            KEYT PRIVATE
          </text>
          <text x="200" y="67" textAnchor="end" fill="#6ee7b7" fontSize="8" fontWeight="800" letterSpacing="0.5" fontFamily="sans-serif">
            USD · 24K
          </text>
          <text x="174" y="114" fill="rgba(243,211,122,0.22)" fontSize="34" fontWeight="900" fontFamily="Georgia, serif">
            $
          </text>
          <text x="64" y="124" fill="#fde68a" fontSize="11" fontWeight="700" fontFamily="monospace" letterSpacing="1.5">
            4000 8888 0100
          </text>
          {/* Floating Gold Sparkles */}
          <text x="24" y="54" fontSize="15" fill="#f3d37a">✦</text>
          <text x="224" y="138" fontSize="14" fill="#34d399">✦</text>
        </svg>
      </div>
    );
  }

  if (theme === 'shin-kasukabe') {
    return (
      <div
        className="course-hero-shin-visual"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 175,
          height: 140,
        }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 180 140" width="175" height="140" fill="none">
          <defs>
            <linearGradient id="shinHeroHex" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#34d399" />
              <stop offset="100%" stopColor="#059669" />
            </linearGradient>
          </defs>
          {/* Floating Pastel Clouds */}
          <ellipse cx="42" cy="96" rx="28" ry="13" fill="rgba(255,255,255,0.75)" />
          <ellipse cx="140" cy="42" rx="26" ry="12" fill="rgba(255,255,255,0.75)" />
          {/* Playful Crayon Ring */}
          <ellipse
            cx="90"
            cy="72"
            rx="66"
            ry="22"
            transform="rotate(-14 90 72)"
            stroke="#ef4444"
            strokeWidth="3.2"
            strokeDasharray="8 6"
          />
          {/* Iconic ChocoBi Hexagon Box Emblem */}
          <polygon
            points="90,22 130,44 130,96 90,118 50,96 50,44"
            fill="url(#shinHeroHex)"
            stroke="#fde047"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <polygon
            points="90,42 98,60 117,61 102,73 107,91 90,81 73,91 78,73 63,61 82,60"
            fill="#fde047"
            stroke="#ef4444"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          {/* Cute Sparkle Stars */}
          <text x="26" y="42" fontSize="18" fill="#f59e0b">★</text>
          <text x="144" y="106" fontSize="16" fill="#ef4444">✦</text>
        </svg>
      </div>
    );
  }

  if (theme === 'spidey-night') {
    return (
      <div
        className="course-hero-spidey-visual"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '300px',
          height: '200px',
          position: 'relative',
        }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 260 190" width="250" height="184" fill="none">
          <defs>
            <radialGradient id="spideyCourseHalo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#e11d48" stopOpacity="0.4" />
              <stop offset="55%" stopColor="#2563eb" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#060918" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="spideyCourseRing" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f43f5e" />
              <stop offset="55%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#fbbf24" />
            </linearGradient>
          </defs>
          <circle cx="130" cy="95" r="84" fill="url(#spideyCourseHalo)" />
          {/* Spider Web Mandala */}
          <g stroke="rgba(248,250,252,0.28)" strokeWidth="1.2">
            <line x1="130" y1="16" x2="130" y2="174" />
            <line x1="51" y1="95" x2="209" y2="95" />
            <line x1="74" y1="39" x2="186" y2="151" />
            <line x1="186" y1="39" x2="74" y2="151" />
            <circle cx="130" cy="95" r="28" />
            <circle cx="130" cy="95" r="52" />
            <circle cx="130" cy="95" r="74" strokeDasharray="6 5" stroke="url(#spideyCourseRing)" strokeWidth="2" />
          </g>
          {/* Central Stylized Spidey Mask Badge */}
          <ellipse cx="130" cy="95" rx="30" ry="34" fill="#e11d48" stroke="#060918" strokeWidth="4" />
          <path d="M107 84 Q119 86 126 101 Q114 104 108 93 Z" fill="#ffffff" stroke="#060918" strokeWidth="3" strokeLinejoin="round" />
          <path d="M153 84 Q141 86 134 101 Q146 104 152 93 Z" fill="#ffffff" stroke="#060918" strokeWidth="3" strokeLinejoin="round" />
        </svg>
      </div>
    );
  }

  if (theme === 'lotus-zen-sanctuary') {
    return (
      <div className="course-hero-lotus-visual" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '320px', height: '220px', position: 'relative' }}>
        <div style={{ position: 'absolute', width: '220px', height: '220px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(216,179,106,0.25) 0%, rgba(167,118,54,0.06) 55%, transparent 70%)', filter: 'blur(10px)', animation: 'lotusGlowPulse 5s ease-in-out infinite' }} />
        <LotusFlowerSvg size={160} glow={true} color="#D8B36A" />
      </div>
    );
  }

  return (
    <svg
      className="course-hero-illustration"
      viewBox="0 0 340 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        {/* Soft Background Radial Glow */}
        <radialGradient id="heroGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#818CF8" stopOpacity="0.22" />
          <stop offset="60%" stopColor="#C7D2FE" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#C7D2FE" stopOpacity="0" />
        </radialGradient>

        {/* Book 1 Gradients (Bottom) */}
        <linearGradient id="book1Spine" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>

        {/* Book 2 Gradients (Middle Pink/Purple) */}
        <linearGradient id="book2Spine" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F472B6" />
          <stop offset="100%" stopColor="#DB2777" />
        </linearGradient>

        {/* Book 3 Gradients (Top Blue) */}
        <linearGradient id="book3Spine" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#4338CA" />
        </linearGradient>

        {/* Plant leaf gradients */}
        <linearGradient id="leafGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>

        {/* Academic bust/relief gradient */}
        <linearGradient id="bustGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#EEF2FF" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#E0E7FF" stopOpacity="0.75" />
        </linearGradient>
      </defs>

      {/* Decorative dot matrix pattern */}
      <g opacity="0.4" fill="#818CF8">
        <circle cx="20" cy="30" r="1.5" />
        <circle cx="36" cy="30" r="1.5" />
        <circle cx="52" cy="30" r="1.5" />
        <circle cx="68" cy="30" r="1.5" />
        <circle cx="20" cy="46" r="1.5" />
        <circle cx="36" cy="46" r="1.5" />
        <circle cx="52" cy="46" r="1.5" />
        <circle cx="68" cy="46" r="1.5" />
        <circle cx="20" cy="62" r="1.5" />
        <circle cx="36" cy="62" r="1.5" />
        <circle cx="52" cy="62" r="1.5" />
        <circle cx="68" cy="62" r="1.5" />
      </g>

      {/* Ambient background glow */}
      <circle cx="240" cy="110" r="105" fill="url(#heroGlow)" />

      {/* Soft ground shadow */}
      <ellipse cx="180" cy="195" rx="135" ry="14" fill="#CBD5E1" opacity="0.45" />

      {/* STACKED BOOKS (Perspective Isometric) */}
      {/* Book 1 (Bottom Cyan/Blue) */}
      <g id="bookBottom">
        <rect x="75" y="156" width="160" height="28" rx="6" fill="#0284C7" />
        <rect x="88" y="160" width="144" height="20" rx="3" fill="#F8FAFC" />
        <rect x="73" y="156" width="16" height="28" rx="5" fill="url(#book1Spine)" />
        {/* Bookmark ribbon */}
        <path d="M125 170 L133 186 L141 170 Z" fill="#F59E0B" />
      </g>

      {/* Book 2 (Middle Pink/Magenta) */}
      <g id="bookMiddle">
        <rect x="88" y="126" width="150" height="26" rx="6" fill="#BE185D" />
        <rect x="100" y="130" width="135" height="18" rx="3" fill="#FFFFFF" />
        <rect x="86" y="126" width="16" height="26" rx="5" fill="url(#book2Spine)" />
        {/* Line on pages */}
        <line x1="108" y1="139" x2="225" y2="139" stroke="#E2E8F0" strokeWidth="1" />
      </g>

      {/* Book 3 (Top Indigo) */}
      <g id="bookTop">
        <rect x="102" y="96" width="138" height="26" rx="6" fill="#3730A3" />
        <rect x="114" y="100" width="123" height="18" rx="3" fill="#F1F5F9" />
        <rect x="100" y="96" width="16" height="26" rx="5" fill="url(#book3Spine)" />
      </g>

      {/* POTTED SUCCULENT PLANT */}
      <g id="succulentPlant">
        {/* Pot */}
        <ellipse cx="155" cy="98" rx="16" ry="6" fill="#E2E8F0" />
        <path d="M141 98 L145 124 L165 124 L169 98 Z" fill="#FFFFFF" />
        <path d="M145 124 Q155 128 165 124 Z" fill="#E2E8F0" />
        {/* Leaves */}
        <path d="M155 96 Q146 80 152 68 Q158 80 155 96 Z" fill="url(#leafGrad)" />
        <path d="M153 96 Q138 88 136 78 Q148 84 153 96 Z" fill="url(#leafGrad)" opacity="0.9" />
        <path d="M157 96 Q172 88 174 78 Q162 84 157 96 Z" fill="url(#leafGrad)" opacity="0.9" />
        <path d="M155 95 Q150 86 148 76 Q156 82 155 95 Z" fill="#10B981" />
      </g>

      {/* ACADEMIC BUST / MEDALLION EMBLEM */}
      <g id="academicBust" transform="translate(225, 42)">
        {/* Soft shadow */}
        <ellipse cx="36" cy="148" rx="32" ry="7" fill="#CBD5E1" opacity="0.4" />
        {/* Pedestal */}
        <rect x="16" y="128" width="40" height="18" rx="4" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
        <rect x="12" y="142" width="48" height="8" rx="3" fill="#F1F5F9" stroke="#E2E8F0" strokeWidth="1" />
        {/* Bust Sculpted Body */}
        <path
          d="M20 128 C20 108 26 98 36 98 C46 98 52 108 52 128 Z"
          fill="url(#bustGrad)"
          stroke="#CBD5E1"
          strokeWidth="1.2"
        />
        {/* Head */}
        <circle cx="36" cy="80" r="16" fill="url(#bustGrad)" stroke="#CBD5E1" strokeWidth="1.2" />
        {/* Hair / Beard Profile Sculpting */}
        <path
          d="M26 80 Q24 70 34 66 Q44 64 48 72 Q50 80 46 88 Q40 96 32 94 Q26 92 26 80 Z"
          fill="#DBEAFE"
          opacity="0.8"
        />
        {/* Graduation cap or Academic halo motif */}
        <path d="M18 64 L36 56 L54 64 L36 72 Z" fill="#4F46E5" opacity="0.85" />
        <rect x="26" y="67" width="20" height="7" rx="2" fill="#4338CA" opacity="0.85" />
        <line x1="48" y1="65" x2="52" y2="78" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="52" cy="79" r="1.8" fill="#F59E0B" />
      </g>

      {/* Decorative floating academic stars */}
      <g fill="#F59E0B" opacity="0.85">
        <path d="M295 48 L296.5 52 L301 53 L297.5 56 L298.5 60 L295 57.5 L291.5 60 L292.5 56 L289 53 L293.5 52 Z" />
        <path d="M68 98 L69 101 L72 101.8 L69.8 104 L70.4 107 L68 105 L65.6 107 L66.2 104 L64 101.8 L67 101 Z" opacity="0.65" />
      </g>
    </svg>
  );
}

// Icon for course hero rounded square
function renderCourseHeroIcon(code: string) {
  const c = code.toUpperCase();
  if (c.includes('MLN111') || c.includes('ITE302')) {
    // Open Book
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    );
  }
  if (c.includes('MLN122') || c.includes('IPR102')) {
    // Landmark
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="3" y1="22" x2="21" y2="22" />
        <line x1="6" y1="18" x2="6" y2="11" />
        <line x1="10" y1="18" x2="10" y2="11" />
        <line x1="14" y1="18" x2="14" y2="11" />
        <line x1="18" y1="18" x2="18" y2="11" />
        <polygon points="12 2 20 7 4 7" />
      </svg>
    );
  }
  if (c.includes('PMG201') || c.includes('EVN301')) {
    // Folder
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
      </svg>
    );
  }
  if (c.includes('SWD392') || c.includes('PRM393')) {
    // Code
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="16 18 22 12 16 6" />
        <polyline points="8 6 2 12 8 18" />
      </svg>
    );
  }
  // Default Graduation Cap
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
      <path d="M6 12v5c3 3 9 3 12 0v-5" />
    </svg>
  );
}

export default function CourseQuizList({
  course,
  quizSets,
  onSelectSet,
  onBack,
  onNavigateTab,
  onCreateQuizSet,
  onDeleteQuizSet,
}: CourseQuizListProps) {
  const {
    theme: activeTheme,
    openThemeModal,
    mouseEffectsEnabled,
    toggleMouseEffects,
    hoverTranslateEnabled,
    toggleHoverTranslate,
  } = useTheme();
  const { isAuthenticated, isBackendReady, loginWithGoogle } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<SortType>('default');
  const [isSortOpen, setIsSortOpen] = useState(false);
  const [syncTick, setSyncTick] = useState(0);
  const sortRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleProgressSynced = () => setSyncTick((prev) => prev + 1);
    window.addEventListener(PROGRESS_SYNCED_EVENT, handleProgressSynced);
    return () => window.removeEventListener(PROGRESS_SYNCED_EVENT, handleProgressSynced);
  }, []);

  // Close sort menu on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (sortRef.current && !sortRef.current.contains(event.target as Node)) {
        setIsSortOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter all sets belonging to current course
  const courseSets = useMemo(() => {
    return quizSets.filter((set) => set.courseId === course.id);
  }, [quizSets, course.id]);

  // Overall course progress
  const courseProgress = useMemo(() => {
    void syncTick;
    return calculateCourseProgress(course.id, quizSets);
  }, [course.id, quizSets, syncTick]);

  // Filtered & Sorted sets
  const filteredSets = useMemo(() => {
    void syncTick;
    let list = courseSets;

    // Search by title, description, category, or badge
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((set) => {
        const titleMatch = set.title.toLowerCase().includes(q);
        const descMatch = set.description?.toLowerCase().includes(q);
        const badgeMatch = set.badge?.toLowerCase().includes(q);
        const catMatch = set.category?.toLowerCase().includes(q);
        return titleMatch || descMatch || badgeMatch || catMatch;
      });
    }

    // Sort order
    if (sortOrder === 'name_asc') {
      list = [...list].sort((a, b) => a.title.localeCompare(b.title, 'vi'));
    } else if (sortOrder === 'progress_desc') {
      list = [...list].sort((a, b) => {
        const pA = getQuizSetProgress(a).percent;
        const pB = getQuizSetProgress(b).percent;
        return pB - pA;
      });
    } else if (sortOrder === 'questions_desc') {
      list = [...list].sort((a, b) => {
        const qA = getQuizSetProgress(a).total;
        const qB = getQuizSetProgress(b).total;
        return qB - qA;
      });
    } else if (sortOrder === 'questions_asc') {
      list = [...list].sort((a, b) => {
        const qA = getQuizSetProgress(a).total;
        const qB = getQuizSetProgress(b).total;
        return qA - qB;
      });
    }

    return list;
  }, [courseSets, searchQuery, sortOrder, syncTick]);

  const handleDeleteSet = (e: React.MouseEvent, set: QuizSetInfo) => {
    e.stopPropagation();
    const confirmed = window.confirm(
      `Bạn có chắc chắn muốn xóa bộ đề "${set.title}" không?`
    );
    if (confirmed && onDeleteQuizSet) {
      onDeleteQuizSet(set.id);
    }
  };

  // Circular progress calculations for Course Stats Card 3
  const ringRadius = 16;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (ringCircumference * Math.min(courseProgress.percent, 100)) / 100;

  return (
    <div className={`course-quiz-dashboard theme-${activeTheme} course-${activeTheme}`}>
      {activeTheme === 'lotus-zen-sanctuary' && (
        <div className="course-theme-watermark" aria-hidden="true" style={{ position: 'absolute', top: 100, right: 20, opacity: 0.035, pointerEvents: 'none' }}>
          <ZenTempleWatermark size={680} opacity={0.035} color="#A77636" />
        </div>
      )}
      {/* ====================================================================
          1. HEADER / NAVBAR
          ==================================================================== */}
      <header className="course-nav">
        <div className="course-nav-inner">
          {/* Left: Back button + Brand */}
          <div className="course-nav-left">
            <a
              href="/courses"
              className="course-back-btn"
              onClick={(e) => {
                if (isPlainLeftClick(e)) {
                  e.preventDefault();
                  onBack();
                }
              }}
              title="Quay lại danh sách môn học"
              aria-label="Danh sách môn học"
            >
              <span className="course-back-arrow" aria-hidden="true">←</span>
              <span>Danh sách môn học</span>
            </a>

            <a
              href="/courses"
              className="course-brand"
              onClick={(e) => {
                if (isPlainLeftClick(e)) {
                  e.preventDefault();
                  onBack();
                }
              }}
              aria-label="KEYT — Quiz tự học, về Thư viện môn học"
            >
              <div className="course-logo-box">K</div>
              <div className="course-brand-text">
                <span className="course-brand-name">KEYT</span>
                <span className="course-brand-subtitle">Quiz tự học</span>
              </div>
            </a>
          </div>

          {/* Right: Nav Links + User Avatar */}
          <nav className="course-nav-links" aria-label="Điều hướng chính">
            <a
              href="/home"
              className="course-nav-item"
              onClick={(e) => {
                if (isPlainLeftClick(e)) {
                  e.preventDefault();
                  if (onNavigateTab) onNavigateTab('home');
                  else onBack();
                }
              }}
              title="Về trang chủ ôn tập"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
              <span>Trang chủ</span>
            </a>

            <a
              href="/courses"
              className="course-nav-item active"
              onClick={(e) => {
                if (isPlainLeftClick(e)) {
                  e.preventDefault();
                  if (onNavigateTab) onNavigateTab('library');
                  else onBack();
                }
              }}
              title="Quay lại Thư viện môn học"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
              </svg>
              <span>Thư viện</span>
            </a>

            <a
              href="/stats"
              className="course-nav-item"
              onClick={(e) => {
                if (isPlainLeftClick(e)) {
                  e.preventDefault();
                  if (onNavigateTab) onNavigateTab('stats');
                  else onBack();
                }
              }}
              title="Xem thống kê học tập cá nhân"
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

            {/* Avatar / Google Account Menu */}
            <UserAccountMenu />
          </nav>
        </div>
      </header>

      {/* ====================================================================
          2. MAIN CONTENT
          ==================================================================== */}
      <div className="course-main-content">
        <nav className="course-breadcrumb" aria-label="Breadcrumb">
          <ol className="course-breadcrumb-list">
            <li className="course-breadcrumb-item">
              <a
                href="/"
                className="course-breadcrumb-link"
                onClick={(e) => {
                  if (isPlainLeftClick(e)) {
                    e.preventDefault();
                    if (onNavigateTab) onNavigateTab('home');
                    else onBack();
                  }
                }}
              >
                Trang chủ
              </a>
            </li>
            <li className="course-breadcrumb-sep" aria-hidden="true">/</li>
            <li className="course-breadcrumb-item">
              <a
                href="/courses"
                className="course-breadcrumb-link"
                onClick={(e) => {
                  if (isPlainLeftClick(e)) {
                    e.preventDefault();
                    if (onNavigateTab) onNavigateTab('library');
                    else onBack();
                  }
                }}
              >
                Thư viện môn học
              </a>
            </li>
            <li className="course-breadcrumb-sep" aria-hidden="true">/</li>
            <li className="course-breadcrumb-item course-breadcrumb-current" aria-current="page">
              {course.code}
            </li>
          </ol>
        </nav>

        {/* ====================================================================
            3. COURSE HERO
            ==================================================================== */}
        <section className="course-hero">
          <div className="course-hero-left">
            <div className="course-hero-icon-box">
              {renderCourseHeroIcon(course.code)}
            </div>

            <div className="course-hero-info">
              <span className="course-hero-badge">
                {activeTheme === 'hon-viet'
                  ? `🇻🇳 DI SẢN · MÔN ${course.code}`
                  : activeTheme === 'fantasy-academy'
                  ? `⚔️ BÍ TỊCH · PHÓ BẢN ${course.code}`
                  : activeTheme === 'doraemon-gadget'
                  ? `🔔 TÚI THẦN KỲ 4D · MÔN ${course.code}`
                  : activeTheme === 'billionaire-vault'
                  ? `💎 PRIVATE VAULT · MÔN ${course.code}`
                  : activeTheme === 'shin-kasukabe'
                  ? `🖍️ KASUKABE · MÔN ${course.code}`
                  : activeTheme === 'spidey-night'
                  ? `🕷️ NIGHT-VERSE · MÔN ${course.code}`
                  : activeTheme === 'cozy-night'
                  ? `☕ GÓC HỌC · MÔN ${course.code}`
                  : activeTheme === 'lotus-zen-sanctuary'
                  ? `🪷 TÀNG KINH CÁC · MÔN ${course.code}`
                  : `Môn ${course.code}`}
              </span>
              <h1 className="course-hero-title">
                {!course.name.toLowerCase().includes(course.code.toLowerCase()) && (
                  <span className="course-sr-only">{course.code} — </span>
                )}
                {course.name}
              </h1>
              <p className="course-hero-desc">{course.description}</p>
            </div>
          </div>

          {/* Right Visual (Academic study 3D-styled SVG illustration) */}
          <div className="course-hero-right">
            <CourseHeroVisual theme={activeTheme} />
          </div>
        </section>

        {/* ====================================================================
            4. COURSE STATS
            ==================================================================== */}
        <section className="course-stats-grid">
          {/* Card 1: Bộ đề */}
          <div className="course-stat-card">
            <div className="course-stat-icon-wrap purple">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
                <polyline points="10 9 9 9 8 9" />
              </svg>
            </div>
            <div className="course-stat-content">
              <span className="course-stat-number">{courseSets.length}</span>
              <span className="course-stat-label">Bộ đề</span>
            </div>
          </div>

          {/* Card 2: Câu hỏi */}
          <div className="course-stat-card">
            <div className="course-stat-icon-wrap blue">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            </div>
            <div className="course-stat-content">
              <span className="course-stat-number">{courseProgress.totalQuestions}</span>
              <span className="course-stat-label">Câu hỏi</span>
            </div>
          </div>

          {/* Card 3: Tiến độ ôn tập */}
          <div className="course-stat-card">
            <div className="course-stat-icon-wrap ring-box">
              <svg width="40" height="40" viewBox="0 0 40 40">
                {/* Background Ring */}
                <circle
                  cx="20"
                  cy="20"
                  r={ringRadius}
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="3.5"
                />
                {/* Progress Ring */}
                <circle
                  cx="20"
                  cy="20"
                  r={ringRadius}
                  fill="none"
                  stroke="#4F46E5"
                  strokeWidth="3.5"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  strokeLinecap="round"
                  transform="rotate(-90 20 20)"
                  style={{ transition: 'stroke-dashoffset 0.4s ease' }}
                />
              </svg>
            </div>
            <div className="course-stat-content">
              <span className="course-stat-number">{courseProgress.percent}%</span>
              <span className="course-stat-label">Tiến độ ôn tập</span>
            </div>
          </div>
        </section>

        {/* ====================================================================
            5. SEARCH + SORT TOOLBAR
            ==================================================================== */}
        <section className="exam-toolbar">
          <div className="exam-search-box">
            <svg
              className="exam-search-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              className="exam-search-input"
              placeholder="Tìm kiếm bộ đề (ví dụ: SU26, C1FE, Final Exam...)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Tìm kiếm bộ đề"
            />
            {searchQuery && (
              <button
                type="button"
                className="exam-search-clear"
                onClick={() => setSearchQuery('')}
                title="Xóa tìm kiếm"
                aria-label="Xóa từ khóa tìm kiếm"
              >
                ×
              </button>
            )}
          </div>

          {/* Sort Dropdown */}
          <div className="exam-sort-container" ref={sortRef}>
            <button
              type="button"
              className="exam-sort-btn"
              onClick={() => setIsSortOpen(!isSortOpen)}
              aria-expanded={isSortOpen}
              aria-haspopup="true"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="4" y1="21" x2="4" y2="14" />
                <line x1="4" y1="10" x2="4" y2="3" />
                <line x1="12" y1="21" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12" y2="3" />
                <line x1="20" y1="21" x2="20" y2="16" />
                <line x1="20" y1="12" x2="20" y2="3" />
                <line x1="1" y1="14" x2="7" y2="14" />
                <line x1="9" y1="8" x2="15" y2="8" />
                <line x1="17" y1="16" x2="23" y2="16" />
              </svg>
              <span>Sắp xếp</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>

            {isSortOpen && (
              <div className="exam-sort-dropdown" role="menu">
                <button
                  type="button"
                  className={`exam-sort-item ${sortOrder === 'default' ? 'active' : ''}`}
                  onClick={() => {
                    setSortOrder('default');
                    setIsSortOpen(false);
                  }}
                  role="menuitem"
                >
                  <span>Mặc định</span>
                  {sortOrder === 'default' && <span>✓</span>}
                </button>

                <button
                  type="button"
                  className={`exam-sort-item ${sortOrder === 'name_asc' ? 'active' : ''}`}
                  onClick={() => {
                    setSortOrder('name_asc');
                    setIsSortOpen(false);
                  }}
                  role="menuitem"
                >
                  <span>Tên A → Z</span>
                  {sortOrder === 'name_asc' && <span>✓</span>}
                </button>

                <button
                  type="button"
                  className={`exam-sort-item ${sortOrder === 'progress_desc' ? 'active' : ''}`}
                  onClick={() => {
                    setSortOrder('progress_desc');
                    setIsSortOpen(false);
                  }}
                  role="menuitem"
                >
                  <span>Tiến độ cao → thấp</span>
                  {sortOrder === 'progress_desc' && <span>✓</span>}
                </button>

                <button
                  type="button"
                  className={`exam-sort-item ${sortOrder === 'questions_desc' ? 'active' : ''}`}
                  onClick={() => {
                    setSortOrder('questions_desc');
                    setIsSortOpen(false);
                  }}
                  role="menuitem"
                >
                  <span>Số câu hỏi nhiều nhất</span>
                  {sortOrder === 'questions_desc' && <span>✓</span>}
                </button>

                <button
                  type="button"
                  className={`exam-sort-item ${sortOrder === 'questions_asc' ? 'active' : ''}`}
                  onClick={() => {
                    setSortOrder('questions_asc');
                    setIsSortOpen(false);
                  }}
                  role="menuitem"
                >
                  <span>Số câu hỏi ít nhất</span>
                  {sortOrder === 'questions_asc' && <span>✓</span>}
                </button>
              </div>
            )}
          </div>
        </section>

        {/* ====================================================================
            6. EXAM CARDS GRID
            ==================================================================== */}
        {!isAuthenticated && (
          <div className="course-auth-notice" role="status">
            <div className="course-auth-notice-text">
              <span aria-hidden="true">🔒</span>
              <span>
                Bạn chưa đăng nhập — vui lòng đăng nhập Google để xem nội dung và làm các bộ đề môn{' '}
                <strong>{course.code}</strong>.
              </span>
            </div>
            {isBackendReady && (
              <button
                type="button"
                className="course-auth-notice-btn"
                onClick={() => loginWithGoogle(`/course/${course.id}`)}
              >
                Đăng nhập Google
              </button>
            )}
          </div>
        )}

        <section className="exam-cards-grid">
          {filteredSets.map((set, index) => {
            const { total, mastered, percent } = getQuizSetProgress(set);
            const isCustom = set.id.startsWith('custom_') || set.category === 'Bộ đề tự tạo';
            const isPassed = Boolean((set as any).isPassed || (set as any).passed);

            // Cycle through theme-adapted color accents
            const cardTheme = getCardColorTheme(index, activeTheme);

            // Badge text (from set.badge or standard count)
            const badgeText = set.badge || (total > 0 ? `Đề chuẩn ${total} câu` : set.category || `Môn ${course.code}`);

            return (
              <article
                key={set.id}
                className="exam-card"
                style={{
                  '--card-accent': cardTheme.accent,
                  '--card-border-left': cardTheme.borderLeft,
                  '--card-badge-bg': cardTheme.badgeBg,
                  '--card-badge-text': cardTheme.badgeText,
                  '--card-badge-border': cardTheme.badgeBorder,
                  '--card-btn-bg': cardTheme.btnBg,
                  '--card-btn-hover': cardTheme.btnHover,
                } as React.CSSProperties}
                onClick={() => onSelectSet(set)}
                tabIndex={0}
                role="button"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectSet(set);
                  }
                }}
              >
                {/* Top Row: Badge + Passed + Delete + Open Icon */}
                <div className="exam-card-header">
                  <span className="exam-badge">{badgeText}</span>

                  <div className="exam-card-actions">
                    <PassedBadge isPassed={isPassed} />

                    {isCustom && onDeleteQuizSet && (
                      <button
                        type="button"
                        className="exam-delete-btn"
                        title="Xóa bộ đề này"
                        onClick={(e) => handleDeleteSet(e, set)}
                        aria-label="Xóa bộ đề"
                      >
                        🗑️
                      </button>
                    )}

                    <span className="exam-open-icon" aria-hidden="true" title="Mở bộ đề">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                        <polyline points="15 3 21 3 21 9" />
                        <line x1="10" y1="14" x2="21" y2="3" />
                      </svg>
                    </span>
                  </div>
                </div>

                {/* Title */}
                <h2 className="exam-title">{set.title}</h2>

                {/* Subject Subtitle */}
                <p className="exam-subject-sub">
                  {set.category && set.category.startsWith('Môn') ? set.category : `Môn ${course.code}`}
                </p>

                {/* Description */}
                <p className="exam-desc">{set.description}</p>

                {/* Progress Section */}
                <div className="exam-progress-wrap">
                  <div className="exam-progress-row">
                    <span className="exam-progress-label">Tiến độ ôn tập</span>
                    <span className="exam-progress-val">{percent}%</span>
                  </div>
                  <div className="exam-progress-track">
                    <div
                      className="exam-progress-fill"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>

                {/* Footer: Bottom Stats + CTA */}
                <div className="exam-footer">
                  <div className="exam-stats-group">
                    <div className="exam-stat-pill" title={`${total} câu hỏi trong bộ đề`}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                        <line x1="16" y1="13" x2="8" y2="13" />
                        <line x1="16" y1="17" x2="8" y2="17" />
                        <polyline points="10 9 9 9 8 9" />
                      </svg>
                      <span className="exam-stat-num">{total}</span>
                      <span>Câu hỏi</span>
                    </div>

                    <div className="exam-stat-pill" title={`Đã học thành thạo ${mastered} câu`}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                        <path d="M6 12v5c3 3 9 3 12 0v-5" />
                      </svg>
                      <span className="exam-stat-num">{mastered}</span>
                      <span>Đã học</span>
                    </div>
                  </div>

                  <a
                    href={`/course/${course.id}/${set.id}`}
                    className="exam-cta-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isPlainLeftClick(e)) {
                        e.preventDefault();
                        onSelectSet(set);
                      }
                    }}
                  >
                    <span>{isAuthenticated ? 'Tiếp tục học' : '🔒 Đăng nhập để làm'}</span>
                    <span aria-hidden="true">→</span>
                  </a>
                </div>
              </article>
            );
          })}

          {/* Add New Custom Quiz Set Card */}
          <article
            className="exam-add-card"
            onClick={onCreateQuizSet}
            tabIndex={0}
            role="button"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onCreateQuizSet();
              }
            }}
          >
            <div className="exam-add-top">
              <div className="exam-add-icon-box">+</div>
              <span className="exam-add-badge">THÊM ĐỀ MỚI</span>
              <h2 className="exam-add-title">Tạo đề thi mới</h2>
              <p className="exam-add-desc">
                Dán câu hỏi và đáp án để tạo thêm một bộ đề ôn thi riêng cho môn {course.code}.
              </p>
            </div>
            <button
              type="button"
              className="exam-add-btn"
              onClick={(e) => {
                e.stopPropagation();
                onCreateQuizSet();
              }}
            >
              <span>{isAuthenticated ? 'Dán đề thi' : '🔒 Đăng nhập để tạo'}</span>
              <span aria-hidden="true">→</span>
            </button>
          </article>

          {/* Empty search result state */}
          {filteredSets.length === 0 && searchQuery && (
            <div className="exam-empty-state">
              <div className="exam-empty-icon">🔍</div>
              <h3 className="exam-empty-title">Không tìm thấy bộ đề phù hợp</h3>
              <p className="exam-empty-desc">
                Không có bộ đề nào khớp với từ khóa "{searchQuery}". Hãy thử tìm kiếm với từ khóa khác hoặc xóa bộ lọc.
              </p>
              <button
                type="button"
                className="exam-empty-btn"
                onClick={() => setSearchQuery('')}
              >
                Xóa bộ lọc tìm kiếm
              </button>
            </div>
          )}

          {/* Empty course with no sets state */}
          {courseSets.length === 0 && !searchQuery && (
            <div className="exam-empty-state">
              <div className="exam-empty-icon">📂</div>
              <h3 className="exam-empty-title">Môn này hiện chưa có đề thi nào</h3>
              <p className="exam-empty-desc">
                Hãy bấm vào thẻ "Tạo đề thi mới" để dán danh sách câu hỏi và đáp án cho môn {course.name}.
              </p>
              <button
                type="button"
                className="exam-empty-btn"
                onClick={onCreateQuizSet}
              >
                {isAuthenticated ? '+ Tạo đề thi đầu tiên' : '🔒 Đăng nhập để tạo'}
              </button>
            </div>
          )}
        </section>
      </div>

      {/* ====================================================================
          7. FOOTER
          ==================================================================== */}
      <footer className="course-footer">
        <div className="course-footer-inner">
          <span>KEYT © 2026 · Nền tảng ôn thi trắc nghiệm thông minh</span>
          <div className="course-footer-links">
            <a
              href="/courses"
              onClick={(e) => {
                if (isPlainLeftClick(e)) {
                  e.preventDefault();
                  onBack();
                }
              }}
            >
              Thư viện môn học
            </a>
            <a href="#privacy">Chính sách bảo mật</a>
            <a href="#terms">Điều khoản sử dụng</a>
            <a href="#contact">Hỗ trợ</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
