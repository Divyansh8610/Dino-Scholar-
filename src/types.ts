export type StudentClass = '9' | '10' | '11' | '12';
export type StreamType = 'Science' | 'Commerce' | 'Humanities';
export type AcademicYear = '2026-27' | '2027-28';
export type PreferredLanguage = 'en' | 'hi' | 'hinglish';
export type ThemeMode = 'light' | 'dark';

export type DifficultyLevel =
  | 'Very Easy'
  | 'Easy'
  | 'Moderate'
  | 'Medium'
  | 'Hard'
  | 'Very Hard'
  | 'Board Level'
  | 'Advanced';

export type DifficultyNumber = 1 | 2 | 3 | 4 | 5;

export type QuestionFormat =
  | 'MCQ'
  | 'Multiple-Select MCQ'
  | 'Assertion and Reason'
  | 'True or False'
  | 'Very Short Answer'
  | 'Short Answer'
  | 'Long Answer'
  | 'Case-Based'
  | 'Competency-Based'
  | 'HOTS'
  | 'Numerical'
  | 'Diagram-Based'
  | 'Map-Based'
  | 'Source-Based'
  | 'Language / Extract-Based'
  | 'Practical / Experimental'
  | 'Programming / SQL'
  | 'Accountancy / Economics';

export type QuestionSourceType =
  | 'PYQ'
  | 'BOARD_PAPER'
  | 'SAMPLE_PAPER'
  | 'CBSE_OFFICIAL'
  | 'NCERT'
  | 'NCERT_EXEMPLAR'
  | 'REFERENCE_BOOK'
  | 'TEACHER_CREATED'
  | 'AI_GENERATED'
  | 'AI_ADAPTED'
  | 'COMPETENCY_BASED'
  | 'PRACTICE_SET'
  | 'CUSTOM'
  | 'UNKNOWN'
  // Legacy display labels retained for backwards compatibility
  | 'NCERT Practice'
  | 'Concept Drill'
  | 'CBSE Curated'
  | 'AI-Generated Original';

export type VerificationStatus =
  | 'draft'
  | 'ai_generated'
  | 'pending'
  | 'reviewed'
  | 'verified'
  | 'approved'
  | 'rejected'
  | 'archived';

export type SyllabusStatus = 'current' | 'out_of_syllabus' | 'upcoming';

export type PracticeMode =
  | 'learn'
  | 'normal'
  | 'exam'
  | 'pyq'
  | 'sample_paper'
  | 'challenge'
  | 'hots'
  | 'weak_topic'
  | 'mixed'
  | 'custom';

export type NavSection =
  | 'home'
  | 'learn'
  | 'practice'
  | 'tutor'
  | 'diagrams'
  | 'tests'
  | 'maps'
  | 'progress'
  | 'mistakes'
  | 'profile'
  | 'admin';

export type DinoMood =
  | 'idle'
  | 'welcome'
  | 'celebrate'
  | 'encourage'
  | 'studying'
  | 'talking'
  | 'thinking'
  | 'break';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  studentClass: StudentClass;
  stream?: StreamType;
  academicYear: AcademicYear;
  preferredLanguage: PreferredLanguage;
  selectedSubjects: string[];
  dailyTargetMinutes: number;
  examDate?: string;
  onboardingCompleted: boolean;
  totalPoints: number;
  streakDays: number;
  lastStudyDate?: string;
  theme: ThemeMode;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChapterDefinition {
  id: string;
  number: string;
  title: string;
  strand?: string;
  topics?: string[];
  weightageNote: string;
  estimatedMinutes: number;
  summary: string;
  keyPoints: string[];
  formulasOrDates?: string[];
  example?: {
    question: string;
    solution: string;
  };
  academicYears: AcademicYear[];
  syllabusStatus?: SyllabusStatus;
  targetQuestionCount?: number;
}

export interface SubjectDefinition {
  id: string;
  name: string;
  shortName: string;
  code?: string;
  studentClass: StudentClass;
  stream?: StreamType;
  thumbnail: string;
  description: string;
  books?: string[];
  chapters: ChapterDefinition[];
}

