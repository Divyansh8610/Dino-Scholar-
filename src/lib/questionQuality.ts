import type { DifficultyNumber, QuestionItem, QuestionSourceType } from '../types';

export const CHAPTER_QUESTION_TARGET = 2000;

export const DIFFICULTY_META: Record<
  DifficultyNumber,
  { label: string; description: string; targetShare: number; defaultSeconds: number }
> = {
  1: { label: 'Very Easy', description: 'Basic recall and direct knowledge', targetShare: 10, defaultSeconds: 30 },
  2: { label: 'Easy', description: 'Basic understanding and application', targetShare: 20, defaultSeconds: 45 },
  3: { label: 'Moderate', description: 'Standard school and exam level', targetShare: 35, defaultSeconds: 60 },
  4: { label: 'Hard', description: 'Complex application and reasoning', targetShare: 25, defaultSeconds: 90 },
  5: { label: 'Very Hard', description: 'Advanced HOTS and multi-step problems', targetShare: 10, defaultSeconds: 120 },
};

export const SOURCE_META: Record<
  string,
  { shortLabel: string; fullLabel: string; official: boolean; toneClass: string }
> = {
  PYQ: {
    shortLabel: 'PYQ',
    fullLabel: 'Verified Previous Year Question',
    official: true,
    toneClass: 'text-[#16865B] border-[#16865B]/30 bg-emerald-50/70 dark:bg-emerald-950/30 dark:text-emerald-300',
  },
  BOARD_PAPER: {
    shortLabel: 'Board Paper',
    fullLabel: 'Official Board Examination Paper',
    official: true,
    toneClass: 'text-[#16865B] border-[#16865B]/30 bg-emerald-50/70 dark:bg-emerald-950/30 dark:text-emerald-300',
  },
  SAMPLE_PAPER: {
    shortLabel: 'Sample Paper',
    fullLabel: 'Official CBSE Sample Paper',
    official: true,
    toneClass: 'text-[#4F46E5] border-[#4F46E5]/30 bg-indigo-50/70 dark:bg-indigo-950/30 dark:text-indigo-300',
  },
  CBSE_OFFICIAL: {
    shortLabel: 'CBSE Official',
    fullLabel: 'Official CBSE Material',
    official: true,
    toneClass: 'text-[#4F46E5] border-[#4F46E5]/30 bg-indigo-50/70 dark:bg-indigo-950/30 dark:text-indigo-300',
  },
  NCERT: {
    shortLabel: 'NCERT',
    fullLabel: 'NCERT Textbook Practice',
    official: true,
    toneClass: 'text-[#4F46E5] border-[#4F46E5]/30 bg-indigo-50/70 dark:bg-indigo-950/30 dark:text-indigo-300',
  },
  'NCERT Practice': {
    shortLabel: 'NCERT Practice',
    fullLabel: 'NCERT-Aligned Concept Practice',
    official: false,
    toneClass: 'text-[#4F46E5] border-[#4F46E5]/30 bg-indigo-50/70 dark:bg-indigo-950/30 dark:text-indigo-300',
  },
  NCERT_EXEMPLAR: {
    shortLabel: 'NCERT Exemplar',
    fullLabel: 'NCERT Exemplar Problem',
    official: true,
    toneClass: 'text-[#4F46E5] border-[#4F46E5]/30 bg-indigo-50/70 dark:bg-indigo-950/30 dark:text-indigo-300',
  },
  'Concept Drill': {
    shortLabel: 'Concept Drill',
    fullLabel: 'Independently Authored Concept Drill',
    official: false,
    toneClass: 'text-[#737987] border-[#E7E9EF] bg-[#F7F8FC] dark:bg-[#1E2230] dark:border-[#2A3042] dark:text-slate-300',
  },
  'CBSE Curated': {
    shortLabel: 'Curated',
    fullLabel: 'Admin-Curated Practice Question',
    official: false,
    toneClass: 'text-[#4F46E5] border-[#4F46E5]/30 bg-indigo-50/70 dark:bg-indigo-950/30 dark:text-indigo-300',
  },
  TEACHER_CREATED: {
    shortLabel: 'Teacher Created',
    fullLabel: 'Teacher-Authored Question',
    official: false,
    toneClass: 'text-[#737987] border-[#E7E9EF] bg-[#F7F8FC] dark:bg-[#1E2230] dark:border-[#2A3042] dark:text-slate-300',
  },
  COMPETENCY_BASED: {
    shortLabel: 'Competency',
    fullLabel: 'Competency-Based Original Question',
    official: false,
    toneClass: 'text-[#D58A20] border-[#D58A20]/30 bg-amber-50/70 dark:bg-amber-950/30 dark:text-amber-300',
  },
  REFERENCE_BOOK: {
    shortLabel: 'Reference Book',
    fullLabel: 'Documented Reference Book',
    official: false,
    toneClass: 'text-[#737987] border-[#E7E9EF] bg-[#F7F8FC] dark:bg-[#1E2230] dark:border-[#2A3042] dark:text-slate-300',
  },
  PRACTICE_SET: {
    shortLabel: 'Practice Set',
    fullLabel: 'Structured Practice Set',
    official: false,
    toneClass: 'text-[#737987] border-[#E7E9EF] bg-[#F7F8FC] dark:bg-[#1E2230] dark:border-[#2A3042] dark:text-slate-300',
  },
  AI_GENERATED: {
    shortLabel: 'AI Generated',
    fullLabel: 'Original AI-Generated Question (Never an official PYQ)',
    official: false,
    toneClass: 'text-[#D58A20] border-[#D58A20]/30 bg-amber-50/70 dark:bg-amber-950/30 dark:text-amber-300',
  },
  'AI-Generated Original': {
    shortLabel: 'AI Generated',
    fullLabel: 'Original AI-Generated Question (Never an official PYQ)',
    official: false,
    toneClass: 'text-[#D58A20] border-[#D58A20]/30 bg-amber-50/70 dark:bg-amber-950/30 dark:text-amber-300',
  },
  AI_ADAPTED: {
    shortLabel: 'AI Adapted',
    fullLabel: 'AI-Adapted Educational Question',
    official: false,
    toneClass: 'text-[#D58A20] border-[#D58A20]/30 bg-amber-50/70 dark:bg-amber-950/30 dark:text-amber-300',
  },
  CUSTOM: {
    shortLabel: 'Custom',
    fullLabel: 'Custom Source',
    official: false,
    toneClass: 'text-[#737987] border-[#E7E9EF] bg-[#F7F8FC] dark:bg-[#1E2230] dark:border-[#2A3042] dark:text-slate-300',
  },
  UNKNOWN: {
    shortLabel: 'Unverified Source',
    fullLabel: 'Source origin not yet verified',
    official: false,
    toneClass: 'text-[#D94848] border-[#D94848]/30 bg-red-50/70 dark:bg-red-950/30 dark:text-red-300',
  },
};

