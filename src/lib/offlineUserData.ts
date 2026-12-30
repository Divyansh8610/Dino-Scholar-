import type {
  BookmarkItem,
  ChapterProgress,
  LayeredDiagram,
  MistakeEntry,
  QuestionAttempt,
  StudyPlanTask,
  TestResult,
  TutorMessage,
  UserProfile,
} from '../types';

const KEYS = {
  mode: 'dino_local_mode_v1',
  profile: 'dino_local_profile_v1',
  attempts: 'dino_local_attempts_v1',
  mistakes: 'dino_local_mistakes_v1',
  bookmarks: 'dino_local_bookmarks_v1',
  progress: 'dino_local_progress_v1',
  tests: 'dino_local_tests_v1',
  plans: 'dino_local_plans_v1',
  tutor: 'dino_local_tutor_v1',
  diagrams: 'dino_local_diagrams_v1',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // quota fallback
  }
}

export function isLocalModeEnabled(): boolean {
  try {
    return localStorage.getItem(KEYS.mode) === 'true';
  } catch {
    return false;
  }
}

export function setLocalModeEnabled(enabled: boolean): void {
  try {
    if (enabled) {
      localStorage.setItem(KEYS.mode, 'true');
    } else {
      localStorage.removeItem(KEYS.mode);
    }
  } catch {
    // ignore
  }
}

export function createDefaultLocalProfile(theme: 'light' | 'dark' = 'light'): UserProfile {
  return {
    uid: 'local_offline_student',
    email: 'offline@local.device',
    displayName: 'Offline Scholar',
    studentClass: '10',
    academicYear: '2026-27',
    preferredLanguage: 'en',
    selectedSubjects: ['math', 'science', 'sst', 'english', 'hindi', 'it'],
    dailyTargetMinutes: 60,
    examDate: '2027-02-15',
    onboardingCompleted: true,
    totalPoints: 0,
    streakDays: 1,
    lastStudyDate: new Date().toISOString().slice(0, 10),
    theme,
  };
}

export function loadLocalProfile(): UserProfile | null {
  return readJson<UserProfile | null>(KEYS.profile, null);
}

export function saveLocalProfile(profile: UserProfile): void {
  writeJson(KEYS.profile, profile);
}

export function loadLocalState() {
  return {
    attempts: readJson<QuestionAttempt[]>(KEYS.attempts, []),
    mistakes: readJson<MistakeEntry[]>(KEYS.mistakes, []),
    bookmarks: readJson<BookmarkItem[]>(KEYS.bookmarks, []),
    chapterProgress: readJson<ChapterProgress[]>(KEYS.progress, []),
    testResults: readJson<TestResult[]>(KEYS.tests, []),
    studyTasks: readJson<StudyPlanTask[]>(KEYS.plans, []),
    tutorMessages: readJson<TutorMessage[]>(KEYS.tutor, []),
    savedDiagrams: readJson<LayeredDiagram[]>(KEYS.diagrams, []),
  };
}

export function saveLocalAttempts(items: QuestionAttempt[]): void {
  writeJson(KEYS.attempts, items.slice(0, 300));
}

export function saveLocalMistakes(items: MistakeEntry[]): void {
  writeJson(KEYS.mistakes, items.slice(0, 200));
}

export function saveLocalBookmarks(items: BookmarkItem[]): void {
  writeJson(KEYS.bookmarks, items.slice(0, 200));
}

export function saveLocalChapterProgress(items: ChapterProgress[]): void {
  writeJson(KEYS.progress, items.slice(0, 200));
}

export function saveLocalTestResults(items: TestResult[]): void {
  writeJson(KEYS.tests, items.slice(0, 100));
}

export function saveLocalStudyTasks(items: StudyPlanTask[]): void {
  writeJson(KEYS.plans, items.slice(0, 100));
}

export function saveLocalTutorMessages(items: TutorMessage[]): void {
  writeJson(KEYS.tutor, items.slice(-100));
}

export function saveLocalDiagrams(items: LayeredDiagram[]): void {
  writeJson(KEYS.diagrams, items.slice(0, 30));
}
