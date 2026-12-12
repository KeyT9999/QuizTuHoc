import { useState, useMemo, useEffect, lazy, Suspense } from 'react';
import CourseSelector from './components/CourseSelector';
import { useAuth } from './context/AuthContext';
import { notifyStudyProgressUpdated } from './utils/studyProgressEvents';
import type { Question } from './utils/quizParser';
import { parseQuizText } from './utils/quizParser';
import { DEFAULT_COURSES, type Course } from './data/courses';
import { DEFAULT_QUIZ_SETS, type QuizSetInfo } from './data/quizSets';
import { FLASHCARD_SETS, type FlashcardSet } from './data/flashcardData';
import {
  hasKnowledgeGroups,
  getCachedKnowledgeGroupConfig,
  loadKnowledgeGroupConfig,
  MLN_RESEARCH_SET_IDS,
  loadMlnResearchAnswerKeys,
  type KnowledgeGroupConfig,
} from './data/knowledgeGroupsRegistry';
import {
  loadCustomCourses,
  saveCustomCourses,
  loadCustomQuizSets,
  saveCustomQuizSets,
  deleteCustomCourse,
  deleteCustomQuizSet,
  recordRecentCourse,
} from './utils/courseStorage';
import { useAppRouter, type HomeNavTab } from './utils/router';
import { useRouteSeo } from './utils/seo';
import { clearQuizAttemptStorage } from './utils/quizSplit';
import { useTheme } from './context/ThemeContext';
import './App.css';
import './styles/ipadResponsive.css';

const CourseQuizList = lazy(() => import('./components/CourseQuizList'));
const CreateCourseModal = lazy(() => import('./components/CreateCourseModal'));
const TextInput = lazy(() => import('./components/TextInput'));
const Quiz = lazy(() => import('./components/Quiz'));
const ImageQuiz = lazy(() => import('./components/ImageQuiz'));
const Result = lazy(() => import('./components/Result'));
const Flashcard = lazy(() => import('./components/Flashcard'));
const KnowledgeGroupPicker = lazy(() => import('./components/KnowledgeGroupPicker'));
const ProfilePage = lazy(() => import('./components/ProfilePage'));
const AdminPage = lazy(() => import('./components/AdminPage'));
const QuizAuthGate = lazy(() => import('./components/QuizAuthGate'));
const WoodenFish = lazy(() => import('./components/WoodenFish'));
const SpideyChibiMascot = lazy(() => import('./components/SpideyChibiMascot'));
const ShinMascot = lazy(() => import('./components/ShinMascot'));
const MoneyWingsMascot = lazy(() => import('./components/MoneyWingsMascot'));
const DoraemonMascot = lazy(() => import('./components/DoraemonMascot'));
const ThemeAmbientCanvas = lazy(() => import('./components/ThemeAmbientCanvas'));

const ROUTE_FALLBACK = (
  <div className="app-error-state" role="status" aria-live="polite">
    <h3>Đang tải nội dung...</h3>
    <p>Vui lòng đợi trong giây lát.</p>
  </div>
);

function getKnowledgeGroupIdFromUrl(setId: string, config?: KnowledgeGroupConfig): string | null {
  const groupId = new URLSearchParams(window.location.search).get('group');
  if (!groupId || !hasKnowledgeGroups(setId)) return null;
  if (!config) return groupId;
  return config.groups.some((group) => group.id === groupId) ? groupId : null;
}

function isKnowledgeGroupPickerRequestedFromUrl(setId: string): boolean {
  return hasKnowledgeGroups(setId)
    && new URLSearchParams(window.location.search).get('groupPicker') === 'true';
}

function updateKnowledgeGroupUrlState(
  groupId: string | null,
  pickerOpen: boolean,
  clearResult = false
): void {
  try {
    const url = new URL(window.location.href);
    if (groupId) url.searchParams.set('group', groupId);
    else url.searchParams.delete('group');

    if (pickerOpen) url.searchParams.set('groupPicker', 'true');
    else url.searchParams.delete('groupPicker');
    if (clearResult) url.searchParams.delete('result');

    window.history.replaceState({}, '', url.toString());
  } catch {
    // Keep the current screen state if the browser rejects the URL update.
  }
}