export function getSourceMeta(sourceType: string) {
  return SOURCE_META[sourceType] || SOURCE_META.UNKNOWN;
}

export function normalizeSourceType(sourceType: QuestionSourceType): string {
  if (sourceType === 'AI-Generated Original') return 'AI_GENERATED';
  return sourceType;
}

export function difficultyLabelToNumber(label: string): DifficultyNumber {
  switch (label) {
    case 'Very Easy':
      return 1;
    case 'Easy':
      return 2;
    case 'Moderate':
    case 'Medium':
      return 3;
    case 'Hard':
    case 'Board Level':
      return 4;
    case 'Very Hard':
    case 'Advanced':
      return 5;
    default:
      return 3;
  }
}

/** Normalize prompt text for exact and near-duplicate detection. */
export function normalizeQuestionText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Token-level Jaccard similarity (0 to 1) used for near-duplicate checking. */
export function tokenJaccardSimilarity(a: string, b: string): number {
  const stopWords = new Set(['the', 'is', 'are', 'of', 'in', 'to', 'a', 'an', 'for', 'and', 'or', 'on', 'with', 'which', 'what', 'following']);
  const tokensA = new Set(
    normalizeQuestionText(a)
      .split(' ')
      .filter((t) => t.length > 2 && !stopWords.has(t))
  );
  const tokensB = new Set(
    normalizeQuestionText(b)
      .split(' ')
      .filter((t) => t.length > 2 && !stopWords.has(t))
  );
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let intersection = 0;
  tokensA.forEach((tok) => {
    if (tokensB.has(tok)) intersection += 1;
  });
  const union = tokensA.size + tokensB.size - intersection;
  return union > 0 ? intersection / union : 0;
}

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  reason?: 'exact' | 'near_duplicate';
  matchedId?: string;
  similarity: number;
}

