import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { DEFAULT_COURSES } from '../data/courses';
import { DEFAULT_QUIZ_SETS } from '../data/quizSets';
import { FLASHCARD_SETS } from '../data/flashcardData';
import { loadCustomCourses, loadCustomQuizSets } from '../utils/courseStorage';
import {
  BackendApiError,
  buildGoogleLoginUrl,
  exchangeAuthTicket,
  fetchCurrentProfile,
  fetchSessionUser,
  getStoredAuthToken,
  isBackendConfigured,
  logoutBackend,
  mergeProgressToBackend,
  setStoredAuthToken,
  syncProgressToBackend,
  updateCurrentProfile,
  type FullProfileResponse,
  type UpdateProfileInput,
  type UserProfileBasics,
} from '../utils/backendApi';
import {
  collectLocalProgressSnapshot,
  hydrateLocalStorageFromProfile,
  reconcileGuestLocalXP,
  STUDY_PROGRESS_UPDATED_EVENT,
  type StudyProgressUpdateDetail,
} from '../utils/progressSync';
import { navigateTo, parseRoute } from '../utils/router';

interface AuthContextValue {
  user: UserProfileBasics | null;
  profile: FullProfileResponse | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isLoading: boolean;
  sessionRestoreFailed: boolean;
  retrySession: () => void;
  isSyncing: boolean;
  isBackendReady: boolean;
  authError: string | null;
  syncError: string | null;
  lastSyncedAt: string | null;
  loginWithGoogle: (redirectPath?: string) => void;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  syncNow: () => Promise<void>;
  updateProfile: (patch: UpdateProfileInput) => Promise<boolean>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function isSessionRejected(error: unknown): error is BackendApiError {
  return error instanceof BackendApiError && (error.status === 401 || error.status === 403);
}

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  cancelled: 'Bạn đã hủy đăng nhập Google.',
  account_banned: 'Tài khoản của bạn đã bị quản trị viên khóa.',
  google_not_configured: 'Máy chủ backend chưa cấu hình Google OAuth.',
  invalid_state: 'Phiên đăng nhập Google đã hết hạn. Vui lòng thử đăng nhập lại.',
  email_not_verified: 'Email Google của bạn chưa được xác minh.',
  oauth_callback_failed: 'Đăng nhập Google thất bại. Vui lòng thử lại.',
  oauth_init_failed: 'Không thể khởi tạo phiên đăng nhập Google.',
};

function getAllCatalogItems() {
  return {
    courses: [...DEFAULT_COURSES, ...loadCustomCourses()],
    quizSets: [...DEFAULT_QUIZ_SETS, ...loadCustomQuizSets()],
    flashcardSets: FLASHCARD_SETS,
  };
}

// Deduplicate single-use OAuth ticket exchanges (critical under React StrictMode double-effects in dev)
const inFlightTicketExchanges = new Map<string, Promise<FullProfileResponse>>();

