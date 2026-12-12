import { useState, useEffect, useCallback, useRef, useMemo, lazy, Suspense } from 'react';
import type { Question } from '../utils/quizParser';
import { isAnswerTextSelection, isModifiedQuizKey } from '../utils/quizTextSelection';
import { MLN_RESEARCH_UNCERTAIN } from '../data/mlnResearchAnswerKeys';
import {
  loadQuizSplitSettings,
  saveQuizSplitSettings,
  clearQuizAttemptStorage,
  calculateQuizParts,
  type QuizSplitSettings,
} from '../utils/quizSplit';
import { type QuizPlayMode } from './QuizModeBar';
import AskAI from './AskAI';
import { MOBILE_ASK_AI_STATE_EVENT } from '../utils/askAIConfig';
import MobileQuizBottomBar from './MobileQuizBottomBar';
import { useQuizSwipe } from '../utils/useQuizSwipe';
import QuestionImages from './QuestionImages';
import {
  clearMistakes,
  getMistakeQuestionIds,
  removeMistakeQuestion,
  saveMistakeQuestion,
} from '../utils/gameStorage';
import { playCorrectSound, playWrongSound } from '../utils/soundEffects';
import {
  addStudyXP,
  recordDailyStudy,
} from '../utils/studyStats';
import { notifyStudyProgressUpdated, PROGRESS_SYNCED_EVENT } from '../utils/studyProgressEvents';
import type { FullProfileResponse } from '../utils/backendApi';
import { useTheme } from '../context/ThemeContext';
import SharedQuizHeader from './SharedQuizHeader';
import '../styles/quizApp.css';
import '../styles/themeLearningModes.css';
import '../styles/mobileQuizCompact.css';

const QuizSplitModal = lazy(() => import('./QuizSplitModal'));
const TimeAttackGame = lazy(() => import('./games/TimeAttackGame'));
const SurvivalTowerGame = lazy(() => import('./games/SurvivalTowerGame'));
const TrueFalseGame = lazy(() => import('./games/TrueFalseGame'));
const MistakeBusterView = lazy(() => import('./games/MistakeBusterView'));
const MockExamView = lazy(() => import('./games/MockExamView'));
const QuestionListView = lazy(() => import('./QuestionListView'));
const StudyMilestoneRain = lazy(() => import('./StudyMilestoneRain'));
const CozyNightQuizView = lazy(() => import('./CozyNightQuizView'));
const SpideyQuizView = lazy(() => import('./SpideyQuizView'));
const ShinQuizView = lazy(() => import('./ShinQuizView'));
const MoneyQuizView = lazy(() => import('./MoneyQuizView'));
const DoraemonQuizView = lazy(() => import('./DoraemonQuizView'));
const FantasyAcademyQuizView = lazy(() => import('./FantasyAcademyQuizView'));
const HonVietQuizView = lazy(() => import('./HonVietQuizView'));
const LotusZenQuizView = lazy(() => import('./LotusZenQuizView'));

const QUIZ_VIEW_FALLBACK = (
  <div className="app-error-state" role="status" aria-live="polite">
    <h3>Đang tải chế độ ôn tập...</h3>
    <p>Vui lòng đợi trong giây lát.</p>
  </div>
);

const ACTIVE_STUDY_SECONDS_KEY = 'keyt_active_study_seconds';
const STUDY_MILESTONE_SECONDS = 30 * 60;

function readActiveStudySeconds(): number {
  try {
    const saved = Number(window.sessionStorage.getItem(ACTIVE_STUDY_SECONDS_KEY));
    return Number.isFinite(saved) && saved > 0 ? Math.floor(saved) : 0;
  } catch {
    return 0;
  }
}

interface QuizProps {
  setId?: string;
  setTitle?: string;
  questions: Question[];
  onFinish: (answers: Record<number, string>) => void;
  onBack: () => void;
  onOpenKnowledgeGroups?: () => void;
  onBackLabel?: string;
  knowledgeGroupsLabel?: string;
}