export function detectDuplicateQuestion(
  candidatePrompt: string,
  existing: Pick<QuestionItem, 'id' | 'prompt'>[],
  threshold = 0.82
): DuplicateCheckResult {
  const normCandidate = normalizeQuestionText(candidatePrompt);
  if (!normCandidate) {
    return { isDuplicate: false, similarity: 0 };
  }
  for (const item of existing) {
    const normExisting = normalizeQuestionText(item.prompt);
    if (normCandidate === normExisting) {
      return {
        isDuplicate: true,
        reason: 'exact',
        matchedId: item.id,
        similarity: 1,
      };
    }
    const sim = tokenJaccardSimilarity(candidatePrompt, item.prompt);
    if (sim >= threshold) {
      return {
        isDuplicate: true,
        reason: 'near_duplicate',
        matchedId: item.id,
        similarity: Number(sim.toFixed(2)),
      };
    }
  }
  return { isDuplicate: false, similarity: 0 };
}

export function validateQuestionRecord(q: Partial<QuestionItem>): {
  valid: boolean;
  issues: string[];
} {
  const issues: string[] = [];
  if (!q.prompt || q.prompt.trim().length < 10) {
    issues.push('Question text is too short.');
  }
  if (!q.correctAnswer || !q.correctAnswer.trim()) {
    issues.push('Missing correct answer.');
  }
  if (!q.explanation || q.explanation.trim().length < 8) {
    issues.push('Missing detailed explanation.');
  }
  if (!q.subjectId || !q.chapterId) {
    issues.push('Missing subject or chapter mapping.');
  }
  if (!q.sourceType) {
    issues.push('Missing source identity.');
  }
  if (
    (q.format === 'MCQ' || q.format === 'Assertion and Reason') &&
    (!Array.isArray(q.options) || q.options.length < 4)
  ) {
    issues.push('MCQ / Assertion-Reason requires at least 4 options.');
  }
  // Never permit an AI-generated question to claim official PYQ status
  if (
    (q.sourceType === 'PYQ' || q.sourceType === 'BOARD_PAPER') &&
    q.sourceTitle?.toLowerCase().includes('ai')
  ) {
    issues.push('AI-generated questions cannot be labeled as official PYQs.');
  }
  return { valid: issues.length === 0, issues };
}

export function countQualifyingQuestions(
  questions: QuestionItem[],
  filter: {
    studentClass?: string;
    academicYear?: string;
    subjectId?: string;
    chapterId?: string;
  }
): number {
  const qualifyingStatuses = new Set(['verified', 'approved', 'reviewed']);
  return questions.filter((q) => {
    if (filter.studentClass && q.studentClass !== filter.studentClass) return false;
    if (filter.academicYear && q.academicYear !== filter.academicYear) return false;
    if (filter.subjectId && q.subjectId !== filter.subjectId) return false;
    if (filter.chapterId && q.chapterId !== filter.chapterId) return false;
    if (q.verificationStatus && !qualifyingStatuses.has(q.verificationStatus)) return false;
    return true;
  }).length;
}