function completeOAuthTicketLogin(ticket: string): Promise<FullProfileResponse> {
  const existing = inFlightTicketExchanges.get(ticket);
  if (existing) return existing;

  const task = (async () => {
    const { token } = await exchangeAuthTicket(ticket);
    setStoredAuthToken(token);

    // Auto-merge existing browser progress with MongoDB on login!
    const { courses, quizSets, flashcardSets } = getAllCatalogItems();
    const localSnapshot = collectLocalProgressSnapshot(courses, quizSets, flashcardSets);
    return mergeProgressToBackend(localSnapshot);
  })();

  inFlightTicketExchanges.set(ticket, task);
  void task.finally(() => {
    window.setTimeout(() => inFlightTicketExchanges.delete(ticket), 5000);
  });

  return task;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<FullProfileResponse | { user: UserProfileBasics } | null>(null);
  const profile = session && 'summary' in session ? session : null;
  const [sessionRestoreFailed, setSessionRestoreFailed] = useState(false);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const isBackendReady = isBackendConfigured();
  const isAuthenticated = Boolean(session?.user);
  const progressVersion = useRef(0);

  const pendingSyncTimerRef = useRef<number | null>(null);
  const pendingResetSetIdsRef = useRef<Set<string>>(new Set());
  const pendingResetFlashcardIdsRef = useRef<Set<string>>(new Set());
  const pendingActivityRecordedRef = useRef<boolean>(false);
  const hasDirtyChangesRef = useRef<boolean>(false);
  const isAuthenticatedRef = useRef<boolean>(false);

  useEffect(() => {
    isAuthenticatedRef.current = isAuthenticated;
  }, [isAuthenticated]);

  const applyProfile = useCallback((nextProfile: FullProfileResponse, hydrateLocal = true) => {
    progressVersion.current++;
    setSession(nextProfile);
    setSyncError(null);
    if (hydrateLocal) {
      hydrateLocalStorageFromProfile(nextProfile);
    }
  }, []);

  const performSync = useCallback(
    async (options?: { keepalive?: boolean }) => {
      if (!isBackendReady || !isAuthenticatedRef.current) return;

      const resetSetIds = Array.from(pendingResetSetIdsRef.current);
      const resetFlashcardIds = Array.from(pendingResetFlashcardIdsRef.current);
      const activityRecorded = pendingActivityRecordedRef.current;
      pendingResetSetIdsRef.current.clear();
      pendingResetFlashcardIdsRef.current.clear();
      pendingActivityRecordedRef.current = false;
      hasDirtyChangesRef.current = false;

      const { courses, quizSets, flashcardSets } = getAllCatalogItems();
      const snapshot = collectLocalProgressSnapshot(courses, quizSets, flashcardSets, {
        includeZeroSetIds: resetSetIds,
        includeZeroFlashcardIds: resetFlashcardIds,
        activityRecorded,
      });

      const version = progressVersion.current;
      const token = getStoredAuthToken();
      setIsSyncing(true);
      try {
        const updatedProfile = await syncProgressToBackend(snapshot, options);
        if (token && token === getStoredAuthToken() && version === progressVersion.current) {
          applyProfile(updatedProfile);
        }
      } catch (error) {
        if (token !== getStoredAuthToken()) return;
        if (isSessionRejected(error)) {
          setStoredAuthToken(null);
          setSession(null);
          setAuthError(error.message);
        } else if (error instanceof Error) {
          setSyncError(error.message);
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [applyProfile, isBackendReady]
  );

  // Initial bootstrap: handle /auth/callback OR restore existing session
  useEffect(() => {
    let cancelled = false;
    let pending: AbortController | undefined;
    async function timedRequest<T>(request: (signal: AbortSignal) => Promise<T>, ms: number) {
      const controller = new AbortController();
      pending = controller;
      const timer = window.setTimeout(() => controller.abort(), ms);
      try {
        return await request(controller.signal);
      } finally {
        window.clearTimeout(timer);
      }
    }

    async function initAuth() {
      if (!isBackendReady) {
        setIsLoading(false);
        return;
      }

      const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
      const searchParams = new URLSearchParams(window.location.search);

      // Case 1: Returning from Google OAuth callback
      if (pathname === '/auth/callback') {
        const oauthErr = searchParams.get('error');
        const ticket = searchParams.get('ticket');
        const targetRedirect = searchParams.get('redirect') || '/profile';

        if (oauthErr) {
          if (!cancelled) {
            setAuthError(OAUTH_ERROR_MESSAGES[oauthErr] || 'Đăng nhập Google không thành công.');
            setIsLoading(false);
            navigateTo('/profile', true);
          }
          return;
        }

        if (ticket) {
          try {
            const mergedProfile = await completeOAuthTicketLogin(ticket);
            if (cancelled) return;

            applyProfile(mergedProfile, true);
            setAuthError(null);
            navigateTo(targetRedirect.startsWith('/') ? targetRedirect : '/profile', true);
          } catch (error) {
            if (!cancelled) {
              setStoredAuthToken(null);
              setAuthError(
                error instanceof Error ? error.message : 'Không thể hoàn tất đăng nhập Google.'
              );
              navigateTo('/profile', true);
            }
          } finally {
            if (!cancelled) setIsLoading(false);
          }
          return;
        }

        if (!cancelled) {
          setIsLoading(false);
          navigateTo('/profile', true);
        }
        return;
      }

      // Case 2: Existing session check (only if token exists to avoid unnecessary 401 noise for guests)
      const token = getStoredAuthToken();
      if (!token) {
        if (!cancelled) setIsLoading(false);
        if (typeof window !== 'undefined' && localStorage.length > 0) {
          const schedule = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
          const runReconcile = () => {
            const { courses, quizSets, flashcardSets } = getAllCatalogItems();
            reconcileGuestLocalXP(courses, quizSets, flashcardSets);
          };
          if (typeof schedule === 'function') {
            schedule(runReconcile, { timeout: 2000 });
          } else {
            window.setTimeout(runReconcile, 800);
          }
        }
        return;
      }

      const route = parseRoute(pathname);
      const groupId = searchParams.get('group');
      const attemptId = route.type === 'quiz'
        ? groupId ? `${route.setId}_group_${groupId}` : route.setId
        : null;
      const isCurrent = () => !cancelled && getStoredAuthToken() === token;
      const initialVersion = progressVersion.current;
      let verifiedUser: UserProfileBasics | undefined;
      try {
        // A saved attempt is local. Only the server can authorize opening it.
        if (attemptId && localStorage.getItem(`keyt_quiz_index_${attemptId}`) !== null) {
          try {
            verifiedUser = await timedRequest(fetchSessionUser, 3000);
            if (!isCurrent()) return;
            setSession({ user: verifiedUser });
            setIsLoading(false);
          } catch (error) {
            // A transient failure can still be recovered by the full profile endpoint.
            if (isSessionRejected(error)) throw error;
            if (!isCurrent()) return;
          }
        }

        const fetchedProfile = await timedRequest(fetchCurrentProfile, verifiedUser ? 15000 : 5000);
        if (!isCurrent()) return;
        if (verifiedUser && verifiedUser.id !== fetchedProfile.user.id) {
          setSession(null);
          setSessionRestoreFailed(true);
          return;
        }
        // Don't overwrite work done while the profile was loading, or a newer sync response.
        if (progressVersion.current === initialVersion) {
          applyProfile(fetchedProfile);
        } else {
          setSession((prev) => prev && !('summary' in prev) ? fetchedProfile : prev);
        }
      } catch (error) {
        if (!isCurrent()) return;
        if (isSessionRejected(error)) {
          setStoredAuthToken(null);
          setSession(null);
          setAuthError(error.message);
        } else if (verifiedUser) {
          if (progressVersion.current === initialVersion) setSyncError('Chưa tải được tiến độ từ máy chủ.');
        } else {
          setSessionRestoreFailed(true);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void initAuth();
    return () => {
      cancelled = true;
      pending?.abort();
    };
  }, [applyProfile, isBackendReady, restoreAttempt]);

  const retrySession = useCallback(() => {
    setSessionRestoreFailed(false);
    setIsLoading(true);
    setRestoreAttempt((attempt) => attempt + 1);
  }, []);

  // Listen to local study progress events and auto-sync (debounced 1.5s)
  useEffect(() => {
    if (!isAuthenticated || !isBackendReady) return;

    const handleProgressUpdate = (event: Event) => {
      progressVersion.current++;
      const detail = (event as CustomEvent<StudyProgressUpdateDetail | undefined>).detail;
      if (detail?.resetSetIds) {
        for (const id of detail.resetSetIds) pendingResetSetIdsRef.current.add(id);
      }
      if (detail?.resetFlashcardIds) {
        for (const id of detail.resetFlashcardIds) pendingResetFlashcardIdsRef.current.add(id);
      }
      if (detail?.activityRecorded) {
        pendingActivityRecordedRef.current = true;
      }

      hasDirtyChangesRef.current = true;
      if (pendingSyncTimerRef.current !== null) {
        window.clearTimeout(pendingSyncTimerRef.current);
      }
      pendingSyncTimerRef.current = window.setTimeout(() => {
        pendingSyncTimerRef.current = null;
        void performSync();
      }, 1500);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && hasDirtyChangesRef.current) {
        if (pendingSyncTimerRef.current !== null) {
          window.clearTimeout(pendingSyncTimerRef.current);
          pendingSyncTimerRef.current = null;
        }
        void performSync({ keepalive: true });
      }
    };

    window.addEventListener(STUDY_PROGRESS_UPDATED_EVENT, handleProgressUpdate);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener(STUDY_PROGRESS_UPDATED_EVENT, handleProgressUpdate);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (pendingSyncTimerRef.current !== null) {
        window.clearTimeout(pendingSyncTimerRef.current);
        pendingSyncTimerRef.current = null;
      }
    };
  }, [isAuthenticated, isBackendReady, performSync]);

  const loginWithGoogle = useCallback(
    (redirectPath?: string) => {
      if (!isBackendReady) {
        setAuthError('Chưa cấu hình địa chỉ máy chủ backend (VITE_BACKEND_URL).');
        return;
      }
      const nextPath =
        redirectPath ||
        (window.location.pathname === '/auth/callback' ? '/profile' : window.location.pathname);
      const url = buildGoogleLoginUrl(nextPath);
      if (url) {
        window.location.href = url;
      }
    },
    [isBackendReady]
  );

  const logout = useCallback(async () => {
    if (hasDirtyChangesRef.current) {
      await performSync();
    }
    await logoutBackend();
    setStoredAuthToken(null);
    setSession(null);
    setSyncError(null);
  }, [performSync]);

  const refreshProfile = useCallback(async () => {
    if (!isBackendReady || !isAuthenticatedRef.current) return;
    setIsSyncing(true);
    try {
      const latest = await fetchCurrentProfile(AbortSignal.timeout(10000));
      applyProfile(latest, true);
    } catch (error) {
      if (isSessionRejected(error)) {
        setStoredAuthToken(null);
        setSession(null);
      } else if (error instanceof Error) {
        setSyncError(error.message);
      }
    } finally {
      setIsSyncing(false);
    }
  }, [applyProfile, isBackendReady]);

  const syncNow = useCallback(async () => {
    if (!isBackendReady || !isAuthenticatedRef.current) return;
    if (pendingSyncTimerRef.current !== null) {
      window.clearTimeout(pendingSyncTimerRef.current);
      pendingSyncTimerRef.current = null;
    }

    const { courses, quizSets, flashcardSets } = getAllCatalogItems();
    const localSnapshot = collectLocalProgressSnapshot(courses, quizSets, flashcardSets);

    setIsSyncing(true);
    try {
      const merged = await mergeProgressToBackend(localSnapshot);
      applyProfile(merged, true);
    } catch (error) {
      if (error instanceof Error) setSyncError(error.message);
    } finally {
      setIsSyncing(false);
    }
  }, [applyProfile, isBackendReady]);

  const updateProfile = useCallback(async (patch: UpdateProfileInput): Promise<boolean> => {
    try {
      const { user: updatedUser } = await updateCurrentProfile(patch);
      setSession((prev) => (prev ? { ...prev, user: updatedUser } : prev));
      setSyncError(null);
      return true;
    } catch (error) {
      if (error instanceof Error) setSyncError(error.message);
      return false;
    }
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        profile,
        isAuthenticated,
        isAdmin: session?.user.role === 'admin',
        isLoading,
        sessionRestoreFailed,
        retrySession,
        isSyncing,
        isBackendReady,
        authError,
        syncError,
        lastSyncedAt: session?.user.lastSyncedAt ?? null,
        loginWithGoogle,
        logout,
        refreshProfile,
        syncNow,
        updateProfile,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