export default function Quiz({
  setId,
  setTitle,
  questions,
  onFinish,
  onBack,
  onOpenKnowledgeGroups,
  onBackLabel = '← Đổi đề',
  knowledgeGroupsLabel,
}: QuizProps) {
  const storageKeyIndex = setId ? `keyt_quiz_index_${setId}` : 'keyt_quiz_index';
  const storageKeyAnswers = setId ? `keyt_quiz_answers_${setId}` : 'keyt_quiz_answers';
  const storageKeyMastered = setId ? `keyt_quiz_mastered_${setId}` : 'keyt_quiz_mastered';
  const storageKeySubmitted = setId ? `keyt_quiz_submitted_${setId}` : 'keyt_quiz_submitted';
  const isKnowledgeGroupMode = Boolean(knowledgeGroupsLabel);

  // Load split settings
  const [splitSettings, setSplitSettings] = useState<QuizSplitSettings>(() => {
    return loadQuizSplitSettings(setId, 50);
  });
  const [isSplitModalOpen, setIsSplitModalOpen] = useState(false);
  const [showPartCompleteModal, setShowPartCompleteModal] = useState(false);

  // Play Mode (Cốt lõi vs Đột phá) & Mistake count
  const [activeMode, setActiveMode] = useState<QuizPlayMode>('study');
  const getMistakeCount = useCallback(() => {
    if (!setId) return 0;
    const mistakeIds = new Set(getMistakeQuestionIds(setId));
    return questions.filter((question) => mistakeIds.has(question.id)).length;
  }, [questions, setId]);
  const [mistakeCount, setMistakeCount] = useState(getMistakeCount);

  // Calculate parts based on splitSettings
  const parts = useMemo(() => {
    return calculateQuizParts(questions.length, splitSettings.chunkSize || 50);
  }, [questions.length, splitSettings.chunkSize]);

  const currentPartIndex = useMemo(() => {
    if (!splitSettings.enabled || parts.length === 0) return 0;
    if (splitSettings.currentPart >= parts.length) return parts.length - 1;
    return Math.max(0, splitSettings.currentPart);
  }, [splitSettings.enabled, splitSettings.currentPart, parts.length]);

  const currentPart = splitSettings.enabled && parts.length > 0 ? parts[currentPartIndex] : null;

  // Load initial index from localStorage, clamped to currentPart if split mode is active
  const [currentIndex, setCurrentIndex] = useState<number>(() => {
    const saved = localStorage.getItem(storageKeyIndex);
    const parsed = saved !== null ? parseInt(saved, 10) : 0;
    const valid = !isNaN(parsed) && parsed >= 0 && parsed < questions.length ? parsed : 0;

    const initialSplit = loadQuizSplitSettings(setId, 50);
    if (initialSplit.enabled) {
      const initialParts = calculateQuizParts(questions.length, initialSplit.chunkSize || 50);
      const targetPart = initialParts[initialSplit.currentPart] || initialParts[0];
      if (targetPart && (valid < targetPart.startIndex || valid > targetPart.endIndex)) {
        return targetPart.startIndex;
      }
    }
    return valid;
  });

  const [answers, setAnswers] = useState<Record<number, string>>(() => {
    try {
      const saved = localStorage.getItem(storageKeyAnswers);
      if (saved) return JSON.parse(saved);
      if (setId === 'ccnc_426') {
        const legacy = localStorage.getItem('keyt_quiz_answers');
        if (legacy) return JSON.parse(legacy);
      }
      return {};
    } catch {
      return {};
    }
  });

  const [masteredIds, setMasteredIds] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem(storageKeyMastered);
      if (saved) return JSON.parse(saved);
      if (setId === 'ccnc_426') {
        const legacy = localStorage.getItem('keyt_quiz_mastered');
        if (legacy) return JSON.parse(legacy);
      }
      return [];
    } catch {
      return [];
    }
  });

  const [submittedIds, setSubmittedIds] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem(storageKeySubmitted);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [showQuestionGrid, setShowQuestionGrid] = useState(false);
  const [gridFilter, setGridFilter] = useState<'part' | 'all'>('part');
  const { theme, setTheme: _setTheme, openThemeModal, isThemeModalOpen } = useTheme();
  const [slideDirection, setSlideDirection] = useState<'next' | 'prev' | null>(null);
  const questionCardRef = useRef<HTMLDivElement>(null);
  const activeStudySecondsRef = useRef<number | null>(null);
  if (activeStudySecondsRef.current === null) {
    activeStudySecondsRef.current = readActiveStudySeconds();
  }
  const accountedStudyMilestonesRef = useRef(
    Math.floor((activeStudySecondsRef.current ?? 0) / STUDY_MILESTONE_SECONDS)
  );
  const [showStudyRain, setShowStudyRain] = useState(false);
  const closeStudyRain = useCallback(() => setShowStudyRain(false), []);
  const [isMobileAskAIOpen, setIsMobileAskAIOpen] = useState(false);

  useEffect(() => {
    const handleAskAIState = (event: Event) => {
      const detail = (event as CustomEvent<{ isOpen: boolean }>).detail;
      if (detail) {
        setIsMobileAskAIOpen(Boolean(detail.isOpen));
      }
    };
    window.addEventListener(MOBILE_ASK_AI_STATE_EVENT, handleAskAIState);
    return () => window.removeEventListener(MOBILE_ASK_AI_STATE_EVENT, handleAskAIState);
  }, []);

  // Question IDs that have answers revealed via "Xem đáp án"
  const [revealedIds, setRevealedIds] = useState<number[]>([]);

  // Reset scroll to top cleanly when opening a quiz set
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [setId]);

  // Sync to localStorage
  useEffect(() => {
    localStorage.setItem(storageKeyIndex, currentIndex.toString());
  }, [currentIndex, storageKeyIndex]);

  useEffect(() => {
    localStorage.setItem(storageKeyAnswers, JSON.stringify(answers));
  }, [answers, storageKeyAnswers]);

  // A resumed quiz can mount before its cloud progress arrives. Neither mounting
  // nor applying a server snapshot should trigger a write back to the server.
  const savedMasteredRef = useRef(masteredIds);

  useEffect(() => {
    const onProgressSynced = (event: Event) => {
      const profile = (event as CustomEvent<FullProfileResponse>).detail;
      const synced = profile.sets.find((item) => item.setId === setId);
      if (!synced) return;
      savedMasteredRef.current = synced.masteredIds;
      setMasteredIds(synced.masteredIds);
    };
    window.addEventListener(PROGRESS_SYNCED_EVENT, onProgressSynced);
    return () => window.removeEventListener(PROGRESS_SYNCED_EVENT, onProgressSynced);
  }, [setId]);

  useEffect(() => {
    if (savedMasteredRef.current === masteredIds) return;
    savedMasteredRef.current = masteredIds;
    localStorage.setItem(storageKeyMastered, JSON.stringify(masteredIds));
    notifyStudyProgressUpdated(
      masteredIds.length === 0 && setId ? { resetSetIds: [setId] } : undefined
    );
  }, [masteredIds, storageKeyMastered, setId]);

  useEffect(() => {
    localStorage.setItem(storageKeySubmitted, JSON.stringify(submittedIds));
  }, [submittedIds, storageKeySubmitted]);

  useEffect(() => {
    saveQuizSplitSettings(setId, splitSettings);
  }, [splitSettings, setId]);

  useEffect(() => {
    if (questions.length === 0) return;

    const intervalId = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;

      const elapsedSeconds = (activeStudySecondsRef.current ?? 0) + 1;
      activeStudySecondsRef.current = elapsedSeconds;
      try {
        window.sessionStorage.setItem(ACTIVE_STUDY_SECONDS_KEY, String(elapsedSeconds));
      } catch {
        // Keep the in-memory timer working when storage is unavailable.
      }

      const reachedMilestone = Math.floor(elapsedSeconds / STUDY_MILESTONE_SECONDS);
      if (reachedMilestone > accountedStudyMilestonesRef.current) {
        accountedStudyMilestonesRef.current = reachedMilestone;
        setShowStudyRain(true);
      }
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [questions.length]);

  // Safe question derivation
  const question = questions[currentIndex] || questions[0];

  const selectedAnswer = question ? answers[question.id] : undefined;
  const isUnresolved = question?.correctAnswer === '?';
  const isFreeResponse = question?.freeResponse === true;
  const isMultipleChoice = !isFreeResponse && !isUnresolved && (question?.correctAnswer.length ?? 0) > 1;
  const isAnswered = isFreeResponse
    ? Boolean(selectedAnswer?.trim())
    : isUnresolved
    ? selectedAnswer !== undefined
    : isMultipleChoice
    ? (question ? submittedIds.includes(question.id) : false)
    : selectedAnswer !== undefined;
  const isMastered = question ? masteredIds.includes(question.id) : false;
  const uncertainSet = new Set(MLN_RESEARCH_UNCERTAIN[setId ?? ''] ?? []);
  const isRevealed = question ? revealedIds.includes(question.id) : false;

  // Progress stats
  const masteredCount = useMemo(() => {
    const mastered = new Set(masteredIds);
    return questions.filter(({ id }) => mastered.has(id)).length;
  }, [masteredIds, questions]);
  const progressPercent = questions.length > 0 ? Math.round((masteredCount / questions.length) * 100) : 0;

  const partQuestionIds = useMemo(() => {
    if (!currentPart) return [];
    return questions.slice(currentPart.startIndex, currentPart.endIndex + 1).map((q) => q.id);
  }, [currentPart, questions]);

  const partMasteredCount = useMemo(() => {
    return partQuestionIds.filter((id) => masteredIds.includes(id)).length;
  }, [partQuestionIds, masteredIds]);

  const partProgressPercent = currentPart && currentPart.totalCount > 0
    ? Math.round((partMasteredCount / currentPart.totalCount) * 100)
    : 0;

  const relativeIndex = currentPart ? currentIndex - currentPart.startIndex : currentIndex;

  // Handlers
  const handleSelectOption = useCallback(
    (key: string) => {
      if (!question || isAnswered) return;
      if (isMultipleChoice) {
        setAnswers((prev) => {
          const current = prev[question.id] ?? '';
          const next = (current.includes(key)
            ? current.replace(key, '')
            : `${current}${key}`)
            .split('')
            .sort()
            .join('');
          return { ...prev, [question.id]: next };
        });
        recordDailyStudy();
        return;
      }

      const answer = key;
      setAnswers((prev) => ({ ...prev, [question.id]: answer }));

      recordDailyStudy();
      if (!isUnresolved) {
        if (answer === question.correctAnswer) {
          playCorrectSound();
          if (!masteredIds.includes(question.id)) {
            addStudyXP(10);
          }
          window.dispatchEvent(new CustomEvent('theme-particle-burst'));
        } else {
          playWrongSound();
        }
      }

      if (
        !isUnresolved &&
        answer === question.correctAnswer &&
        !masteredIds.includes(question.id)
      ) {
        setMasteredIds((prev) => [...prev, question.id]);
      } else if (!isUnresolved && answer !== question.correctAnswer) {
        if (setId) {
          saveMistakeQuestion(setId, question.id);
          setMistakeCount(getMistakeCount());
        }
      }
    },
    [isAnswered, isMultipleChoice, question, isUnresolved, masteredIds, setId, getMistakeCount]
  );

  const handleCheckMultiple = useCallback(() => {
    if (!question || !selectedAnswer || isAnswered) return;
    setSubmittedIds((prev) => [...prev, question.id]);
    const isCorrect = selectedAnswer === question.correctAnswer;
    recordDailyStudy();
    if (isCorrect) {
      playCorrectSound();
      if (!masteredIds.includes(question.id)) {
        addStudyXP(10);
      }
      window.dispatchEvent(new CustomEvent('theme-particle-burst'));
    } else {
      playWrongSound();
    }

    if (isCorrect && !masteredIds.includes(question.id)) {
      setMasteredIds((prev) => [...prev, question.id]);
    } else if (!isUnresolved && !isCorrect && setId) {
      saveMistakeQuestion(setId, question.id);
      setMistakeCount(getMistakeCount());
    }
  }, [selectedAnswer, isAnswered, question, masteredIds, isUnresolved, setId, getMistakeCount]);

  const toggleMastered = (questionId: number) => {
    setMasteredIds((prev) =>
      prev.includes(questionId) ? prev.filter((id) => id !== questionId) : [...prev, questionId]
    );
  };

  const handleToggleReveal = useCallback(() => {
    if (!question || isAnswered) return;
    setRevealedIds((prev) =>
      prev.includes(question.id)
        ? prev.filter((id) => id !== question.id)
        : [...prev, question.id]
    );
  }, [question, isAnswered]);

  const triggerSlide = (direction: 'next' | 'prev') => {
    setSlideDirection(direction);
    setTimeout(() => setSlideDirection(null), 280);
  };

  const handleNext = useCallback(() => {
    if (splitSettings.enabled && currentPart) {
      if (currentIndex < currentPart.endIndex) {
        triggerSlide('next');
        setCurrentIndex(currentIndex + 1);
      } else {
        setShowPartCompleteModal(true);
      }
    } else {
      if (currentIndex < questions.length - 1) {
        triggerSlide('next');
        setCurrentIndex(currentIndex + 1);
      } else {
        onFinish(answers);
      }
    }
  }, [currentIndex, questions.length, answers, onFinish, splitSettings.enabled, currentPart]);

  const handlePrev = useCallback(() => {
    if (splitSettings.enabled && currentPart) {
      if (currentIndex > currentPart.startIndex) {
        triggerSlide('prev');
        setCurrentIndex(currentIndex - 1);
      }
    } else {
      if (currentIndex > 0) {
        triggerSlide('prev');
        setCurrentIndex(currentIndex - 1);
      }
    }
  }, [currentIndex, splitSettings.enabled, currentPart]);

  const handleSwitchPart = (targetPartIndex: number) => {
    if (targetPartIndex < 0 || targetPartIndex >= parts.length) return;
    const targetPart = parts[targetPartIndex];
    const updated: QuizSplitSettings = {
      ...splitSettings,
      currentPart: targetPartIndex,
    };
    setSplitSettings(updated);
    saveQuizSplitSettings(setId, updated);
    setCurrentIndex(targetPart.startIndex);
    setShowPartCompleteModal(false);
  };

  const handleJumpToQuestion = useCallback((targetIndex: number) => {
    if (targetIndex < 0 || targetIndex >= questions.length) return;
    if (splitSettings.enabled && parts.length > 0) {
      const targetPartIdx = Math.floor(targetIndex / (splitSettings.chunkSize || 50));
      if (targetPartIdx !== currentPartIndex && targetPartIdx < parts.length) {
        const updated: QuizSplitSettings = {
          ...splitSettings,
          currentPart: targetPartIdx,
        };
        setSplitSettings(updated);
        saveQuizSplitSettings(setId, updated);
      }
    }
    setCurrentIndex(targetIndex);
    setShowPartCompleteModal(false);
  }, [questions.length, splitSettings, currentPartIndex, parts.length, setId]);

  const handleApplySplitSettings = (newSettings: QuizSplitSettings, targetPartIndex?: number) => {
    setSplitSettings(newSettings);
    saveQuizSplitSettings(setId, newSettings);
    if (newSettings.enabled) {
      const newParts = calculateQuizParts(questions.length, newSettings.chunkSize);
      const targetIdx = targetPartIndex !== undefined ? targetPartIndex : newSettings.currentPart;
      const p = newParts[targetIdx] || newParts[0];
      if (p) {
        if (currentIndex < p.startIndex || currentIndex > p.endIndex) {
          setCurrentIndex(p.startIndex);
        }
      }
    }
  };

  const resetAllProgress = () => {
    setRevealedIds([]);
    setCurrentIndex(0);
    setAnswers({});
    setMasteredIds([]);
    setSubmittedIds([]);
    setMistakeCount(0);
    setActiveMode('study');
    setShowQuestionGrid(false);
    setShowPartCompleteModal(false);
    setSplitSettings((previous) => ({ ...previous, currentPart: 0 }));
    clearQuizAttemptStorage(setId);
    if (setId) clearMistakes(setId);
  };

  const resetCurrentPartProgress = (alsoClearMistakes = false) => {
    if (!currentPart) return;
    const partIds = new Set(partQuestionIds);
    setRevealedIds((previous) => previous.filter((id) => !partIds.has(id)));
    setAnswers((previous) => {
      const next = { ...previous };
      partIds.forEach((id) => delete next[id]);
      return next;
    });
    setMasteredIds((previous) => previous.filter((id) => !partIds.has(id)));
    setSubmittedIds((previous) => previous.filter((id) => !partIds.has(id)));
    setCurrentIndex(currentPart.startIndex);
    setActiveMode('study');
    setShowQuestionGrid(false);
    setShowPartCompleteModal(false);
    if (alsoClearMistakes && setId) {
      getMistakeQuestionIds(setId)
        .filter((id) => partIds.has(id))
        .forEach((id) => removeMistakeQuestion(setId, id));
      setMistakeCount(getMistakeCount());
    }
  };

  const handleResetProgress = () => {
    if (isKnowledgeGroupMode) {
      const groupName = setTitle || 'nhóm đang học';
      if (!window.confirm(
        `Bạn có chắc muốn làm lại từ đầu ${groupName}? Tiến độ, câu trả lời và danh sách câu sai của nhóm này sẽ được xóa.`
      )) return;

      resetAllProgress();
      return;
    }

    if (splitSettings.enabled && currentPart) {
      const resetChoice = window.confirm(
        `Bạn muốn học lại từ đầu?\n\n• Nhấn OK: Đặt lại toàn bộ đề thi (${questions.length} câu).\n• Nhấn Hủy (Cancel): Chỉ đặt lại tiến trình của riêng ${currentPart.name} (${currentPart.totalCount} câu).`
      );

      if (resetChoice) {
        resetAllProgress();
        return;
      }

      // Reset only the current part when the user chooses Cancel in split mode.
      resetCurrentPartProgress(true);
      return;
    }

    if (window.confirm('Bạn có chắc muốn xóa toàn bộ tiến trình học và bắt đầu lại từ đầu?')) {
      resetAllProgress();
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (activeMode !== 'study') return;
      if (e.defaultPrevented || isModifiedQuizKey(e)) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
        || (e.target as HTMLElement)?.isContentEditable) return;

      const key = e.key.toLowerCase();

      // Toggle question grid
      if (key === 'g') {
        e.preventDefault();
        setShowQuestionGrid((prev) => !prev);
        return;
      }

      // Open Wooden Fish (Gõ Mõ)
      if (key === 'w') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('open-woodfish-modal'));
        return;
      }

      // If a modal is open, ignore subsequent card shortcuts
      if (showQuestionGrid || isSplitModalOpen || showPartCompleteModal) return;

      // Space: Toggle reveal correct answer (green highlight)
      if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        handleToggleReveal();
        return;
      }

      // Option selection: A-H or 1-8
      const optionKeys: Record<string, string> = {
        a: 'A',
        b: 'B',
        c: 'C',
        d: 'D',
        e: 'E',
        f: 'F',
        g: 'G',
        h: 'H',
        '1': 'A',
        '2': 'B',
        '3': 'C',
        '4': 'D',
        '5': 'E',
        '6': 'F',
        '7': 'G',
        '8': 'H',
      };
      if (optionKeys[key]) {
        e.preventDefault();
        const optionKey = optionKeys[key];
        if (question?.options.some((o) => o.key === optionKey)) {
          handleSelectOption(optionKey);
        }
        return;
      }

      // Navigation
      if (key === 'arrowright' || key === 'enter') {
        e.preventDefault();
        if (isMultipleChoice && !isAnswered && selectedAnswer) {
          handleCheckMultiple();
        } else {
          handleNext();
        }
        return;
      }

      if (key === 'arrowleft') {
        e.preventDefault();
        handlePrev();
        return;
      }

      // Toggle mastered
      if (key === 'm' && question) {
        e.preventDefault();
        toggleMastered(question.id);
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeMode,
    question,
    handleToggleReveal,
    handleSelectOption,
    handleNext,
    handlePrev,
    handleCheckMultiple,
    isMultipleChoice,
    isAnswered,
    selectedAnswer,
    showQuestionGrid,
    isSplitModalOpen,
    showPartCompleteModal,
  ]);

  // Questions displayed in Grid Modal
  const displayedQuestions = useMemo(() => {
    if (splitSettings.enabled && currentPart && gridFilter === 'part') {
      return questions
        .slice(currentPart.startIndex, currentPart.endIndex + 1)
        .map((q, i) => ({ q, idx: currentPart.startIndex + i }));
    }
    return questions.map((q, idx) => ({ q, idx }));
  }, [questions, splitSettings.enabled, currentPart, gridFilter]);

  // Helper to render Question Grid Modal
  const renderQuestionGridModal = () => {
    if (!showQuestionGrid) return null;
    return (
      <div className={`quiz-v2-grid-modal theme-${theme}`}>
        <div className="quiz-v2-grid-header">
          <div className="quiz-v2-grid-header-left">
            <strong>Danh sách câu hỏi &amp; Tiến độ học:</strong>
            {splitSettings.enabled && currentPart && (
              <div className="quiz-v2-grid-filter-tabs">
                <button
                  type="button"
                  className={`quiz-v2-grid-tab ${gridFilter === 'part' ? 'active' : ''}`}
                  onClick={() => setGridFilter('part')}
                >
                  {currentPart.name} ({currentPart.startNumber} - {currentPart.endNumber})
                </button>
                <button
                  type="button"
                  className={`quiz-v2-grid-tab ${gridFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setGridFilter('all')}
                >
                  Tất cả ({questions.length} câu)
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            className="quiz-v2-header-btn"
            onClick={() => setShowQuestionGrid(false)}
          >
            ✕ Đóng
          </button>
        </div>
        <div className="quiz-v2-grid-items">
          {displayedQuestions.map(({ q, idx }) => {
            const isCurrent = idx === currentIndex;
            const isQMastered = masteredIds.includes(q.id);
            const isQAnswered =
              q.correctAnswer.length > 1
                ? submittedIds.includes(q.id)
                : answers[q.id] !== undefined;

            let btnClass = 'quiz-v2-grid-item';
            if (isCurrent) btnClass += ' active';
            if (isQMastered) btnClass += ' mastered';
            else if (isQAnswered) btnClass += ' answered';
            if (uncertainSet.has(idx + 1)) btnClass += ' needs-review';

            return (
              <button
                key={q.id}
                type="button"
                className={btnClass}
                onClick={() => {
                  if (splitSettings.enabled) {
                    const targetPartIdx = Math.floor(idx / (splitSettings.chunkSize || 50));
                    if (targetPartIdx !== currentPartIndex && targetPartIdx < parts.length) {
                      const updated: QuizSplitSettings = {
                        ...splitSettings,
                        currentPart: targetPartIdx,
                      };
                      setSplitSettings(updated);
                      saveQuizSplitSettings(setId, updated);
                    }
                  }
                  setCurrentIndex(idx);
                  setShowQuestionGrid(false);
                }}
                title={`Câu ${idx + 1}: ${
                  isQMastered ? 'Đã học' : isQAnswered ? 'Đã làm' : 'Chưa học'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  // Helper to render Part Complete Modal
  const renderPartCompleteModal = () => {
    if (!showPartCompleteModal || !currentPart) return null;
    return (
      <div className="quiz-split-modal-overlay">
        <div className="quiz-split-complete-card">
          <div className="quiz-split-complete-icon">🎉</div>
          <h3 className="quiz-split-complete-title">
            Hoàn thành {currentPart.name}!
          </h3>
          <p className="quiz-split-complete-subtitle">
            Bạn đã xem hết {currentPart.totalCount} câu trong phần này (Câu {currentPart.startNumber} – {currentPart.endNumber}).
          </p>

          <div className="quiz-split-complete-stats">
            <div className="quiz-split-stat-box">
              <div className="quiz-split-stat-value">{currentPart.totalCount}</div>
              <div className="quiz-split-stat-label">Tổng số câu</div>
            </div>
            <div className="quiz-split-stat-box highlight">
              <div className="quiz-split-stat-value">{partMasteredCount}</div>
              <div className="quiz-split-stat-label">Đã học thành thạo</div>
            </div>
            <div className="quiz-split-stat-box">
              <div className="quiz-split-stat-value">{partProgressPercent}%</div>
              <div className="quiz-split-stat-label">Tiến độ phần</div>
            </div>
          </div>

          <div className="quiz-split-complete-actions">
            {currentPartIndex < parts.length - 1 ? (
              <button
                type="button"
                className="quiz-split-complete-btn-next"
                onClick={() => handleSwitchPart(currentPartIndex + 1)}
              >
                Làm tiếp {parts[currentPartIndex + 1].name} →
              </button>
            ) : (
              <button
                type="button"
                className="quiz-split-complete-btn-next"
                onClick={() => onFinish(answers)}
              >
                Xem bảng điểm tổng kết 🏆
              </button>
            )}
            <button
              type="button"
              className="quiz-split-complete-btn-retry"
              onClick={() => resetCurrentPartProgress(false)}
            >
              Ôn lại phần này 🔄
            </button>
            <button
              type="button"
              className="quiz-split-complete-btn-close"
              onClick={() => setShowPartCompleteModal(false)}
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    );
  };

  const canPrev =
    splitSettings.enabled && currentPart
      ? currentIndex > currentPart.startIndex
      : currentIndex > 0;

  const canSwipeNext =
    splitSettings.enabled && currentPart
      ? currentIndex < currentPart.endIndex
      : currentIndex < questions.length - 1;

  const mobileNextLabel =
    splitSettings.enabled && currentPart
      ? currentIndex === currentPart.endIndex
        ? currentPartIndex === parts.length - 1
          ? 'Nộp bài →'
          : `Xong ${currentPart.name} →`
        : 'Câu tiếp →'
      : currentIndex === questions.length - 1
      ? 'Nộp bài →'
      : 'Câu tiếp →';

  const isAnyOverlayOpen =
    showQuestionGrid ||
    isSplitModalOpen ||
    showPartCompleteModal ||
    isMobileAskAIOpen ||
    isThemeModalOpen;

  const swipeHandlers = useQuizSwipe({
    onSwipeLeft: handleNext,
    onSwipeRight: handlePrev,
    canSwipeLeft: canSwipeNext,
    canSwipeRight: canPrev,
    enabled: activeMode === 'study' && !isAnyOverlayOpen,
  });

  if (!question) {
    return (
      <div className="quiz-v2-wrapper">
        <div className="app-error-state">
          <h3>Không có câu hỏi nào</h3>
          <button className="back-btn" onClick={onBack}>
            ← Quay lại
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`quiz-v2-wrapper theme-${theme} ${theme === 'hon-viet' ? 'quiz-hon-viet-page-wrapper' : ''} ${theme === 'fantasy-academy' ? 'quiz-fantasy-page-wrapper' : ''} ${theme === 'cozy-night' ? 'quiz-cozy-page-wrapper' : ''} ${theme === 'spidey-night' ? 'quiz-spidey-page-wrapper' : ''} ${theme === 'shin-kasukabe' ? 'quiz-shin-page-wrapper' : ''} ${theme === 'billionaire-vault' ? 'quiz-money-page-wrapper' : ''} ${theme === 'doraemon-gadget' ? 'quiz-doraemon-page-wrapper' : ''} ${theme === 'lotus-zen-sanctuary' ? 'quiz-lotus-zen-page-wrapper' : ''}`}>
      {/* Canonical Unified Shared Quiz Header */}
      <SharedQuizHeader
        setTitle={setTitle}
        questionsCount={questions.length}
        splitSettings={splitSettings}
        currentPart={currentPart}
        currentPartIndex={currentPartIndex}
        parts={parts}
        partProgressPercent={partProgressPercent}
        progressPercent={progressPercent}
        partMasteredCount={partMasteredCount}
        masteredCount={masteredCount}
        relativeIndex={relativeIndex}
        currentIndex={currentIndex}
        masteredIds={masteredIds}
        questions={questions}
        onSwitchPart={handleSwitchPart}
        onOpenSplitModal={() => setIsSplitModalOpen(true)}
        onOpenQuestionGrid={() => setShowQuestionGrid(true)}
        onResetProgress={handleResetProgress}
        onOpenThemeModal={openThemeModal}
        onBack={onBack}
        onBackLabel={onBackLabel}
        isKnowledgeGroupMode={isKnowledgeGroupMode}
        onPrev={handlePrev}
        onNext={handleNext}
        activeMode={activeMode}
        onChangeMode={(mode) => setActiveMode(mode)}
        mistakeCount={mistakeCount}
        onOpenKnowledgeGroups={onOpenKnowledgeGroups}
        knowledgeGroupsLabel={knowledgeGroupsLabel}
      />


      {/* Active Game / View Mode Rendering */}
      <Suspense fallback={QUIZ_VIEW_FALLBACK}>
      {activeMode === 'time_attack' && (
        <TimeAttackGame
          setId={setId || 'default'}
          setTitle={setTitle}
          questions={
            splitSettings.enabled && currentPart
              ? questions.slice(currentPart.startIndex, currentPart.endIndex + 1)
              : questions
          }
          onBackToStudy={() => setActiveMode('study')}
          onOpenMistakes={() => setActiveMode('mistake_buster')}
        />
      )}

      {activeMode === 'survival_tower' && (
        <SurvivalTowerGame
          setId={setId || 'default'}
          setTitle={setTitle}
          questions={
            splitSettings.enabled && currentPart
              ? questions.slice(currentPart.startIndex, currentPart.endIndex + 1)
              : questions
          }
          onBackToStudy={() => setActiveMode('study')}
          onOpenMistakes={() => setActiveMode('mistake_buster')}
        />
      )}

      {activeMode === 'true_false' && (
        <TrueFalseGame
          setId={setId || 'default'}
          setTitle={setTitle}
          questions={
            splitSettings.enabled && currentPart
              ? questions.slice(currentPart.startIndex, currentPart.endIndex + 1)
              : questions
          }
          onBackToStudy={() => setActiveMode('study')}
          onOpenMistakes={() => setActiveMode('mistake_buster')}
        />
      )}

      {activeMode === 'mistake_buster' && (
        <MistakeBusterView
          setId={setId || 'default'}
          setTitle={setTitle}
          allQuestions={questions}
          onBackToStudy={() => setActiveMode('study')}
          onMistakesUpdated={() => setMistakeCount(getMistakeCount())}
        />
      )}

      {activeMode === 'mock_exam' && (
        <MockExamView
          setId={setId || 'default'}
          setTitle={setTitle}
          allQuestions={questions}
          onBackToStudy={() => setActiveMode('study')}
          onOpenMistakes={() => setActiveMode('mistake_buster')}
          onMistakesUpdated={() => setMistakeCount(setId ? getMistakeQuestionIds(setId).length : 0)}
        />
      )}

      {activeMode === 'question_list' && (
        <QuestionListView
          questions={
            splitSettings.enabled && currentPart
              ? questions.slice(currentPart.startIndex, currentPart.endIndex + 1)
              : questions
          }
          currentIndex={currentIndex}
          masteredIds={masteredIds}
          answers={answers}
          submittedIds={submittedIds}
          onSelectQuestion={(idx) => {
            const targetIndex = splitSettings.enabled && currentPart ? currentPart.startIndex + idx : idx;
            handleJumpToQuestion(targetIndex);
            setActiveMode('study');
          }}
          onBackToStudy={() => setActiveMode('study')}
          setTitle={setTitle}
        />
      )}

      {/* Quick Question List Grid */}
      {renderQuestionGridModal()}

      {/* Main Content (Study Mode) — Theme-Aware Body */}
      {activeMode === 'study' && (
        <div className="quiz-study-swipe-zone" {...swipeHandlers}>
          {theme === 'lotus-zen-sanctuary' ? (
            <LotusZenQuizView
              question={question}
              questions={questions}
              currentIndex={currentIndex}
              relativeIndex={relativeIndex}
              totalCount={splitSettings.enabled && currentPart ? currentPart.totalCount : questions.length}
              currentPart={currentPart}
              parts={parts}
              currentPartIndex={currentPartIndex}
              splitEnabled={splitSettings.enabled}
              onSwitchPart={handleSwitchPart}
              onJumpToQuestion={handleJumpToQuestion}
              selectedAnswer={selectedAnswer}
              isAnswered={isAnswered}
              isMastered={isMastered}
              isRevealed={isRevealed}
              isUnresolved={isUnresolved}
              isMultipleChoice={isMultipleChoice}
              isFreeResponse={isFreeResponse}
              masteredIds={masteredIds}
              answers={answers}
              submittedIds={submittedIds}
              onSelectOption={handleSelectOption}
              onCheckMultiple={handleCheckMultiple}
              onToggleReveal={handleToggleReveal}
              onToggleMastered={toggleMastered}
              onPrev={handlePrev}
              onNext={handleNext}
              onBack={onBack}
              onBackLabel={onBackLabel}
              setTitle={setTitle}
              setId={setId}
              activeMode={activeMode}
              onChangeMode={(mode) => setActiveMode(mode)}
              onOpenQuestionGrid={() => setShowQuestionGrid(true)}
              onOpenThemeModal={openThemeModal}
              slideDirection={slideDirection}
              mistakeCount={mistakeCount}
              onOpenKnowledgeGroups={onOpenKnowledgeGroups}
            />
          ) : theme === 'fantasy-academy' ? (
            <FantasyAcademyQuizView
              question={question}
              questions={questions}
              currentIndex={currentIndex}
              relativeIndex={relativeIndex}
              totalCount={splitSettings.enabled && currentPart ? currentPart.totalCount : questions.length}
              currentPart={currentPart}
              parts={parts}
              currentPartIndex={currentPartIndex}
              splitEnabled={splitSettings.enabled}
              onSwitchPart={handleSwitchPart}
              onJumpToQuestion={handleJumpToQuestion}
              selectedAnswer={selectedAnswer}
              isAnswered={isAnswered}
              isMastered={isMastered}
              isRevealed={isRevealed}
              isUnresolved={isUnresolved}
              isMultipleChoice={isMultipleChoice}
              isFreeResponse={isFreeResponse}
              masteredIds={masteredIds}
              answers={answers}
              submittedIds={submittedIds}
              onSelectOption={handleSelectOption}
              onCheckMultiple={handleCheckMultiple}
              onToggleReveal={handleToggleReveal}
              onToggleMastered={toggleMastered}
              onPrev={handlePrev}
              onNext={handleNext}
              onBack={onBack}
              onBackLabel={onBackLabel}
              setTitle={setTitle}
              setId={setId}
              activeMode={activeMode}
              onChangeMode={(mode) => setActiveMode(mode)}
              onOpenQuestionGrid={() => setShowQuestionGrid(true)}
              onOpenThemeModal={openThemeModal}
              slideDirection={slideDirection}
              mistakeCount={mistakeCount}
              onOpenKnowledgeGroups={onOpenKnowledgeGroups}
            />
          ) : theme === 'hon-viet' ? (
            <HonVietQuizView
              question={question}
              questions={questions}
              currentIndex={currentIndex}
              relativeIndex={relativeIndex}
              totalCount={splitSettings.enabled && currentPart ? currentPart.totalCount : questions.length}
              currentPart={currentPart}
              parts={parts}
              currentPartIndex={currentPartIndex}
              splitEnabled={splitSettings.enabled}
              onSwitchPart={handleSwitchPart}
              onJumpToQuestion={handleJumpToQuestion}
              selectedAnswer={selectedAnswer}
              isAnswered={isAnswered}
              isMastered={isMastered}
              isRevealed={isRevealed}
              isUnresolved={isUnresolved}
              isMultipleChoice={isMultipleChoice}
              isFreeResponse={isFreeResponse}
              masteredIds={masteredIds}
              answers={answers}
              submittedIds={submittedIds}
              onSelectOption={handleSelectOption}
              onCheckMultiple={handleCheckMultiple}
              onToggleReveal={handleToggleReveal}
              onToggleMastered={toggleMastered}
              onPrev={handlePrev}
              onNext={handleNext}
              onBack={onBack}
              onBackLabel={onBackLabel}
              setTitle={setTitle}
              setId={setId}
              activeMode={activeMode}
              onChangeMode={(mode) => setActiveMode(mode)}
              onOpenQuestionGrid={() => setShowQuestionGrid(true)}
              onOpenThemeModal={openThemeModal}
              slideDirection={slideDirection}
              mistakeCount={mistakeCount}
              onOpenKnowledgeGroups={onOpenKnowledgeGroups}
            />
          ) : theme === 'spidey-night' ? (
            <SpideyQuizView
              question={question}
              questions={questions}
              currentIndex={currentIndex}
              relativeIndex={relativeIndex}
              totalCount={splitSettings.enabled && currentPart ? currentPart.totalCount : questions.length}
              currentPart={currentPart}
              parts={parts}
              currentPartIndex={currentPartIndex}
              splitEnabled={splitSettings.enabled}
              onSwitchPart={handleSwitchPart}
              selectedAnswer={selectedAnswer}
              isAnswered={isAnswered}
              isMastered={isMastered}
              isRevealed={isRevealed}
              isUnresolved={isUnresolved}
              isMultipleChoice={isMultipleChoice}
              isFreeResponse={isFreeResponse}
              masteredIds={masteredIds}
              answers={answers}
              submittedIds={submittedIds}
              onSelectOption={handleSelectOption}
              onCheckMultiple={handleCheckMultiple}
              onToggleReveal={handleToggleReveal}
              onToggleMastered={toggleMastered}
              onPrev={handlePrev}
              onNext={handleNext}
              onBack={onBack}
              onBackLabel={onBackLabel}
              setTitle={setTitle}
              setId={setId}
              activeMode={activeMode}
              onChangeMode={(mode) => setActiveMode(mode)}
              onOpenQuestionGrid={() => setShowQuestionGrid(true)}
              onOpenThemeModal={openThemeModal}
              slideDirection={slideDirection}
            />
          ) : theme === 'doraemon-gadget' ? (
            <DoraemonQuizView
              question={question}
              questions={questions}
              currentIndex={currentIndex}
              relativeIndex={relativeIndex}
              totalCount={splitSettings.enabled && currentPart ? currentPart.totalCount : questions.length}
              currentPart={currentPart}
              parts={parts}
              currentPartIndex={currentPartIndex}
              splitEnabled={splitSettings.enabled}
              onSwitchPart={handleSwitchPart}
              selectedAnswer={selectedAnswer}
              isAnswered={isAnswered}
              isMastered={isMastered}
              isRevealed={isRevealed}
              isUnresolved={isUnresolved}
              isMultipleChoice={isMultipleChoice}
              isFreeResponse={isFreeResponse}
              masteredIds={masteredIds}
              answers={answers}
              submittedIds={submittedIds}
              onSelectOption={handleSelectOption}
              onCheckMultiple={handleCheckMultiple}
              onToggleReveal={handleToggleReveal}
              onToggleMastered={toggleMastered}
              onPrev={handlePrev}
              onNext={handleNext}
              onBack={onBack}
              onBackLabel={onBackLabel}
              setTitle={setTitle}
              setId={setId}
              activeMode={activeMode}
              onChangeMode={(mode) => setActiveMode(mode)}
              onOpenQuestionGrid={() => setShowQuestionGrid(true)}
              onOpenThemeModal={openThemeModal}
              slideDirection={slideDirection}
            />
          ) : theme === 'billionaire-vault' ? (
            <MoneyQuizView
              question={question}
              questions={questions}
              currentIndex={currentIndex}
              relativeIndex={relativeIndex}
              totalCount={splitSettings.enabled && currentPart ? currentPart.totalCount : questions.length}
              currentPart={currentPart}
              parts={parts}
              currentPartIndex={currentPartIndex}
              splitEnabled={splitSettings.enabled}
              onSwitchPart={handleSwitchPart}
              selectedAnswer={selectedAnswer}
              isAnswered={isAnswered}
              isMastered={isMastered}
              isRevealed={isRevealed}
              isUnresolved={isUnresolved}
              isMultipleChoice={isMultipleChoice}
              isFreeResponse={isFreeResponse}
              masteredIds={masteredIds}
              answers={answers}
              submittedIds={submittedIds}
              onSelectOption={handleSelectOption}
              onCheckMultiple={handleCheckMultiple}
              onToggleReveal={handleToggleReveal}
              onToggleMastered={toggleMastered}
              onPrev={handlePrev}
              onNext={handleNext}
              onBack={onBack}
              onBackLabel={onBackLabel}
              setTitle={setTitle}
              setId={setId}
              activeMode={activeMode}
              onChangeMode={(mode) => setActiveMode(mode)}
              onOpenQuestionGrid={() => setShowQuestionGrid(true)}
              onOpenThemeModal={openThemeModal}
              slideDirection={slideDirection}
            />
          ) : theme === 'shin-kasukabe' ? (
            <ShinQuizView
              question={question}
              questions={questions}
              currentIndex={currentIndex}
              relativeIndex={relativeIndex}
              totalCount={splitSettings.enabled && currentPart ? currentPart.totalCount : questions.length}
              currentPart={currentPart}
              parts={parts}
              currentPartIndex={currentPartIndex}
              splitEnabled={splitSettings.enabled}
              onSwitchPart={handleSwitchPart}
              selectedAnswer={selectedAnswer}
              isAnswered={isAnswered}
              isMastered={isMastered}
              isRevealed={isRevealed}
              isUnresolved={isUnresolved}
              isMultipleChoice={isMultipleChoice}
              isFreeResponse={isFreeResponse}
              masteredIds={masteredIds}
              answers={answers}
              submittedIds={submittedIds}
              onSelectOption={handleSelectOption}
              onCheckMultiple={handleCheckMultiple}
              onToggleReveal={handleToggleReveal}
              onToggleMastered={toggleMastered}
              onPrev={handlePrev}
              onNext={handleNext}
              onBack={onBack}
              onBackLabel={onBackLabel}
              setTitle={setTitle}
              setId={setId}
              activeMode={activeMode}
              onChangeMode={(mode) => setActiveMode(mode)}
              onOpenQuestionGrid={() => setShowQuestionGrid(true)}
              onOpenThemeModal={openThemeModal}
              slideDirection={slideDirection}
            />
          ) : theme === 'cozy-night' ? (
            <CozyNightQuizView
              question={question}
              questions={questions}
              currentIndex={currentIndex}
              relativeIndex={relativeIndex}
              totalCount={splitSettings.enabled && currentPart ? currentPart.totalCount : questions.length}
              currentPart={currentPart}
              parts={parts}
              currentPartIndex={currentPartIndex}
              splitEnabled={splitSettings.enabled}
              onSwitchPart={handleSwitchPart}
              selectedAnswer={selectedAnswer}
              isAnswered={isAnswered}
              isMastered={isMastered}
              isRevealed={isRevealed}
              isUnresolved={isUnresolved}
              isMultipleChoice={isMultipleChoice}
              isFreeResponse={isFreeResponse}
              masteredIds={masteredIds}
              answers={answers}
              submittedIds={submittedIds}
              onSelectOption={handleSelectOption}
              onCheckMultiple={handleCheckMultiple}
              onToggleReveal={handleToggleReveal}
              onToggleMastered={toggleMastered}
              onPrev={handlePrev}
              onNext={handleNext}
              onBack={onBack}
              onBackLabel={onBackLabel}
              setTitle={setTitle}
              setId={setId}
              activeMode={activeMode}
              onChangeMode={(mode) => setActiveMode(mode)}
              onOpenQuestionGrid={() => setShowQuestionGrid(true)}
              onOpenThemeModal={openThemeModal}
              slideDirection={slideDirection}
            />
          ) : (
            <div className="quiz-v2-content-center">

        <div
          ref={questionCardRef}
          className={`quiz-v2-question-card ${
            slideDirection === 'next'
              ? 'slide-in-right'
              : slideDirection === 'prev'
              ? 'slide-in-left'
              : ''
          }`}
          key={currentIndex}
        >
          {/* Question Header */}
          <div className="quiz-v2-q-header">
            <div className="quiz-v2-q-number">
              {splitSettings.enabled && currentPart ? (
                <>
                  <span className="quiz-v2-q-main-num">Câu {relativeIndex + 1}</span>
                  <span className="quiz-v2-q-total"> / {currentPart.totalCount}</span>
                  <span className="quiz-v2-q-part-pill">
                    {currentPart.name} · Gốc: #{currentIndex + 1}/{questions.length}
                  </span>
                </>
              ) : (
                <>
                  Câu {currentIndex + 1}{' '}
                  <span className="quiz-v2-q-total">/ {questions.length}</span>
                </>
              )}
            </div>
            <button
              type="button"
              className={`quiz-v2-mastered-toggle ${isMastered ? 'is-mastered' : ''}`}
              onClick={() => toggleMastered(question.id)}
              title="Phím tắt: M"
            >
              {isMastered ? '✓ Đã học' : '📖 Đánh dấu đã học'}
            </button>
          </div>

          {/* Question Text */}
          <div className="quiz-v2-q-text" data-hover-translate={question.text} data-hover-translate-kind="question">{question.text}</div>
          <QuestionImages images={question.images} />

          {/* Options / Free response */}
          {isFreeResponse ? (
            <div className="quiz-v2-free-response">
              <label htmlFor={`quiz-free-response-${question.id}`}>
                Nhập câu trả lời vào các ô trống:
              </label>
              <textarea
                id={`quiz-free-response-${question.id}`}
                value={selectedAnswer ?? ''}
                onChange={(event) =>
                  setAnswers((previous) => ({ ...previous, [question.id]: event.target.value }))
                }
                placeholder="Nhập câu trả lời của bạn..."
                disabled={isAnswered && !isFreeResponse}
                rows={3}
              />
            </div>
          ) : (
            <div className="quiz-v2-options">
              {question.options.map((opt) => {
                const isSelected = selectedAnswer?.includes(opt.key) ?? false;
                const isCorrect = question.correctAnswer.includes(opt.key);

                let optClass = 'quiz-v2-option';
                if (isSelected && !isAnswered) optClass += ' selected';
                if (isAnswered && !isUnresolved) {
                  if (isCorrect) optClass += ' correct';
                  else if (isSelected) optClass += ' incorrect';
                  else optClass += ' dimmed';
                } else if (isRevealed && !isUnresolved) {
                  if (isCorrect) optClass += ' correct';
                  else if (isSelected) optClass += ' incorrect';
                  else optClass += ' dimmed';
                }

                return (
                  <button
                    type="button"
                    key={opt.key}
                    className={`${optClass} quiz-selectable-option`}
                    aria-label={`${opt.key}. ${opt.text}${isSelected ? '. Đã chọn' : ''}`}
                    onClick={(event) => {
                      if (!isAnswerTextSelection(event)) handleSelectOption(opt.key);
                    }}
                  >
                    <span className="quiz-v2-option-key">{opt.key}</span>
                    <span className="quiz-v2-option-text" data-hover-translate={opt.text}>{opt.text}</span>
                    {(isAnswered || isRevealed) && !isUnresolved && isCorrect && (
                      <span className="quiz-v2-option-icon correct-icon">✓</span>
                    )}
                    {(isAnswered || isRevealed) && isSelected && !isUnresolved && !isCorrect && (
                      <span className="quiz-v2-option-icon incorrect-icon">✗</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Feedback */}
          {(isAnswered || isRevealed) && (
            <div className="quiz-v2-feedback">
              {isUnresolved ? (
                <span className="quiz-v2-feedback-warning">
                  ⚠ Chưa có đáp án nghiên cứu chắc chắn cho câu này.
                </span>
              ) : isAnswered ? (
                selectedAnswer === question.correctAnswer ? (
                  <span className="quiz-v2-feedback-correct">✓ Đáp án chính xác!</span>
                ) : (
                  <span className="quiz-v2-feedback-incorrect">
                    ✗ Sai! Đáp án đúng là {question.correctAnswer}
                  </span>
                )
              ) : (
                <span className="quiz-v2-feedback-correct">
                  💡 Đáp án đúng là: <strong>{question.correctAnswer}</strong>
                </span>
              )}
            </div>
          )}

          {/* Action Bar */}
          <div className="quiz-v2-actions">
            <button
              type="button"
              className="quiz-v2-btn secondary"
              onClick={handlePrev}
              disabled={
                splitSettings.enabled && currentPart
                  ? currentIndex <= currentPart.startIndex
                  : currentIndex === 0
              }
              title="Phím tắt: ←"
            >
              ← Câu trước
            </button>

            <button
              type="button"
              className={`quiz-v2-btn reveal-btn ${isRevealed ? 'active' : ''} ${isAnswered ? 'answered' : ''}`}
              onClick={(e) => {
                e.currentTarget.blur();
                handleToggleReveal();
              }}
              disabled={isAnswered}
              title={
                isAnswered
                  ? 'Đã có kết quả đáp án cho câu này'
                  : isRevealed
                  ? 'Ẩn đáp án đúng · Phím tắt: Space (Dấu cách)'
                  : 'Xem đáp án đúng · Phím tắt: Space (Dấu cách)'
              }
            >
              <span className="reveal-btn-icon">{isAnswered ? '✓' : isRevealed ? '🙈' : '👁️'}</span>
              <span className="reveal-btn-text">
                {isAnswered ? 'Đã có đáp án' : isRevealed ? 'Ẩn đáp án' : 'Xem đáp án'}
              </span>
              {!isAnswered && <kbd className="reveal-btn-kbd">Space</kbd>}
            </button>

            {isMultipleChoice && !isAnswered && (
              <button
                type="button"
                className="quiz-v2-btn primary"
                onClick={handleCheckMultiple}
                disabled={!selectedAnswer}
              >
                Kiểm tra đáp án{selectedAnswer ? ` (${selectedAnswer.split('').join(', ')})` : ''}
              </button>
            )}

            <button
              type="button"
              className="quiz-v2-btn primary"
              onClick={handleNext}
              title="Phím tắt: → hoặc Enter"
            >
              {splitSettings.enabled && currentPart
                ? currentIndex === currentPart.endIndex
                  ? currentPartIndex === parts.length - 1
                    ? 'Nộp bài & Kết quả'
                    : `Hoàn thành ${currentPart.name} →`
                  : 'Câu tiếp →'
                : currentIndex === questions.length - 1
                ? 'Nộp bài & Kết quả'
                : 'Câu tiếp →'}
            </button>
          </div>

          <AskAI question={question} />

          {/* Keyboard Hint */}
          <div className="quiz-v2-keyboard-hint">
            💡 Phím tắt: <kbd>A</kbd> <kbd>B</kbd> <kbd>C</kbd> <kbd>D</kbd> chọn đáp án · <kbd className="hint-kbd-space">Space</kbd> xem đáp án · <kbd>←</kbd> <kbd>→</kbd> chuyển câu · <kbd>M</kbd> đánh dấu · <kbd>G</kbd> danh sách
          </div>
            </div>
          </div>
        )}

        {!isThemeModalOpen && !showQuestionGrid && !isSplitModalOpen && !showPartCompleteModal && (
          <MobileQuizBottomBar
            canPrev={canPrev}
            isAnswered={isAnswered}
            isRevealed={isRevealed}
            isMultipleChoice={isMultipleChoice}
            selectedAnswer={selectedAnswer}
            nextLabel={mobileNextLabel}
            onPrev={handlePrev}
            onToggleReveal={handleToggleReveal}
            onCheckMultiple={handleCheckMultiple}
            onNext={handleNext}
          />
        )}
      </div>
    )}


      {/* Part Complete Celebration Modal */}
      </Suspense>
      {renderPartCompleteModal()}

      {/* Split Settings Modal */}
      {isSplitModalOpen && (
        <Suspense fallback={null}>
          <QuizSplitModal
            isOpen={isSplitModalOpen}
            onClose={() => setIsSplitModalOpen(false)}
            totalQuestions={questions.length}
            settings={splitSettings}
            masteredIds={masteredIds}
            questions={questions}
            onApply={handleApplySplitSettings}
          />
        </Suspense>
      )}

      {showStudyRain && (
        <Suspense fallback={null}>
          <StudyMilestoneRain onClose={closeStudyRain} />
        </Suspense>
      )}
    </div>
  );
}