export default function App() {
  const { route, navigate } = useAppRouter();
  const { theme, mouseEffectsEnabled, shinScene, moneyFinish, doraemonScene } = useTheme();
  const {
    isAuthenticated,
    isLoading: isAuthLoading,
    sessionRestoreFailed,
    retrySession,
    isBackendReady,
    authError,
    loginWithGoogle,
  } = useAuth();

  const [courses, setCourses] = useState<Course[]>(() => [
    ...DEFAULT_COURSES,
    ...loadCustomCourses(),
  ]);
  const [isCreateCourseOpen, setIsCreateCourseOpen] = useState(false);

  const [quizSets, setQuizSets] = useState<QuizSetInfo[]>(() => [
    ...DEFAULT_QUIZ_SETS,
    ...loadCustomQuizSets(),
  ]);

  const [currentFlashcardSet, setCurrentFlashcardSet] = useState<FlashcardSet>(FLASHCARD_SETS[0]);
  const [answers, setAnswers] = useState<Record<number, string>>(() => {
    try {
      const search = new URLSearchParams(window.location.search);
      if (search.get('result') === 'true' && route.type === 'quiz') {
        const groupId = getKnowledgeGroupIdFromUrl(route.setId);
        const setKey = groupId ? `${route.setId}_group_${groupId}` : route.setId;
        const key = `keyt_quiz_answers_${setKey}`;
        const raw = localStorage.getItem(key);
        if (raw) return JSON.parse(raw);
      }
    } catch {
      // ignore
    }
    return {};
  });
  const [isResultView, setIsResultView] = useState<boolean>(() => {
    try {
      return new URLSearchParams(window.location.search).get('result') === 'true';
    } catch {
      return false;
    }
  });
  const [knowledgeGroupId, setKnowledgeGroupId] = useState<string | null>(() =>
    route.type === 'quiz' ? getKnowledgeGroupIdFromUrl(route.setId) : null
  );
  const [isKnowledgeGroupPickerOpen, setIsKnowledgeGroupPickerOpen] = useState<boolean>(() =>
    route.type === 'quiz' && isKnowledgeGroupPickerRequestedFromUrl(route.setId)
  );
  const [quizAttemptNonce, setQuizAttemptNonce] = useState<number>(0);
  const [loadedRawTexts, setLoadedRawTexts] = useState<Record<string, string>>({});
  const [loadedKnowledgeGroups, setLoadedKnowledgeGroups] = useState<Record<string, KnowledgeGroupConfig>>({});
  const [mlnResearchAnswerKeys, setMlnResearchAnswerKeys] = useState<Record<string, string[]> | null>(null);
  const [isDecorationsReady, setIsDecorationsReady] = useState(false);
  const [isDesktopViewport, setIsDesktopViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth > 1180 : true
  );

  // Defer ambient canvas & floating widgets until after first paint so FCP/LCP stay snappy
  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const idleId = win.requestIdleCallback(() => setIsDecorationsReady(true), { timeout: 450 });
      return () => win.cancelIdleCallback?.(idleId);
    }
    const timerId = window.setTimeout(() => setIsDecorationsReady(true), 250);
    return () => window.clearTimeout(timerId);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 1181px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktopViewport(e.matches);
    setIsDesktopViewport(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Derive active course and quiz set from current route
  const activeCourse = useMemo(() => {
    if ('courseId' in route) {
      return courses.find((c) => c.id === route.courseId) || null;
    }
    return null;
  }, [route, courses]);

  const activeSet = useMemo(() => {
    if (route.type === 'quiz') {
      return quizSets.find((s) => s.id === route.setId) || null;
    }
    return null;
  }, [route, quizSets]);

  useEffect(() => {
    if (
      isAuthenticated
      && route.type === 'quiz'
      && activeSet
      && activeSet.kind !== 'image'
      && !activeSet.rawText
      && activeSet.loadRawText
      && !(activeSet.id in loadedRawTexts)
    ) {
      let cancelled = false;
      const setId = activeSet.id;
      activeSet.loadRawText().then((text) => {
        if (!cancelled) {
          setLoadedRawTexts((prev) => ({ ...prev, [setId]: text }));
        }
      }).catch((err) => {
        console.error(`Lỗi tải nội dung đề thi ${setId}:`, err);
      });
      return () => {
        cancelled = true;
      };
    }
  }, [isAuthenticated, route.type, activeSet, loadedRawTexts]);

  useEffect(() => {
    if (route.type !== 'quiz' || !activeSet) return;
    const setId = activeSet.id;
    let cancelled = false;

    if (hasKnowledgeGroups(setId) && !loadedKnowledgeGroups[setId]) {
      loadKnowledgeGroupConfig(setId)
        .then((config) => {
          if (!cancelled && config) {
            setLoadedKnowledgeGroups((prev) => ({ ...prev, [setId]: config }));
          }
        })
        .catch((err) => {
          console.error(`Lỗi tải nhóm kiến thức ${setId}:`, err);
        });
    }

    if (isAuthenticated && MLN_RESEARCH_SET_IDS.has(setId) && !mlnResearchAnswerKeys) {
      loadMlnResearchAnswerKeys()
        .then((keys) => {
          if (!cancelled) {
            setMlnResearchAnswerKeys(keys);
          }
        })
        .catch((err) => {
          console.error('Lỗi tải đáp án nghiên cứu MLN:', err);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [route.type, activeSet, isAuthenticated, loadedKnowledgeGroups, mlnResearchAnswerKeys]);

  const knowledgeGroupConfig = activeSet
    ? loadedKnowledgeGroups[activeSet.id] ?? getCachedKnowledgeGroupConfig(activeSet.id)
    : undefined;

  const isLoadingActiveSetText = Boolean(
    isAuthenticated
    && route.type === 'quiz'
    && activeSet
    && (
      (
        activeSet.kind !== 'image'
        && !activeSet.rawText
        && activeSet.loadRawText
        && !(activeSet.id in loadedRawTexts)
      )
      || (hasKnowledgeGroups(activeSet.id) && !knowledgeGroupConfig)
      || (MLN_RESEARCH_SET_IDS.has(activeSet.id) && !mlnResearchAnswerKeys)
    )
  );

  const selectedKnowledgeGroupLabel = useMemo(() => {
    if (!knowledgeGroupId || !knowledgeGroupConfig) return null;
    const matchedGroup = knowledgeGroupConfig.groups.find((group) => group.id === knowledgeGroupId);
    return matchedGroup ? `Nhóm ${String(matchedGroup.number).padStart(2, '0')}` : null;
  }, [knowledgeGroupConfig, knowledgeGroupId]);

  useRouteSeo({
    route,
    pathname: window.location.pathname,
    search: window.location.search,
    selectedCourse: activeCourse,
    selectedSet: activeSet,
    selectedKnowledgeGroupId: knowledgeGroupId,
    selectedKnowledgeGroupLabel,
    currentFlashcardSet,
    courses,
    quizSets,
  });

  const effectiveQuizSetId = useMemo(() => {
    const baseSetId = activeSet?.id ?? (route.type === 'quiz' ? route.setId : undefined);
    if (!baseSetId) return undefined;
    const resolvedGroupId = knowledgeGroupId ?? getKnowledgeGroupIdFromUrl(baseSetId, knowledgeGroupConfig);
    return resolvedGroupId && hasKnowledgeGroups(baseSetId)
      ? `${baseSetId}_group_${resolvedGroupId}`
      : baseSetId;
  }, [activeSet, knowledgeGroupId, knowledgeGroupConfig, route]);

  useEffect(() => {
    const nextGroupId = route.type === 'quiz' && activeSet
      ? getKnowledgeGroupIdFromUrl(activeSet.id, knowledgeGroupConfig)
      : null;
    const shouldOpenPicker = route.type === 'quiz' && activeSet
      ? isKnowledgeGroupPickerRequestedFromUrl(activeSet.id)
      : false;
    setKnowledgeGroupId(nextGroupId);
    setIsKnowledgeGroupPickerOpen(shouldOpenPicker);
  }, [activeSet, knowledgeGroupConfig, route]);

  const parsedQuestions = useMemo(() => {
    if (!isAuthenticated) return [];
    if (activeSet && activeSet.kind !== 'image') {
      const effectiveRaw = activeSet.rawText || loadedRawTexts[activeSet.id] || '';
      if (!effectiveRaw) return [];
      const parsed = parseQuizText(effectiveRaw, activeSet.questionIds);
      const researchedAnswers = mlnResearchAnswerKeys?.[activeSet.id];

      if (!researchedAnswers) return parsed;

      return parsed.map((question, index) => {
        const researchedAnswer = researchedAnswers[index];
        return researchedAnswer && researchedAnswer !== '?'
          ? { ...question, correctAnswer: researchedAnswer }
          : question;
      });
    }
    return [];
  }, [activeSet, isAuthenticated, loadedRawTexts, mlnResearchAnswerKeys]);

  const knowledgeGroupQuestions = useMemo(() => {
    if (!knowledgeGroupId || !knowledgeGroupConfig) return parsedQuestions;
    return knowledgeGroupConfig.filterQuestions(parsedQuestions, knowledgeGroupId);
  }, [knowledgeGroupConfig, knowledgeGroupId, parsedQuestions]);

  const openKnowledgeGroupPicker = () => {
    updateKnowledgeGroupUrlState(knowledgeGroupId, true);
    setIsKnowledgeGroupPickerOpen(true);
  };

  const closeKnowledgeGroupPicker = () => {
    updateKnowledgeGroupUrlState(knowledgeGroupId, false);
    setIsKnowledgeGroupPickerOpen(false);
  };

  const handleChooseAnotherKnowledgeGroup = () => {
    updateKnowledgeGroupUrlState(null, true, true);
    setKnowledgeGroupId(null);
    setAnswers({});
    setIsResultView(false);
    setIsKnowledgeGroupPickerOpen(true);
  };

  // Điều hướng chọn môn học
  const handleSelectCourse = (course: Course) => {
    recordRecentCourse(course.id);
    if (course.id === 'flashcard') {
      navigate('/flashcards');
      return;
    }
    navigate(`/course/${course.id}`);
  };

  // Tạo môn học mới
  const handleCreateCourse = (newCourse: Course) => {
    const updatedCourses = [...courses, newCourse];
    setCourses(updatedCourses);
    saveCustomCourses(updatedCourses.filter((c) => c.isCustom));
    recordRecentCourse(newCourse.id);
    // Mở ngay môn học mới tạo
    navigate(`/course/${newCourse.id}`);
  };

  // Xóa môn học tự tạo
  const handleDeleteCourse = (courseId: string) => {
    deleteCustomCourse(courseId);
    setCourses((prev) => prev.filter((c) => c.id !== courseId));
    setQuizSets((prev) => prev.filter((s) => s.courseId !== courseId));
    if (activeCourse?.id === courseId) {
      navigate('/courses');
    }
  };

  // Chọn một đề thi để làm bài
  const handleSelectSet = (setInfo: QuizSetInfo) => {
    const courseId = setInfo.courseId || activeCourse?.id || 'pmg201c';
    recordRecentCourse(courseId);
    setIsResultView(false);
    setAnswers({});
    setKnowledgeGroupId(null);
    setIsKnowledgeGroupPickerOpen(false);
    navigate(`/course/${courseId}/${setInfo.id}`);
  };

  // Xóa đề thi tự tạo
  const handleDeleteQuizSet = (setId: string) => {
    deleteCustomQuizSet(setId);
    setQuizSets((prev) => prev.filter((s) => s.id !== setId));
    if (route.type === 'quiz' && route.setId === setId) {
      navigate(`/course/${route.courseId}`);
    }
  };

  // Chọn bộ thẻ flashcard
  const handleSelectFlashcard = (fcSet: FlashcardSet) => {
    setCurrentFlashcardSet(fcSet);
    navigate('/flashcards');
  };

  // Mở màn hình dán / nhập đề thi mới
  const handleCreateNewSet = () => {
    const courseId = activeCourse?.id || 'pmg201c';
    navigate(`/course/${courseId}/new-quiz`);
  };

  // Bắt đầu làm bài từ đề tự nhập
  const handleStartCustomQuiz = (
    _parsed: Question[],
    title: string = 'Bộ đề tự nhập',
    rawText: string = '',
    courseId?: string
  ) => {
    const targetCourseId = courseId || activeCourse?.id || 'pmg201c';
    const newSetId = `custom_${Date.now()}`;
    const newSet: QuizSetInfo = {
      id: newSetId,
      courseId: targetCourseId,
      title,
      description: `Bộ đề tự dán (${_parsed.length} câu)`,
      category: activeCourse ? `Môn ${activeCourse.code}` : 'Bộ đề tự tạo',
      badge: `${_parsed.length} câu`,
      rawText: rawText,
    };

    const updatedCustom = [...loadCustomQuizSets(), newSet];
    saveCustomQuizSets(updatedCustom);
    setQuizSets((prev) => [...prev, newSet]);

    setIsResultView(false);
    setAnswers({});
    navigate(`/course/${targetCourseId}/${newSetId}`);
  };

  const handleFinishQuiz = (userAnswers: Record<number, string>) => {
    setAnswers(userAnswers);
    setIsResultView(true);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('result', 'true');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  };

  const handleRetry = () => {
    const baseSetId = activeSet?.id ?? (route.type === 'quiz' ? route.setId : undefined);
    const activeGroupId =
      knowledgeGroupId ?? (baseSetId ? getKnowledgeGroupIdFromUrl(baseSetId, knowledgeGroupConfig) : null);
    const targetSetId = baseSetId
      ? activeGroupId && hasKnowledgeGroups(baseSetId)
        ? `${baseSetId}_group_${activeGroupId}`
        : baseSetId
      : undefined;

    clearQuizAttemptStorage(targetSetId);
    if (targetSetId) {
      notifyStudyProgressUpdated({ resetSetIds: [targetSetId] });
    }

    if (activeGroupId && knowledgeGroupId !== activeGroupId) {
      setKnowledgeGroupId(activeGroupId);
    }
    setIsKnowledgeGroupPickerOpen(false);
    setAnswers({});
    setIsResultView(false);
    setQuizAttemptNonce((prev) => prev + 1);

    try {
      const url = new URL(window.location.href);
      if (activeGroupId) {
        url.searchParams.set('group', activeGroupId);
      }
      url.searchParams.delete('groupPicker');
      url.searchParams.delete('result');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Điều hướng quay lại danh sách môn học
  const handleBackToCourseList = () => {
    navigate('/courses');
  };

  // Điều hướng chuyển tab trên thanh Navbar chính (Trang chủ / Thư viện / Thống kê)
  const handleNavigateHomeTab = (tab: HomeNavTab) => {
    navigate({ type: 'course_list', tab });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Điều hướng quay lại danh sách đề thi của môn
  const handleBackToCourseDetail = () => {
    setIsResultView(false);
    setKnowledgeGroupId(null);
    setIsKnowledgeGroupPickerOpen(false);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('result');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
    if (activeCourse) {
      navigate(`/course/${activeCourse.id}`);
    } else {
      navigate('/courses');
    }
  };

  return (
    <div
      className="app"
      data-theme={theme}
      data-shin-scene={shinScene}
      data-money-finish={moneyFinish}
      data-doraemon-scene={doraemonScene}
    >
      <main className="app-main">
        <Suspense fallback={ROUTE_FALLBACK}>
        {/* 1. Màn hình danh sách môn học */}
        {route.type === 'course_list' && (
          <CourseSelector
            courses={courses}
            quizSets={quizSets}
            flashcardSets={FLASHCARD_SETS}
            activeNavTab={route.tab}
            onChangeNavTab={handleNavigateHomeTab}
            onSelectCourse={handleSelectCourse}
            onSelectSet={handleSelectSet}
            onSelectFlashcard={handleSelectFlashcard}
            onCreateCourseClick={() => setIsCreateCourseOpen(true)}
            onDeleteCourse={handleDeleteCourse}
          />
        )}

        {/* 2. Màn hình danh sách đề thi của môn */}
        {route.type === 'course_detail' && (
          activeCourse ? (
            <CourseQuizList
              course={activeCourse}
              quizSets={quizSets}
              onSelectSet={handleSelectSet}
              onBack={handleBackToCourseList}
              onNavigateTab={handleNavigateHomeTab}
              onCreateQuizSet={handleCreateNewSet}
              onDeleteQuizSet={handleDeleteQuizSet}
            />
          ) : (
            <div className="app-error-state">
              <h3>Không tìm thấy môn học</h3>
              <p>Môn học này không tồn tại hoặc đã bị xóa.</p>
              <button className="back-btn" onClick={handleBackToCourseList}>
                ← Quay lại danh sách môn học
              </button>
            </div>
          )
        )}

        {/* 3. Màn hình chờ kiểm tra phiên đăng nhập trước khi mở Quiz */}
        {(route.type === 'quiz' || route.type === 'new_quiz') && (isAuthLoading || sessionRestoreFailed) && (
          <div className="app-error-state">
            <h3 role="status">{isAuthLoading ? 'Đang kiểm tra phiên đăng nhập…' : 'Chưa thể xác nhận phiên đăng nhập'}</h3>
            {sessionRestoreFailed && <p>Máy chủ chưa phản hồi. Bài đang làm trên thiết bị này vẫn được giữ lại.</p>}
            <div className="session-actions">
              {sessionRestoreFailed && <button type="button" className="back-btn" onClick={retrySession}>Thử lại</button>}
              <button type="button" className="back-btn" onClick={handleBackToCourseDetail}>← Quay lại môn học</button>
            </div>
          </div>
        )}

        {/* 3b. Chặn xem / tạo Quiz khi chưa đăng nhập */}
        {(route.type === 'quiz' || route.type === 'new_quiz') && !isAuthLoading && !sessionRestoreFailed && !isAuthenticated && (
          <QuizAuthGate
            mode={route.type === 'new_quiz' ? 'new_quiz' : 'quiz'}
            course={activeCourse}
            quizSet={activeSet}
            isBackendReady={isBackendReady}
            authError={authError}
            onLogin={() => {
              const target = `${window.location.pathname}${window.location.search}`;
              loginWithGoogle(target);
            }}
            onBack={handleBackToCourseDetail}
            onBackToLibrary={handleBackToCourseList}
          />
        )}

        {/* 3c. Màn hình tạo / dán đề mới cho môn */}
        {route.type === 'new_quiz' && isAuthenticated && (
          <TextInput
            targetCourse={activeCourse}
            onStartQuiz={handleStartCustomQuiz}
            onBack={handleBackToCourseDetail}
          />
        )}

        {/* 4. Màn hình chờ tải dữ liệu đề thi (lazy chunk) */}
        {isAuthenticated && isLoadingActiveSetText && (
          <div className="app-error-state">
            <h3>Đang tải đề thi...</h3>
            <p>Vui lòng đợi trong giây lát.</p>
          </div>
        )}

        {/* 4b. Màn hình kết quả làm bài */}
        {route.type === 'quiz' && isAuthenticated && !isLoadingActiveSetText && isResultView && (
          <Result
            questions={knowledgeGroupQuestions}
            answers={answers}
            onRetry={handleRetry}
            onNewQuiz={handleBackToCourseDetail}
            onChooseAnotherKnowledgeGroup={knowledgeGroupId && knowledgeGroupConfig
              ? handleChooseAnotherKnowledgeGroup
              : undefined}
            setTitle={knowledgeGroupId && knowledgeGroupConfig
              ? `${knowledgeGroupConfig.courseLabel} · Nhóm ${String(knowledgeGroupConfig.groups.find((group) => group.id === knowledgeGroupId)?.number ?? knowledgeGroupId).padStart(2, '0')}`
              : activeSet?.title}
            courseTitle={activeCourse?.name}
            courseCode={activeCourse?.code}
            setId={effectiveQuizSetId}
          />
        )}

        {route.type === 'quiz' && isAuthenticated && !isLoadingActiveSetText && !isResultView && knowledgeGroupConfig && isKnowledgeGroupPickerOpen && (
          <KnowledgeGroupPicker
            setId={activeSet?.id ?? route.setId}
            questions={parsedQuestions}
            groups={knowledgeGroupConfig.groups}
            getGroupId={knowledgeGroupConfig.getGroupId}
            courseLabel={knowledgeGroupConfig.courseLabel}
            onSelectGroup={(groupId) => {
              setKnowledgeGroupId(groupId);
              updateKnowledgeGroupUrlState(groupId, false);
              setAnswers({});
              setIsResultView(false);
              setIsKnowledgeGroupPickerOpen(false);
            }}
            onBack={closeKnowledgeGroupPicker}
          />
        )}

        {/* 5. Màn hình làm bài trắc nghiệm văn bản (chuẩn PMG) */}
        {route.type === 'quiz' && isAuthenticated && !isLoadingActiveSetText && !isResultView && activeSet && activeSet.kind !== 'image' && !isKnowledgeGroupPickerOpen && (
          <Quiz
            key={`${effectiveQuizSetId ?? activeSet.id}_${quizAttemptNonce}`}
            setId={effectiveQuizSetId ?? activeSet.id}
            setTitle={knowledgeGroupId && knowledgeGroupConfig
              ? `${knowledgeGroupConfig.courseLabel} · Nhóm ${String(knowledgeGroupConfig.groups.find((group) => group.id === knowledgeGroupId)?.number ?? knowledgeGroupId).padStart(2, '0')}`
              : activeSet.title}
            questions={knowledgeGroupConfig && knowledgeGroupId
              ? knowledgeGroupQuestions
              : parsedQuestions}
            onFinish={handleFinishQuiz}
            onBack={knowledgeGroupId
              ? openKnowledgeGroupPicker
              : handleBackToCourseDetail}
            onBackLabel={knowledgeGroupId ? '← Chọn nhóm' : undefined}
            onOpenKnowledgeGroups={knowledgeGroupConfig
              ? openKnowledgeGroupPicker
              : undefined}
            knowledgeGroupsLabel={knowledgeGroupId ? 'Đổi nhóm' : undefined}
          />
        )}

        {/* 6. Màn hình làm bài đề ảnh (nếu có) */}
        {route.type === 'quiz' && isAuthenticated && !isResultView && activeSet && activeSet.kind === 'image' && (
          <ImageQuiz
            setId={activeSet.id}
            setTitle={activeSet.title}
            imageBasePath={activeSet.imageBasePath ?? ''}
            imageCount={activeSet.imageCount ?? 0}
            imageExtension={activeSet.imageExtension ?? 'webp'}
            onComplete={handleBackToCourseDetail}
            onBack={handleBackToCourseDetail}
          />
        )}

        {/* 7. Lỗi không tìm thấy đề */}
        {route.type === 'quiz' && isAuthenticated && !activeSet && (
          <div className="app-error-state">
            <h3>Không tìm thấy đề thi</h3>
            <p>Bộ đề này không tồn tại hoặc đường dẫn không chính xác.</p>
            <button className="back-btn" onClick={handleBackToCourseDetail}>
              ← Quay lại danh sách đề thi
            </button>
          </div>
        )}

        {/* 8. Màn hình Flashcard */}
        {route.type === 'flashcard' && (
          <Flashcard
            flashcardSet={currentFlashcardSet}
            onBack={handleBackToCourseList}
          />
        )}

        {/* 9. Màn hình Hồ sơ cá nhân & Tiến độ học */}
        {route.type === 'profile' && (
          <ProfilePage
            courses={courses}
            quizSets={quizSets}
            flashcardSets={FLASHCARD_SETS}
            onNavigateTab={handleNavigateHomeTab}
            onSelectCourse={handleSelectCourse}
            onSelectSet={handleSelectSet}
            onSelectFlashcard={handleSelectFlashcard}
          />
        )}

        {/* 10. Màn hình Quản trị Admin */}
        {route.type === 'admin' && (
          <AdminPage onNavigateTab={handleNavigateHomeTab} />
        )}

        {/* 11. Màn hình trung gian xử lý callback đăng nhập Google */}
        {route.type === 'auth_callback' && (
          <div className="app-error-state">
            <h3>Đang hoàn tất đăng nhập Google...</h3>
            <p>Hệ thống đang đồng bộ và gộp tiến độ học tập của bạn. Vui lòng đợi trong giây lát.</p>
          </div>
        )}
        </Suspense>
      </main>

      {/* Modal tạo môn học mới */}
      {isCreateCourseOpen && (
        <Suspense fallback={null}>
          <CreateCourseModal
            isOpen={isCreateCourseOpen}
            onClose={() => setIsCreateCourseOpen(false)}
            onCreateCourse={handleCreateCourse}
          />
        </Suspense>
      )}

      {/* Ambient Interactive Particle & Cursor Layer (desktop pointer viewports only, deferred until idle) */}
      {isDecorationsReady && isDesktopViewport && mouseEffectsEnabled && (
        <Suspense fallback={null}>
          <ThemeAmbientCanvas theme={theme} />
        </Suspense>
      )}

      {/* Floating Mascots (desktop > 1180px only, deferred until idle) */}
      {isDecorationsReady && isDesktopViewport && theme === 'spidey-night' &&
        !(isAuthenticated && route.type === 'quiz' && !isLoadingActiveSetText && !isResultView && activeSet && activeSet.kind !== 'image' && !isKnowledgeGroupPickerOpen) && (
          <Suspense fallback={null}>
            <SpideyChibiMascot variant="floating" mouseEffectsEnabled={mouseEffectsEnabled} />
          </Suspense>
        )}

      {isDecorationsReady && isDesktopViewport && theme === 'shin-kasukabe' &&
        !(isAuthenticated && route.type === 'quiz' && !isLoadingActiveSetText && !isResultView && activeSet && activeSet.kind !== 'image' && !isKnowledgeGroupPickerOpen) && (
          <Suspense fallback={null}>
            <ShinMascot variant="floating" scene={shinScene} mouseEffectsEnabled={mouseEffectsEnabled} />
          </Suspense>
        )}

      {isDecorationsReady && isDesktopViewport && theme === 'billionaire-vault' &&
        !(isAuthenticated && route.type === 'quiz' && !isLoadingActiveSetText && !isResultView && activeSet && activeSet.kind !== 'image' && !isKnowledgeGroupPickerOpen) && (
          <Suspense fallback={null}>
            <MoneyWingsMascot variant="floating" finish={moneyFinish} mouseEffectsEnabled={mouseEffectsEnabled} />
          </Suspense>
        )}

      {isDecorationsReady && isDesktopViewport && theme === 'doraemon-gadget' &&
        !(isAuthenticated && route.type === 'quiz' && !isLoadingActiveSetText && !isResultView && activeSet && activeSet.kind !== 'image' && !isKnowledgeGroupPickerOpen) && (
          <Suspense fallback={null}>
            <DoraemonMascot variant="floating" scene={doraemonScene} mouseEffectsEnabled={mouseEffectsEnabled} />
          </Suspense>
        )}

      {/* Widget Gõ Mõ Tịnh Tâm / Nút Bắn Tơ Spidey (deferred until idle) */}
      {isDecorationsReady && (
        <Suspense fallback={null}>
          <WoodenFish />
        </Suspense>
      )}
    </div>
  );
}
