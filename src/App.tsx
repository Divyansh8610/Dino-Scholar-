import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  FileWarning,
  Globe,
  Home,
  Layers,
  Loader2,
  Menu,
  MessageSquare,
  Shield,
  Target,
  User as UserIcon,
  X,
} from 'lucide-react';
import { OnboardingFlow } from './components/OnboardingFlow';
import { PublicLanding } from './components/PublicLanding';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { OfflineStatusBanner, useOnlineStatus } from './components/ui/PWAInstallButton';
import { AdminView } from './components/views/AdminView';
import { DashboardView } from './components/views/DashboardView';
import { LayeredDiagramsView } from './components/views/LayeredDiagramsView';
import { LearnView } from './components/views/LearnView';
import { MapsView } from './components/views/MapsView';
import { MistakesView } from './components/views/MistakesView';
import { PracticeView } from './components/views/PracticeView';
import { ProfileView } from './components/views/ProfileView';
import { ProgressView } from './components/views/ProgressView';
import { TestsView } from './components/views/TestsView';
import { TutorView } from './components/views/TutorView';
import { getSubjectsForClass } from './data/cbseCurriculum';
import { ADMIN_EMAIL, auth, googleProvider, testConnection } from './lib/firebase';
import {
  createUserProfile,
  deleteLayeredDiagram,
  deleteStudyPlanTask,
  getUserProfile,
  listAttempts,
  listBookmarks,
  listChapterProgress,
  listCuratedQuestions,
  listLayeredDiagrams,
  listMistakes,
  listStudyPlanTasks,
  listTestResults,
  listTutorMessages,
  recordQuestionAttempt,
  saveLayeredDiagram,
  saveStudyPlanTask,
  saveTestResult,
  saveTutorMessage,
  toggleBookmark,
  toggleStudyPlanTask,
  updateMistake,
  updateUserProfile,
  upsertChapterProgress,
  upsertMistake,
} from './lib/firestoreService';
import {
  clearSyncQueue,
  enqueueSyncItem,
  getOfflinePacks,
  getSyncQueue,
  removeOfflinePack,
  saveOfflinePack,
} from './lib/offlineStore';
import {
  loadAllOfflineQuestions,
} from './lib/offlineBankDb';
import {
  buildAndStoreOfflineBank,
} from './lib/offlineQuestionGenerator';
import {
  createDefaultLocalProfile,
  isLocalModeEnabled,
  loadLocalProfile,
  loadLocalState,
  saveLocalAttempts,
  saveLocalBookmarks,
  saveLocalChapterProgress,
  saveLocalDiagrams,
  saveLocalMistakes,
  saveLocalProfile,
  saveLocalStudyTasks,
  saveLocalTestResults,
  saveLocalTutorMessages,
  setLocalModeEnabled,
} from './lib/offlineUserData';
import {
  configureNativeStatusBar,
  hideNativeSplash,
  isNativeApp,
  registerAndroidBackHandler,
} from './lib/nativeApp';
import { hydrateBundledOfflinePack } from './lib/offlinePackLoader';
import type {
  BookmarkItem,
  ChapterProgress,
  LayeredDiagram,
  MapLocation,
  MistakeEntry,
  NavSection,
  OfflinePack,
  PendingSyncItem,
  QuestionAttempt,
  QuestionItem,
  StudyPlanTask,
  TestResult,
  ThemeMode,
  TutorMessage,
  UserProfile,
} from './types';