export interface QuestionItem {
  id: string;
  studentClass: StudentClass;
  stream?: StreamType | null;
  academicYear: AcademicYear;
  subjectId: string;
  subject: string;
  chapterId: string;
  chapter: string;
  topic: string;
  subtopic?: string;
  format: QuestionFormat;
  difficulty: DifficultyLevel;
  difficultyLevel?: DifficultyNumber;
  difficultyReason?: string;
  cognitiveSkill?: string;
  marks?: number;
  estimatedTimeSeconds?: number;
  sourceType: QuestionSourceType;
  sourceTitle?: string;
  sourcePublisher?: string;
  sourceYear?: number | null;
  paperCode?: string | null;
  questionNumber?: string | null;
  sourceReference?: string | null;
  verificationStatus?: VerificationStatus;
  syllabusStatus?: SyllabusStatus;
  prompt: string;
  passage?: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  solutionSteps?: string[];
  commonMistake?: string;
  learningTip?: string;
  tags?: string[];
  isActive?: boolean;
  createdBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface QuestionAttempt {
  id?: string;
  userId: string;
  questionId: string;
  subjectId: string;
  chapterId: string;
  academicYear: AcademicYear;
  difficulty: DifficultyLevel;
  sourceType?: string;
  isCorrect: boolean;
  selectedAnswer?: string;
  timeSpentSeconds: number;
  createdAt?: unknown;
}

export interface MistakeEntry {
  id: string;
  userId: string;
  questionId: string;
  subjectId: string;
  chapterId: string;
  topic?: string;
  academicYear: AcademicYear;
  questionText: string;
  userAnswer?: string;
  correctAnswer: string;
  explanation?: string;
  failedAttempts: number;
  status: 'unresolved' | 'resolved';
  bookmarked: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BookmarkItem {
  id: string;
  userId: string;
  itemType: 'question' | 'chapter' | 'note';
  itemId: string;
  subjectId: string;
  chapterId?: string;
  title: string;
  snippet?: string;
  academicYear: AcademicYear;
  createdAt?: unknown;
}

export interface TestResult {
  id: string;
  userId: string;
  testId: string;
  testTitle: string;
  testType?: string;
  subjectId: string;
  chapterId?: string;
  academicYear: AcademicYear;
  totalMarks: number;
  scoredMarks: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  accuracyPercent: number;
  timeSpentSeconds: number;
  createdAt?: unknown;
}

export interface ChapterProgress {
  id: string;
  userId: string;
  academicYear: AcademicYear;
  subjectId: string;
  chapterId: string;
  notesRead: boolean;
  questionsAttempted: number;
  questionsCorrect: number;
  masteryPercent: number;
  updatedAt?: unknown;
}

export interface StudyPlanTask {
  id: string;
  userId: string;
  academicYear: AcademicYear;
  title: string;
  subjectId: string;
  chapterId?: string;
  targetMinutes: number;
  scheduledDate: string;
  completed: boolean;
  source: 'ai' | 'student';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TutorMessage {
  id: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  language: PreferredLanguage;
  subjectId?: string;
  chapterId?: string;
  academicYear: AcademicYear;
  reaction?: string;
  followUps?: string[];
  conceptTag?: string;
  createdAt?: unknown;
}

export interface LayeredDiagram {
  id: string;
  userId: string;
  title: string;
  prompt: string;
  subjectId: string;
  svgMarkup: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MapLocation {
  id: string;
  mapId: 'india' | 'world';
  name: string;
  category:
    | 'History'
    | 'Dam'
    | 'Power Plant'
    | 'Iron & Steel'
    | 'Port'
    | 'Software Park'
    | 'Airport'
    | 'World Landmark';
  stateOrRegion: string;
  xPercent: number;
  yPercent: number;
  academicYears: AcademicYear[];
  description: string;
  questionPrompt: string;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetPath: string;
  summary: string;
  createdAt?: unknown;
}

export interface OfflinePack {
  key: string;
  subjectId: string;
  chapterId: string;
  chapterTitle: string;
  academicYear: AcademicYear;
  downloadedAt: string;
  summary: string;
  keyPoints: string[];
  formulasOrDates?: string[];
  questions: QuestionItem[];
}

export interface PendingSyncItem {
  id: string;
  type: 'attempt' | 'mistake' | 'progress' | 'bookmark';
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface BatchGenerationStats {
  requested: number;
  generated: number;
  saved: number;
  duplicates: number;
  rejected: number;
  running: boolean;
  statusText: string;
}