function DinoScholarApp() {
  const isOnline = useOnlineStatus();
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem('dino_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [section, setSection] = useState<NavSection>('home');
  const [navHistory, setNavHistory] = useState<NavSection[]>([]);
  const [navContext, setNavContext] = useState<{ subjectId?: string; chapterId?: string }>({});
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Student data (Firestore or Local Offline storage)
  const [isLocalMode, setIsLocalMode] = useState<boolean>(() => isLocalModeEnabled());
  const [attempts, setAttempts] = useState<QuestionAttempt[]>([]);
  const [mistakes, setMistakes] = useState<MistakeEntry[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [chapterProgress, setChapterProgress] = useState<ChapterProgress[]>([]);
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [studyTasks, setStudyTasks] = useState<StudyPlanTask[]>([]);
  const [tutorMessages, setTutorMessages] = useState<TutorMessage[]>([]);
  const [savedDiagrams, setSavedDiagrams] = useState<LayeredDiagram[]>([]);
  const [curatedQuestions, setCuratedQuestions] = useState<QuestionItem[]>([]);
  const [offlineQuestions, setOfflineQuestions] = useState<QuestionItem[]>([]);

  // Offline storage
  const [offlinePacks, setOfflinePacks] = useState<OfflinePack[]>(() => getOfflinePacks());
  const [syncQueue, setSyncQueue] = useState<PendingSyncItem[]>(() => getSyncQueue());

  // Study plan state
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  const combinedQuestions = useMemo(() => {
    const map = new Map<string, QuestionItem>();
    for (const q of offlineQuestions) map.set(q.id, q);
    for (const q of curatedQuestions) map.set(q.id, q);
    return Array.from(map.values());
  }, [offlineQuestions, curatedQuestions]);

  const refreshOfflineBank = useCallback(async () => {
    const loaded = await loadAllOfflineQuestions();
    setOfflineQuestions(loaded);
  }, []);

  const isAdmin = useMemo(
    () => Boolean(fbUser?.emailVerified && fbUser?.email === ADMIN_EMAIL),
    [fbUser]
  );

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('dino_theme', theme);
    } catch {
      // ignore
    }
    void configureNativeStatusBar(theme);
  }, [theme]);

  // Hide native splash screen once the React shell mounts
  useEffect(() => {
    void hideNativeSplash();
  }, []);

  // Native Android back-button handling (closes drawer -> pops view history -> returns home -> exits)
  useEffect(() => {
    return registerAndroidBackHandler(() => {
      if (mobileMenuOpen) {
        setMobileMenuOpen(false);
        return true;
      }
      if (navHistory.length > 0) {
        const previous = navHistory[navHistory.length - 1];
        setNavHistory((prev) => prev.slice(0, -1));
        setSection(previous);
        return true;
      }
      if (section !== 'home') {
        setSection('home');
        return true;
      }
      return false;
    });
  }, [mobileMenuOpen, navHistory, section]);

  // Startup connectivity check & pre-bundled offline question bank hydration
  useEffect(() => {
    void testConnection();
    void (async () => {
      const bundled = await hydrateBundledOfflinePack();
      const existing = await loadAllOfflineQuestions();
      if (existing.length > 0) {
        setOfflineQuestions(existing);
        return;
      }
      if (!bundled.hydrated) {
        // Fallback when bundled JSON pack is unavailable (e.g. stripped dev build)
        await buildAndStoreOfflineBank({
          academicYear: '2026-27',
          studentClassFilter: 'All',
          perChapterTarget: 100,
        }).catch(() => undefined);
        const seeded = await loadAllOfflineQuestions();
        setOfflineQuestions(seeded);
      }
    })();
  }, []);

  const loadUserData = useCallback(async (uid: string, adminFlag: boolean) => {
    const [att, mis, bm, cp, tr, sp, tm, dg, cq] = await Promise.all([
      listAttempts(uid).catch(() => []),
      listMistakes(uid).catch(() => []),
      listBookmarks(uid).catch(() => []),
      listChapterProgress(uid).catch(() => []),
      listTestResults(uid).catch(() => []),
      listStudyPlanTasks(uid).catch(() => []),
      listTutorMessages(uid).catch(() => []),
      listLayeredDiagrams(uid).catch(() => []),
      listCuratedQuestions(adminFlag).catch(() => []),
    ]);
    setAttempts(att);
    setMistakes(mis);
    setBookmarks(bm);
    setChapterProgress(cp);
    setTestResults(tr);
    setStudyTasks(sp);
    setTutorMessages(tm);
    setSavedDiagrams(dg);
    setCuratedQuestions(cq);
  }, []);

  // Auth listener (offline-first on native Android with optional Google cloud sync)
  useEffect(() => {
    const enterLocalMode = () => {
      const localProf = loadLocalProfile() || createDefaultLocalProfile(theme);
      saveLocalProfile(localProf);
      const localData = loadLocalState();
      setLocalModeEnabled(true);
      setIsLocalMode(true);
      setProfile(localProf);
      setTheme(localProf.theme);
      setAttempts(localData.attempts);
      setMistakes(localData.mistakes);
      setBookmarks(localData.bookmarks);
      setChapterProgress(localData.chapterProgress);
      setTestResults(localData.testResults);
      setStudyTasks(localData.studyTasks);
      setTutorMessages(localData.tutorMessages);
      setSavedDiagrams(localData.savedDiagrams);
      setAuthReady(true);
    };

    if (isLocalModeEnabled()) {
      enterLocalMode();
      return;
    }

    if (isNativeApp()) {
      let alreadyBootstrapped = false;
      try {
        alreadyBootstrapped = localStorage.getItem('dino_native_bootstrapped') === 'true';
        if (!alreadyBootstrapped) {
          localStorage.setItem('dino_native_bootstrapped', 'true');
        }
      } catch {
        // Ignore storage errors.
      }
      if (!alreadyBootstrapped && !auth.currentUser) {
        enterLocalMode();
        return;
      }
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFbUser(user);
      if (!user) {
        setProfile(null);
        setAuthReady(true);
        return;
      }

      try {
        let userProfile = await getUserProfile(user.uid);
        if (!userProfile) {
          const defaultProfile: Omit<UserProfile, 'createdAt' | 'updatedAt'> = {
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || 'Student',
            photoURL: user.photoURL || undefined,
            studentClass: '10',
            academicYear: '2026-27',
            preferredLanguage: 'en',
            selectedSubjects: ['math', 'science', 'sst', 'english', 'hindi', 'it'],
            dailyTargetMinutes: 60,
            examDate: '2027-02-15',
            onboardingCompleted: false,
            totalPoints: 0,
            streakDays: 0,
            theme,
          };
          await createUserProfile(defaultProfile);
          userProfile = { ...defaultProfile };
        }
        setProfile(userProfile);
        if (userProfile.theme) {
          setTheme(userProfile.theme);
        }
        await loadUserData(
          user.uid,
          Boolean(user.emailVerified && user.email === ADMIN_EMAIL)
        );
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to load profile.');
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadUserData]);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      if (isLocalMode) {
        setLocalModeEnabled(false);
        setIsLocalMode(false);
      }
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or blocked. Please try again.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleStartOffline = () => {
    setLocalModeEnabled(true);
    setIsLocalMode(true);
    const localProf = loadLocalProfile() || createDefaultLocalProfile(theme);
    saveLocalProfile(localProf);
    const localData = loadLocalState();
    setProfile(localProf);
    setAttempts(localData.attempts);
    setMistakes(localData.mistakes);
    setBookmarks(localData.bookmarks);
    setChapterProgress(localData.chapterProgress);
    setTestResults(localData.testResults);
    setStudyTasks(localData.studyTasks);
    setTutorMessages(localData.tutorMessages);
    setSavedDiagrams(localData.savedDiagrams);
    setAuthReady(true);
  };

  const handleSignOut = async () => {
    if (isLocalMode) {
      setLocalModeEnabled(false);
      setIsLocalMode(false);
      setProfile(null);
      setSection('home');
      return;
    }
    await signOut(auth);
    setProfile(null);
    setSection('home');
  };

  const handleSaveProfile = async (updates: Partial<UserProfile>) => {
    if (!profile) return;
    const next = { ...profile, ...updates };
    if (isLocalMode || !isOnline) {
      saveLocalProfile(next);
      setProfile(next);
      if (updates.theme) setTheme(updates.theme);
      return;
    }
    await updateUserProfile(profile.uid, updates);
    setProfile(next);
    if (updates.theme) {
      setTheme(updates.theme);
    }
  };

  const bumpStreakAndPoints = async (pointsDelta: number) => {
    if (!profile) return;
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    let nextStreak = profile.streakDays;
    if (profile.lastStudyDate === today) {
      nextStreak = Math.max(1, profile.streakDays);
    } else if (profile.lastStudyDate === yesterday) {
      nextStreak = profile.streakDays + 1;
    } else {
      nextStreak = 1;
    }
    const nextPoints = profile.totalPoints + pointsDelta;
    if (isLocalMode || !isOnline) {
      setProfile((prev) => {
        if (!prev) return null;
        const updated = { ...prev, totalPoints: nextPoints, streakDays: nextStreak, lastStudyDate: today };
        saveLocalProfile(updated);
        return updated;
      });
      return;
    }
    await updateUserProfile(profile.uid, {
      totalPoints: nextPoints,
      streakDays: nextStreak,
      lastStudyDate: today,
    });
    setProfile((prev) =>
      prev
        ? { ...prev, totalPoints: nextPoints, streakDays: nextStreak, lastStudyDate: today }
        : null
    );
  };

  const handleNavigate = (next: NavSection, subjectId?: string, chapterId?: string) => {
    if (next !== section) {
      setNavHistory((prev) => [...prev.slice(-9), section]);
    }
    setSection(next);
    setNavContext({ subjectId, chapterId });
    setMobileMenuOpen(false);
  };

  const handleRecordAttempt = async (params: {
    question: QuestionItem;
    selectedAnswer: string;
    isCorrect: boolean;
    timeSpentSeconds: number;
  }) => {
    if (!profile) return;
    const { question, selectedAnswer, isCorrect, timeSpentSeconds } = params;

    if (isLocalMode || !isOnline) {
      const localAttempt: QuestionAttempt = {
        id: `att_local_${Date.now()}`,
        userId: profile.uid,
        questionId: question.id,
        subjectId: question.subjectId,
        chapterId: question.chapterId,
        academicYear: profile.academicYear,
        difficulty: question.difficulty,
        sourceType: question.sourceType,
        isCorrect,
        selectedAnswer,
        timeSpentSeconds,
      };
      setAttempts((prev) => {
        const next = [localAttempt, ...prev];
        saveLocalAttempts(next);
        return next;
      });

      const progId = `${profile.academicYear}_${question.subjectId}_${question.chapterId}`;
      setChapterProgress((prev) => {
        const existingProg = prev.find((p) => p.id === progId);
        const attempted = (existingProg?.questionsAttempted || 0) + 1;
        const correctCount = (existingProg?.questionsCorrect || 0) + (isCorrect ? 1 : 0);
        const notesRead = existingProg?.notesRead || false;
        const masteryPercent = Math.min(100, Math.round((notesRead ? 30 : 0) + (correctCount / attempted) * 70));
        const updatedProg: ChapterProgress = {
          id: progId,
          userId: profile.uid,
          academicYear: profile.academicYear,
          subjectId: question.subjectId,
          chapterId: question.chapterId,
          notesRead,
          questionsAttempted: attempted,
          questionsCorrect: correctCount,
          masteryPercent,
        };
        const next = [updatedProg, ...prev.filter((p) => p.id !== progId)];
        saveLocalChapterProgress(next);
        return next;
      });

      if (!isCorrect) {
        setMistakes((prev) => {
          const mId = `m_${question.id}`;
          const existingM = prev.find((m) => m.id === mId);
          const entry: MistakeEntry = existingM
            ? { ...existingM, failedAttempts: existingM.failedAttempts + 1, status: 'unresolved', userAnswer: selectedAnswer }
            : {
                id: mId,
                userId: profile.uid,
                questionId: question.id,
                subjectId: question.subjectId,
                chapterId: question.chapterId,
                topic: question.topic,
                academicYear: profile.academicYear,
                questionText: question.prompt,
                userAnswer: selectedAnswer,
                correctAnswer: question.correctAnswer,
                explanation: question.explanation,
                failedAttempts: 1,
                status: 'unresolved',
                bookmarked: false,
              };
          const next = [entry, ...prev.filter((m) => m.id !== mId)];
          saveLocalMistakes(next);
          return next;
        });
      }

      if (!isLocalMode && !isOnline) {
        setSyncQueue(
          enqueueSyncItem({
            type: 'attempt',
            payload: { question, selectedAnswer, isCorrect, timeSpentSeconds },
          })
        );
      }
      await bumpStreakAndPoints(isCorrect ? 10 : 2);
      return;
    }

    const attemptId = await recordQuestionAttempt(profile.uid, {
      questionId: question.id,
      subjectId: question.subjectId,
      chapterId: question.chapterId,
      academicYear: profile.academicYear,
      difficulty: question.difficulty,
      sourceType: question.sourceType,
      isCorrect,
      selectedAnswer,
      timeSpentSeconds,
    });

    setAttempts((prev) => [
      {
        id: attemptId,
        userId: profile.uid,
        questionId: question.id,
        subjectId: question.subjectId,
        chapterId: question.chapterId,
        academicYear: profile.academicYear,
        difficulty: question.difficulty,
        sourceType: question.sourceType,
        isCorrect,
        selectedAnswer,
        timeSpentSeconds,
      },
      ...prev,
    ]);

    const updatedProg = await upsertChapterProgress(profile.uid, {
      academicYear: profile.academicYear,
      subjectId: question.subjectId,
      chapterId: question.chapterId,
      incrementAttempted: 1,
      incrementCorrect: isCorrect ? 1 : 0,
    });
    setChapterProgress((prev) => {
      const rest = prev.filter((p) => p.id !== updatedProg.id);
      return [updatedProg, ...rest];
    });

    if (!isCorrect) {
      await upsertMistake(profile.uid, {
        questionId: question.id,
        subjectId: question.subjectId,
        chapterId: question.chapterId,
        topic: question.topic,
        academicYear: profile.academicYear,
        questionText: question.prompt,
        userAnswer: selectedAnswer,
        correctAnswer: question.correctAnswer,
        explanation: question.explanation,
      });
      setMistakes(await listMistakes(profile.uid));
    }

    await bumpStreakAndPoints(isCorrect ? 10 : 2);
  };

  const handleSyncPending = async () => {
    if (!profile || !isOnline || syncQueue.length === 0) return;
    for (const item of syncQueue) {
      if (item.type === 'attempt') {
        const p = item.payload as {
          question: QuestionItem;
          selectedAnswer: string;
          isCorrect: boolean;
          timeSpentSeconds: number;
        };
        await handleRecordAttempt(p);
      }
    }
    clearSyncQueue();
    setSyncQueue([]);
  };

  const handleGenerateStudyPlan = async () => {
    if (!profile) return;
    setPlanLoading(true);
    setPlanError(null);
    try {
      const subjects = getSubjectsForClass(profile.studentClass, profile.stream);
      const weak = chapterProgress
        .filter((p) => p.academicYear === profile.academicYear && p.masteryPercent < 70)
        .slice(0, 5)
        .map((p) => {
          const s = subjects.find((x) => x.id === p.subjectId);
          const c = s?.chapters.find((x) => x.id === p.chapterId);
          return {
            subjectId: p.subjectId,
            subjectName: s?.name || p.subjectId,
            chapterId: p.chapterId,
            chapterTitle: c?.title || p.chapterId,
            masteryPercent: p.masteryPercent,
          };
        });

      const today = new Date().toISOString().slice(0, 10);
      if (isLocalMode || !isOnline) {
        const localTasks: StudyPlanTask[] = subjects.slice(0, 3).map((s, idx) => {
          const ch = s.chapters[0];
          return {
            id: `sp_local_${Date.now()}_${idx}`,
            userId: profile.uid,
            academicYear: profile.academicYear,
            title: ch ? `Revise & practice ${ch.title}` : `Practice ${s.name}`,
            subjectId: s.id,
            chapterId: ch?.id,
            targetMinutes: Math.max(15, Math.floor(profile.dailyTargetMinutes / 3)),
            scheduledDate: today,
            completed: false,
            source: 'student',
          };
        });
        setStudyTasks((prev) => {
          const next = [...localTasks, ...prev];
          saveLocalStudyTasks(next);
          return next;
        });
        return;
      }

      const resp = await fetch('/api/ai/study-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentClass: profile.studentClass,
          academicYear: profile.academicYear,
          dailyTargetMinutes: profile.dailyTargetMinutes,
          examDate: profile.examDate,
          weakChapters: weak,
          subjects: subjects.map((s) => s.name),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not generate study plan.');

      const tasks = Array.isArray(data.tasks) ? data.tasks : [];
      for (const t of tasks) {
        await saveStudyPlanTask(profile.uid, {
          academicYear: profile.academicYear,
          title: String(t.title || 'Revision task'),
          subjectId: String(t.subjectId || 'math'),
          chapterId: t.chapterId ? String(t.chapterId) : undefined,
          targetMinutes: Number(t.targetMinutes) || 20,
          scheduledDate: today,
          completed: false,
          source: 'ai',
        });
      }
      setStudyTasks(await listStudyPlanTasks(profile.uid));
    } catch (err) {
      setPlanError(err instanceof Error ? err.message : 'Unable to create study plan.');
    } finally {
      setPlanLoading(false);
    }
  };

  const handleMapMistake = async (loc: MapLocation, pickedName: string) => {
    if (!profile) return;
    await upsertMistake(profile.uid, {
      questionId: `map_${loc.id}`,
      subjectId: 'sst',
      chapterId: loc.mapId === 'india' ? 'nationalism-in-india' : 'world-map',
      topic: loc.category,
      academicYear: profile.academicYear,
      questionText: loc.questionPrompt,
      userAnswer: pickedName,
      correctAnswer: `${loc.name} (${loc.stateOrRegion})`,
      explanation: loc.description,
    });
    setMistakes(await listMistakes(profile.uid));
  };

  const navItems: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'learn', label: 'Learn', icon: BookOpen },
    { id: 'practice', label: 'Practice', icon: Target },
    { id: 'tutor', label: 'Dino Tutor', icon: MessageSquare },
    { id: 'diagrams', label: 'Diagrams', icon: Layers },
    { id: 'tests', label: 'Tests', icon: ClipboardCheck },
    { id: 'maps', label: 'Maps', icon: Globe },
    { id: 'mistakes', label: 'Mistakes', icon: FileWarning },
    { id: 'progress', label: 'Progress', icon: BarChart3 },
    { id: 'profile', label: 'Profile', icon: UserIcon },
    ...(isAdmin ? [{ id: 'admin' as NavSection, label: 'Admin', icon: Shield }] : []),
  ];

  // Loading gate while Firebase Auth initializes
  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#0F1117]">
        <Loader2 className="w-6 h-6 animate-spin text-[#4F46E5]" />
      </div>
    );
  }

  // Public Homepage when signed out and not in offline local mode
  if ((!fbUser && !isLocalMode) || !profile) {
    return (
      <>
        <PublicLanding
          onSignIn={() => void handleSignIn()}
          onStartOffline={handleStartOffline}
          authLoading={authLoading}
          authError={authError}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        />
        <OfflineStatusBanner />
      </>
    );
  }

  // First-time onboarding flow
  if (!profile.onboardingCompleted) {
    return (
      <>
        <OnboardingFlow profile={profile} onComplete={handleSaveProfile} />
        <OfflineStatusBanner />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F8FC] dark:bg-[#0F1117] text-[#171923] dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-60 shrink-0 bg-white dark:bg-[#131620] border-r border-[#E7E9EF] dark:border-[#222736] sticky top-0 h-screen p-4">
        <div className="px-3 py-3 mb-4">
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className="text-base font-bold tracking-tight text-[#171923] dark:text-white cursor-pointer"
          >
            DINO SCHOLAR
          </button>
          <p className="text-xs text-[#737987] dark:text-slate-400 mt-0.5">
            Class {profile.studentClass} · {profile.academicYear}
          </p>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full h-10 px-3 rounded-lg flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#4F46E5]/10 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-300'
                    : 'text-[#737987] dark:text-slate-400 hover:bg-[#F7F8FC] dark:hover:bg-[#1B1F2E] hover:text-[#171923] dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="pt-4 mt-4 border-t border-[#E7E9EF] dark:border-[#222736] px-3 text-xs text-[#737987] dark:text-slate-400">
          Free CBSE Platform
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 h-14 px-4 bg-white dark:bg-[#131620] border-b border-[#E7E9EF] dark:border-[#222736] flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className="text-base font-bold tracking-tight text-[#171923] dark:text-white whitespace-nowrap"
          >
            DINO SCHOLAR
          </button>
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 rounded-lg text-[#171923] dark:text-slate-200 hover:bg-[#F7F8FC] dark:hover:bg-[#1B1F2E]"
          >
            <Menu className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-10 py-6 lg:py-8 pb-24 lg:pb-12 max-w-[1200px] w-full mx-auto">
          {section === 'home' && (
            <DashboardView
              profile={profile}
              attempts={attempts}
              mistakes={mistakes}
              chapterProgress={chapterProgress}
              testResults={testResults}
              studyTasks={studyTasks}
              onNavigate={handleNavigate}
              onGenerateStudyPlan={handleGenerateStudyPlan}
              onToggleTask={async (taskId, completed) => {
                if (!isLocalMode && isOnline) await toggleStudyPlanTask(profile.uid, taskId, completed);
                setStudyTasks((prev) => {
                  const next = prev.map((t) => (t.id === taskId ? { ...t, completed } : t));
                  if (isLocalMode || !isOnline) saveLocalStudyTasks(next);
                  return next;
                });
              }}
              onDeleteTask={async (taskId) => {
                if (!isLocalMode && isOnline) await deleteStudyPlanTask(profile.uid, taskId);
                setStudyTasks((prev) => {
                  const next = prev.filter((t) => t.id !== taskId);
                  if (isLocalMode || !isOnline) saveLocalStudyTasks(next);
                  return next;
                });
              }}
              planLoading={planLoading}
              planError={planError}
            />
          )}

          {section === 'learn' && (
            <LearnView
              profile={profile}
              initialSubjectId={navContext.subjectId}
              initialChapterId={navContext.chapterId}
              chapterProgress={chapterProgress}
              bookmarks={bookmarks}
              offlinePacks={offlinePacks}
              onMarkNotesRead={async (subjectId, chapterId, read) => {
                if (isLocalMode || !isOnline) {
                  const progId = `${profile.academicYear}_${subjectId}_${chapterId}`;
                  setChapterProgress((prev) => {
                    const existing = prev.find((p) => p.id === progId);
                    const attempted = existing?.questionsAttempted || 0;
                    const correct = existing?.questionsCorrect || 0;
                    const masteryPercent = Math.min(
                      100,
                      Math.round((read ? 30 : 0) + (attempted > 0 ? (correct / attempted) * 70 : 0))
                    );
                    const updated: ChapterProgress = {
                      id: progId,
                      userId: profile.uid,
                      academicYear: profile.academicYear,
                      subjectId,
                      chapterId,
                      notesRead: read,
                      questionsAttempted: attempted,
                      questionsCorrect: correct,
                      masteryPercent,
                    };
                    const next = [updated, ...prev.filter((p) => p.id !== progId)];
                    saveLocalChapterProgress(next);
                    return next;
                  });
                  if (read) await bumpStreakAndPoints(15);
                  return;
                }
                const updated = await upsertChapterProgress(profile.uid, {
                  academicYear: profile.academicYear,
                  subjectId,
                  chapterId,
                  notesRead: read,
                });
                setChapterProgress((prev) => {
                  const rest = prev.filter((p) => p.id !== updated.id);
                  return [updated, ...rest];
                });
                if (read) await bumpStreakAndPoints(15);
              }}
              onToggleBookmark={async (item) => {
                const exists = bookmarks.some(
                  (b) => b.itemType === item.itemType && b.itemId === item.itemId
                );
                if (isLocalMode || !isOnline) {
                  setBookmarks((prev) => {
                    const next = exists
                      ? prev.filter((b) => !(b.itemType === item.itemType && b.itemId === item.itemId))
                      : [
                          {
                            id: `bm_${item.itemType}_${item.itemId}`,
                            userId: profile.uid,
                            ...item,
                            academicYear: profile.academicYear,
                          },
                          ...prev,
                        ];
                    saveLocalBookmarks(next);
                    return next;
                  });
                  return;
                }
                await toggleBookmark(
                  profile.uid,
                  { ...item, academicYear: profile.academicYear },
                  exists
                );
                setBookmarks(await listBookmarks(profile.uid));
              }}
              onDownloadPack={(pack) => setOfflinePacks(saveOfflinePack(pack))}
              onRemovePack={(key) => setOfflinePacks(removeOfflinePack(key))}
              onStartPractice={(subjectId, chapterId) =>
                handleNavigate('practice', subjectId, chapterId)
              }
              onAskTutor={(subjectId, chapterId) =>
                handleNavigate('tutor', subjectId, chapterId)
              }
            />
          )}

          {section === 'practice' && (
            <PracticeView
              profile={profile}
              curatedQuestions={combinedQuestions}
              bookmarks={bookmarks}
              chapterProgress={chapterProgress}
              mistakes={mistakes}
              initialSubjectId={navContext.subjectId}
              initialChapterId={navContext.chapterId}
              onRecordAttempt={handleRecordAttempt}
              onRefreshOfflineBank={refreshOfflineBank}
              onToggleBookmark={async (q) => {
                const exists = bookmarks.some(
                  (b) => b.itemType === 'question' && b.itemId === q.id
                );
                if (isLocalMode || !isOnline) {
                  setBookmarks((prev) => {
                    const next = exists
                      ? prev.filter((b) => !(b.itemType === 'question' && b.itemId === q.id))
                      : [
                          {
                            id: `bm_question_${q.id}`,
                            userId: profile.uid,
                            itemType: 'question' as const,
                            itemId: q.id,
                            subjectId: q.subjectId,
                            chapterId: q.chapterId,
                            title: q.prompt.slice(0, 120),
                            snippet: q.explanation.slice(0, 200),
                            academicYear: profile.academicYear,
                          },
                          ...prev,
                        ];
                    saveLocalBookmarks(next);
                    return next;
                  });
                  return;
                }
                await toggleBookmark(
                  profile.uid,
                  {
                    itemType: 'question',
                    itemId: q.id,
                    subjectId: q.subjectId,
                    chapterId: q.chapterId,
                    title: q.prompt.slice(0, 120),
                    snippet: q.explanation.slice(0, 200),
                    academicYear: profile.academicYear,
                  },
                  exists
                );
                setBookmarks(await listBookmarks(profile.uid));
              }}
            />
          )}

          {section === 'tutor' && (
            <TutorView
              profile={profile}
              messages={tutorMessages}
              initialSubjectId={navContext.subjectId}
              initialChapterId={navContext.chapterId}
              onSaveMessage={async (msg) => {
                if (isLocalMode || !isOnline) {
                  const id = `tm_local_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
                  setTutorMessages((prev) => {
                    const next = [...prev, { id, userId: profile.uid, ...msg }];
                    saveLocalTutorMessages(next);
                    return next;
                  });
                  return;
                }
                const id = await saveTutorMessage(profile.uid, msg);
                setTutorMessages((prev) => [
                  ...prev,
                  { id, userId: profile.uid, ...msg },
                ]);
              }}
            />
          )}

          {section === 'diagrams' && (
            <LayeredDiagramsView
              profile={profile}
              savedDiagrams={savedDiagrams}
              onSaveDiagram={async (dg) => {
                if (isLocalMode || !isOnline) {
                  const id = dg.id || `dg_local_${Date.now()}`;
                  setSavedDiagrams((prev) => {
                    const next = [{ id, userId: profile.uid, ...dg }, ...prev.filter((d) => d.id !== id)];
                    saveLocalDiagrams(next);
                    return next;
                  });
                  return;
                }
                await saveLayeredDiagram(profile.uid, dg);
                setSavedDiagrams(await listLayeredDiagrams(profile.uid));
              }}
              onDeleteDiagram={async (id) => {
                if (!isLocalMode && isOnline) await deleteLayeredDiagram(profile.uid, id);
                setSavedDiagrams((prev) => {
                  const next = prev.filter((d) => d.id !== id);
                  if (isLocalMode || !isOnline) saveLocalDiagrams(next);
                  return next;
                });
              }}
            />
          )}

          {section === 'tests' && (
            <TestsView
              profile={profile}
              curatedQuestions={combinedQuestions}
              testResults={testResults}
              onSaveResult={async (result) => {
                if (isLocalMode || !isOnline) {
                  const id = `tr_local_${Date.now()}`;
                  setTestResults((prev) => {
                    const next = [{ id, userId: profile.uid, ...result }, ...prev];
                    saveLocalTestResults(next);
                    return next;
                  });
                  await bumpStreakAndPoints(25);
                  return;
                }
                const id = await saveTestResult(profile.uid, result);
                setTestResults((prev) => [{ id, userId: profile.uid, ...result }, ...prev]);
                await bumpStreakAndPoints(25);
              }}
            />
          )}

          {section === 'maps' && (
            <MapsView profile={profile} onMapMistake={handleMapMistake} />
          )}

          {section === 'mistakes' && (
            <MistakesView
              profile={profile}
              mistakes={mistakes}
              onUpdateMistake={async (mistakeId, updates) => {
                if (!isLocalMode && isOnline) await updateMistake(profile.uid, mistakeId, updates);
                setMistakes((prev) => {
                  const next = prev.map((m) => (m.id === mistakeId ? { ...m, ...updates } : m));
                  if (isLocalMode || !isOnline) saveLocalMistakes(next);
                  return next;
                });
              }}
            />
          )}

          {section === 'progress' && (
            <ProgressView
              profile={profile}
              attempts={attempts}
              chapterProgress={chapterProgress}
              testResults={testResults}
            />
          )}

          {section === 'profile' && (
            <ProfileView
              profile={profile}
              offlinePacks={offlinePacks}
              syncQueue={syncQueue}
              offlineBankCount={offlineQuestions.length}
              isLocalMode={isLocalMode}
              onRefreshOfflineBank={refreshOfflineBank}
              onSaveProfile={handleSaveProfile}
              onRemovePack={(key) => setOfflinePacks(removeOfflinePack(key))}
              onSyncPending={handleSyncPending}
              onSignOut={handleSignOut}
              onSignInCloud={handleSignIn}
            />
          )}

          {section === 'admin' && isAdmin && (
            <AdminView
              profile={profile}
              curatedQuestions={combinedQuestions}
              onRefreshQuestions={async () => {
                await refreshOfflineBank();
                if (!isLocalMode && isOnline) {
                  setCuratedQuestions(await listCuratedQuestions(true));
                }
              }}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation (5 compact items, <= 15% viewport height) */}
      <nav
        aria-label="Primary mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-white dark:bg-[#131620] border-t border-[#E7E9EF] dark:border-[#222736] grid grid-cols-5"
      >
        {(
          [
            { id: 'home', label: 'Home', icon: Home },
            { id: 'learn', label: 'Learn', icon: BookOpen },
            { id: 'practice', label: 'Practice', icon: Target },
            { id: 'tutor', label: 'Tutor', icon: MessageSquare },
            { id: 'progress', label: 'Progress', icon: BarChart3 },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                active
                  ? 'text-[#4F46E5] dark:text-indigo-400'
                  : 'text-[#737987] dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={1.75} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Mobile Drawer Menu for secondary sections */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] bg-white dark:bg-[#131620] h-full p-5 flex flex-col">
            <div className="flex items-center justify-between mb-6">
              <span className="text-base font-bold text-[#171923] dark:text-white">
                DINO SCHOLAR
              </span>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-[#737987]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-1 flex-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full h-11 px-3 rounded-lg flex items-center gap-3 text-sm font-medium ${
                      active
                        ? 'bg-[#4F46E5]/10 text-[#4F46E5] dark:text-indigo-300'
                        : 'text-[#171923] dark:text-slate-200'
                    }`}
                  >
                    <Icon className="w-4 h-4" strokeWidth={1.75} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <OfflineStatusBanner />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DinoScholarApp />
    </ErrorBoundary>
  );
}
