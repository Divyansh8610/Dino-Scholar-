import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  Database,
  Flag,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { BASE_QUESTION_BANK, getSubjectsForClass } from '../../data/cbseCurriculum';
import { saveOfflineQuestions } from '../../lib/offlineBankDb';
import { generateOfflineQuestionsForChapter } from '../../lib/offlineQuestionGenerator';
import {
  CHAPTER_QUESTION_TARGET,
  DIFFICULTY_META,
  countQualifyingQuestions,
  detectDuplicateQuestion,
  difficultyLabelToNumber,
} from '../../lib/questionQuality';
import type {
  BookmarkItem,
  ChapterProgress,
  DifficultyLevel,
  DinoMood,
  MistakeEntry,
  PracticeMode,
  QuestionFormat,
  QuestionItem,
  UserProfile,
} from '../../types';
import { Button } from '../ui/Button';
import { DinoMascot } from '../ui/DinoMascot';
import { SourceBadge } from '../ui/SourceBadge';

interface PracticeViewProps {
  profile: UserProfile;
  curatedQuestions: QuestionItem[];
  bookmarks: BookmarkItem[];
  chapterProgress?: ChapterProgress[];
  mistakes?: MistakeEntry[];
  initialSubjectId?: string;
  initialChapterId?: string;
  onRecordAttempt: (params: {
    question: QuestionItem;
    selectedAnswer: string;
    isCorrect: boolean;
    timeSpentSeconds: number;
  }) => Promise<void>;
  onToggleBookmark: (q: QuestionItem) => Promise<void>;
  onRefreshOfflineBank?: () => Promise<void>;
}

const PRACTICE_MODES: Array<{ id: PracticeMode; label: string; hint: string }> = [
  { id: 'normal', label: 'Normal', hint: 'Instant feedback after each question' },
  { id: 'learn', label: 'Learn', hint: 'Guided steps & learning tips emphasized' },
  { id: 'exam', label: 'Exam', hint: 'Hides answers until you submit the exam' },
  { id: 'pyq', label: 'PYQ Only', hint: 'Verified previous-year & board papers only' },
  { id: 'sample_paper', label: 'Sample Paper', hint: 'Official sample paper questions only' },
  { id: 'challenge', label: 'Challenge', hint: 'Hard & Very Hard questions' },
  { id: 'hots', label: 'HOTS', hint: 'Higher-order thinking & analytical items' },
  { id: 'weak_topic', label: 'Weak Topics', hint: 'Targets low-mastery & mistake chapters' },
  { id: 'mixed', label: 'Mixed', hint: 'Cross-chapter practice across subject' },
  { id: 'custom', label: 'Custom', hint: 'Full control over format, difficulty & source' },
];

const DIFFICULTY_OPTIONS: Array<DifficultyLevel | 'All'> = [
  'All',
  'Very Easy',
  'Easy',
  'Moderate',
  'Hard',
  'Very Hard',
];

const FORMAT_OPTIONS: Array<QuestionFormat | 'All'> = [
  'All',
  'MCQ',
  'Multiple-Select MCQ',
  'Assertion and Reason',
  'True or False',
  'Very Short Answer',
  'Short Answer',
  'Long Answer',
  'Case-Based',
  'Competency-Based',
  'HOTS',
  'Numerical',
  'Diagram-Based',
  'Map-Based',
  'Source-Based',
  'Language / Extract-Based',
  'Practical / Experimental',
  'Programming / SQL',
  'Accountancy / Economics',
];

const SOURCE_FILTER_OPTIONS = [
  { id: 'All', label: 'All Sources' },
  { id: 'NCERT', label: 'NCERT' },
  { id: 'PYQ', label: 'PYQ / Board' },
  { id: 'SAMPLE_PAPER', label: 'Sample Paper' },
  { id: 'PRACTICE_SET', label: 'Practice Set' },
  { id: 'AI_GENERATED', label: 'AI Generated' },
];

const AI_BATCH_SIZES = [1, 3, 5, 10] as const;

export const PracticeView: React.FC<PracticeViewProps> = ({
  profile,
  curatedQuestions,
  bookmarks,
  chapterProgress = [],
  mistakes = [],
  initialSubjectId,
  initialChapterId,
  onRecordAttempt,
  onToggleBookmark,
  onRefreshOfflineBank,
}) => {
  const subjects = useMemo(
    () => getSubjectsForClass(profile.studentClass, profile.stream),
    [profile.studentClass, profile.stream]
  );

  const [subjectId, setSubjectId] = useState(initialSubjectId || subjects[0]?.id || 'math');
  const currentSubject = subjects.find((s) => s.id === subjectId) || subjects[0];
  const [chapterId, setChapterId] = useState(
    initialChapterId || currentSubject?.chapters[0]?.id || ''
  );
  const currentChapter =
    currentSubject?.chapters.find((c) => c.id === chapterId) || currentSubject?.chapters[0];

  const [mode, setMode] = useState<PracticeMode>('normal');
  const [topicFilter, setTopicFilter] = useState<string>('All');
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyLevel | 'All'>('All');
  const [formatFilter, setFormatFilter] = useState<QuestionFormat | 'All'>('All');
  const [sourceFilter, setSourceFilter] = useState<string>('All');

  // AI generator configuration
  const [genFormat, setGenFormat] = useState<QuestionFormat>('MCQ');
  const [genDifficulty, setGenDifficulty] = useState<DifficultyLevel>('Moderate');
  const [genCount, setGenCount] = useState<(typeof AI_BATCH_SIZES)[number]>(3);
  const [generatedQuestions, setGeneratedQuestions] = useState<QuestionItem[]>([]);
  const [generating, setGenerating] = useState(false);
  const [genStatus, setGenStatus] = useState<string | null>(null);
  const [genError, setGenError] = useState<string | null>(null);

  // Active question & Exam mode state
  const [index, setIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState('');
  const [multiSelected, setMultiSelected] = useState<string[]>([]);
  const [textAnswer, setTextAnswer] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [questionStart, setQuestionStart] = useState<number>(Date.now());
  const [streak, setStreak] = useState(0);
  const [dinoMood, setDinoMood] = useState<DinoMood>('idle');
  const [submitting, setSubmitting] = useState(false);

  // Exam mode draft answers map (questionId -> answer)
  const [examAnswers, setExamAnswers] = useState<Record<string, string>>({});
  const [examSubmitted, setExamSubmitted] = useState(false);

  const weakChapterIds = useMemo(() => {
    const ids = new Set<string>();
    chapterProgress.forEach((p) => {
      if (p.academicYear === profile.academicYear && p.masteryPercent < 70) {
        ids.add(p.chapterId);
      }
    });
    mistakes.forEach((m) => {
      if (m.status === 'unresolved') ids.add(m.chapterId);
    });
    return ids;
  }, [chapterProgress, mistakes, profile.academicYear]);

  // All verified/approved records for honest chapter coverage tracking
  const allCombinedBank = useMemo(() => {
    const curatedVerified = curatedQuestions.filter(
      (q) =>
        q.verificationStatus === 'verified' ||
        q.verificationStatus === 'approved' ||
        q.verificationStatus === 'reviewed'
    );
    return [...curatedVerified, ...BASE_QUESTION_BANK];
  }, [curatedQuestions]);

  const chapterActualCount = useMemo(() => {
    if (!currentSubject || !currentChapter) return 0;
    return countQualifyingQuestions(allCombinedBank, {
      studentClass: profile.studentClass,
      subjectId: currentSubject.id,
      chapterId: currentChapter.id,
    });
  }, [allCombinedBank, profile.studentClass, currentSubject, currentChapter]);

  const chapterRemaining = Math.max(0, CHAPTER_QUESTION_TARGET - chapterActualCount);
  const chapterProgressPct = Math.min(100, (chapterActualCount / CHAPTER_QUESTION_TARGET) * 100);

  const availableTopics = useMemo(() => {
    const set = new Set<string>(currentChapter?.topics || []);
    allCombinedBank.forEach((q) => {
      if (q.subjectId === currentSubject?.id && q.chapterId === currentChapter?.id && q.topic) {
        set.add(q.topic);
      }
    });
    return ['All', ...Array.from(set)];
  }, [allCombinedBank, currentSubject, currentChapter]);

  // Filtered question pool respecting active practice mode & filters
  const pool = useMemo(() => {
    if (!currentSubject) return [];

    // Candidate questions: include generated session items unless strict official PYQ / Sample Paper mode
    const includeGenerated = mode !== 'pyq' && mode !== 'sample_paper';
    const basePool = [
      ...(includeGenerated ? generatedQuestions : []),
      ...allCombinedBank,
    ];

    let items = basePool.filter((q) => {
      if (q.subjectId !== currentSubject.id) return false;
      if (mode !== 'mixed' && mode !== 'weak_topic' && currentChapter && q.chapterId !== currentChapter.id) {
        return false;
      }
      if (mode === 'weak_topic' && weakChapterIds.size > 0 && !weakChapterIds.has(q.chapterId)) {
        return false;
      }
      if (mode === 'pyq') {
        return q.sourceType === 'PYQ' || q.sourceType === 'BOARD_PAPER';
      }
      if (mode === 'sample_paper') {
        return q.sourceType === 'SAMPLE_PAPER' || q.sourceType === 'CBSE_OFFICIAL';
      }
      if (mode === 'challenge') {
        const lvl = q.difficultyLevel || difficultyLabelToNumber(q.difficulty);
        if (lvl < 4) return false;
      }
      if (mode === 'hots') {
        const lvl = q.difficultyLevel || difficultyLabelToNumber(q.difficulty);
        if (q.format !== 'HOTS' && q.format !== 'Case-Based' && lvl < 4) return false;
      }
      if (topicFilter !== 'All' && q.topic !== topicFilter) return false;
      if (difficultyFilter !== 'All') {
        const targetLvl = difficultyLabelToNumber(difficultyFilter);
        const qLvl = q.difficultyLevel || difficultyLabelToNumber(q.difficulty);
        if (qLvl !== targetLvl) return false;
      }
      if (formatFilter !== 'All' && q.format !== formatFilter) return false;
      if (sourceFilter !== 'All') {
        if (sourceFilter === 'PYQ') {
          if (q.sourceType !== 'PYQ' && q.sourceType !== 'BOARD_PAPER') return false;
        } else if (sourceFilter === 'AI_GENERATED') {
          if (q.sourceType !== 'AI_GENERATED' && q.sourceType !== 'AI-Generated Original' && q.sourceType !== 'AI_ADAPTED') {
            return false;
          }
        } else if (q.sourceType !== sourceFilter) {
          return false;
        }
      }
      return true;
    });

    // Friendly fallback in normal mode if user switches chapter before questions exist
    if (items.length === 0 && mode === 'weak_topic') {
      items = allCombinedBank.filter((q) => q.subjectId === currentSubject.id);
    }

    return items;
  }, [
    currentSubject,
    currentChapter,
    mode,
    generatedQuestions,
    allCombinedBank,
    weakChapterIds,
    topicFilter,
    difficultyFilter,
    formatFilter,
    sourceFilter,
  ]);

  const safeIdx = pool.length > 0 ? index % pool.length : 0;
  const activeQuestion = pool[safeIdx] || null;
  const isBookmarked = activeQuestion
    ? bookmarks.some((b) => b.itemType === 'question' && b.itemId === activeQuestion.id)
    : false;

  const isMultiSelect = activeQuestion?.format === 'Multiple-Select MCQ';
  const currentDraftAnswer = activeQuestion
    ? mode === 'exam'
      ? examAnswers[activeQuestion.id] || ''
      : isMultiSelect
        ? multiSelected.join('; ')
        : activeQuestion.options.length > 0
          ? selectedOption
          : textAnswer.trim()
    : '';

  const resetCurrentInputs = (nextQ?: QuestionItem | null) => {
    setSelectedOption('');
    setMultiSelected([]);
    setTextAnswer('');
    setSubmitted(false);
    setQuestionStart(Date.now());
    setDinoMood('idle');
    if (mode === 'exam' && nextQ) {
      const saved = examAnswers[nextQ.id] || '';
      if (nextQ.format === 'Multiple-Select MCQ') {
        setMultiSelected(saved ? saved.split('; ').filter(Boolean) : []);
      } else if (nextQ.options.length > 0) {
        setSelectedOption(saved);
      } else {
        setTextAnswer(saved);
      }
    }
  };

  const handleGenerate = async () => {
    if (!currentSubject || !currentChapter) return;
    setGenerating(true);
    setGenError(null);
    setGenStatus('Generating unique questions…');
    setDinoMood('thinking');

    const existingForAvoidance = [
      ...generatedQuestions,
      ...allCombinedBank.filter((q) => q.subjectId === currentSubject.id && q.chapterId === currentChapter.id),
    ];

    try {
      const resp = await fetch('/api/ai/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentClass: profile.studentClass,
          stream: profile.stream,
          academicYear: profile.academicYear,
          subject: currentSubject.name,
          chapter: currentChapter.title,
          topic: topicFilter !== 'All' ? topicFilter : undefined,
          difficulty: genDifficulty,
          format: genFormat,
          count: genCount,
          existingPrompts: existingForAvoidance.slice(0, 15).map((q) => q.prompt.slice(0, 220)),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Could not generate questions.');
      }

      const rawItems = Array.isArray(data.questions) ? data.questions : [];
      const accepted: QuestionItem[] = [];
      let duplicates = 0;

      for (const q of rawItems) {
        const promptText = String(q.prompt || '').trim();
        if (!promptText) continue;
        const dup = detectDuplicateQuestion(promptText, [...accepted, ...existingForAvoidance]);
        if (dup.isDuplicate) {
          duplicates += 1;
          continue;
        }
        accepted.push({
          id: String(q.id || `ai_${Date.now()}_${accepted.length}`),
          studentClass: profile.studentClass,
          stream: profile.stream || null,
          academicYear: profile.academicYear,
          subjectId: currentSubject.id,
          subject: currentSubject.name,
          chapterId: currentChapter.id,
          chapter: currentChapter.title,
          topic: String(q.topic || currentChapter.title),
          subtopic: q.subtopic ? String(q.subtopic) : '',
          format: genFormat,
          difficulty: genDifficulty,
          difficultyLevel: q.difficultyLevel || difficultyLabelToNumber(genDifficulty),
          difficultyReason: String(q.difficultyReason || ''),
          cognitiveSkill: String(q.cognitiveSkill || 'Understanding'),
          marks: Number(q.marks) || 1,
          estimatedTimeSeconds: Number(q.estimatedTimeSeconds) || DIFFICULTY_META[difficultyLabelToNumber(genDifficulty)].defaultSeconds,
          sourceType: 'AI_GENERATED',
          sourceTitle: 'DINO SCHOLAR AI Question Generator',
          sourceYear: null,
          verificationStatus: 'pending',
          syllabusStatus: 'current',
          prompt: promptText,
          passage: q.passage ? String(q.passage) : '',
          options: Array.isArray(q.options) ? q.options.map(String) : [],
          correctAnswer: String(q.correctAnswer || ''),
          explanation: String(q.explanation || ''),
          solutionSteps: Array.isArray(q.solutionSteps) ? q.solutionSteps.map(String) : [],
          commonMistake: String(q.commonMistake || ''),
          learningTip: String(q.learningTip || ''),
        });
      }

      if (accepted.length > 0) {
        setGeneratedQuestions((prev) => [...accepted, ...prev]);
        setIndex(0);
        resetCurrentInputs(accepted[0]);
      }
      setGenStatus(
        `Added ${accepted.length} unique AI question${accepted.length === 1 ? '' : 's'}${
          duplicates > 0 ? ` (${duplicates} duplicate${duplicates === 1 ? '' : 's'} skipped)` : ''
        }.`
      );
      if (mode === 'pyq' || mode === 'sample_paper') {
        setMode('normal');
      }
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Generation failed.');
      setGenStatus(null);
      setDinoMood('encourage');
    } finally {
      setGenerating(false);
    }
  };

  const evaluateMatch = (q: QuestionItem, answer: string): boolean => {
    const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
    if (q.format === 'Multiple-Select MCQ') {
      const aSet = new Set(answer.split(';').map(norm).filter(Boolean));
      const cSet = new Set(q.correctAnswer.split(';').map(norm).filter(Boolean));
      if (aSet.size === 0 || aSet.size !== cSet.size) return false;
      for (const item of aSet) {
        if (!cSet.has(item)) return false;
      }
      return true;
    }
    return norm(answer) === norm(q.correctAnswer);
  };

  const handleSelectOption = (opt: string) => {
    if (submitted && mode !== 'exam') return;
    if (examSubmitted) return;

    if (isMultiSelect) {
      const next = multiSelected.includes(opt)
        ? multiSelected.filter((o) => o !== opt)
        : [...multiSelected, opt];
      setMultiSelected(next);
      if (mode === 'exam' && activeQuestion) {
        setExamAnswers((prev) => ({ ...prev, [activeQuestion.id]: next.join('; ') }));
      }
    } else {
      setSelectedOption(opt);
      if (mode === 'exam' && activeQuestion) {
        setExamAnswers((prev) => ({ ...prev, [activeQuestion.id]: opt }));
      }
    }
  };

  const handleTextChange = (val: string) => {
    setTextAnswer(val);
    if (mode === 'exam' && activeQuestion) {
      setExamAnswers((prev) => ({ ...prev, [activeQuestion.id]: val }));
    }
  };

  const handleSubmitInstant = async () => {
    if (!activeQuestion || !currentDraftAnswer) return;
    const correct = evaluateMatch(activeQuestion, currentDraftAnswer);
    const elapsed = Math.max(1, Math.round((Date.now() - questionStart) / 1000));

    setIsCorrect(correct);
    setSubmitted(true);
    setSubmitting(true);
    if (correct) {
      setStreak((s) => s + 1);
      setDinoMood('celebrate');
    } else {
      setStreak(0);
      setDinoMood('encourage');
    }

    try {
      await onRecordAttempt({
        question: activeQuestion,
        selectedAnswer: currentDraftAnswer,
        isCorrect: correct,
        timeSpentSeconds: elapsed,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitExam = async () => {
    if (pool.length === 0) return;
    setExamSubmitted(true);
    setSubmitting(true);
    try {
      for (const q of pool) {
        const ans = examAnswers[q.id] || '';
        if (!ans) continue;
        const ok = evaluateMatch(q, ans);
        await onRecordAttempt({
          question: q,
          selectedAnswer: ans,
          isCorrect: ok,
          timeSpentSeconds: q.estimatedTimeSeconds || 45,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const examSummary = useMemo(() => {
    if (!examSubmitted) return null;
    let correct = 0;
    let attempted = 0;
    let marksScored = 0;
    let marksTotal = 0;
    for (const q of pool) {
      const m = q.marks || 1;
      marksTotal += m;
      const ans = examAnswers[q.id] || '';
      if (ans) {
        attempted += 1;
        if (evaluateMatch(q, ans)) {
          correct += 1;
          marksScored += m;
        }
      }
    }
    return { correct, attempted, total: pool.length, marksScored, marksTotal };
  }, [examSubmitted, pool, examAnswers]);

  const showReveal = mode === 'exam' ? examSubmitted : submitted;
  const activeModeMeta = PRACTICE_MODES.find((m) => m.id === mode);

  return (
    <div className="max-w-5xl text-left space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#737987] dark:text-slate-400 mb-1">
            Class {profile.studentClass}
            {profile.stream ? ` (${profile.stream})` : ''} · Session {profile.academicYear} ·{' '}
            {activeModeMeta?.hint}
          </p>
          <h1 className="text-[28px] font-bold tracking-tight text-[#171923] dark:text-white">
            Practice Studio
          </h1>
        </div>
        <div className="text-xs text-[#737987] dark:text-slate-400 tabular-nums">
          Pool: <strong className="text-[#171923] dark:text-white">{pool.length}</strong> · Streak:{' '}
          <strong className="text-[#171923] dark:text-white">{streak}</strong>
        </div>
      </div>

      {/* Honest Chapter Question Bank Target Strip */}
      {currentChapter && (
        <div className="p-4 rounded-xl bg-white dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#262B3A] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[#171923] dark:text-white">
              {currentSubject?.name} — {currentChapter.number}. {currentChapter.title}
            </span>
            <span className="tabular-nums text-[#737987] dark:text-slate-400">
              Verified bank: <strong className="text-[#171923] dark:text-white">{chapterActualCount}</strong> /{' '}
              {CHAPTER_QUESTION_TARGET.toLocaleString()} target · Remaining:{' '}
              <strong className="text-[#171923] dark:text-white">{chapterRemaining.toLocaleString()}</strong>
              {generatedQuestions.length > 0 && (
                <> · Session AI: {generatedQuestions.length}</>
              )}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#F1F3F8] dark:bg-[#232838] overflow-hidden">
            <div
              className="h-full bg-[#4F46E5] transition-all duration-300"
              style={{ width: `${Math.max(chapterActualCount > 0 ? 1.5 : 0, chapterProgressPct)}%` }}
            />
          </div>
        </div>
      )}

      {/* 10 Practice Modes Selector */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {PRACTICE_MODES.map((m) => {
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMode(m.id);
                setIndex(0);
                setSubmitted(false);
                setExamSubmitted(false);
                setSelectedOption('');
                setMultiSelected([]);
                setTextAnswer('');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                  : 'bg-white dark:bg-[#171A24] text-[#737987] dark:text-slate-300 border-[#E7E9EF] dark:border-[#262B3A] hover:text-[#171923] dark:hover:text-white'
              }`}
            >
              {m.label}
            </button>
          );
        })}
      </div>

      {/* Filters & AI Batch Generator */}
      <div className="p-4 rounded-2xl bg-[#F7F8FC] dark:bg-[#131620] border border-[#E7E9EF] dark:border-[#262B3A] space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <select
            aria-label="Select subject"
            value={currentSubject?.id || ''}
            onChange={(e) => {
              const nextSubj = subjects.find((s) => s.id === e.target.value);
              setSubjectId(e.target.value);
              setChapterId(nextSubj?.chapters[0]?.id || '');
              setTopicFilter('All');
              setIndex(0);
              setSubmitted(false);
              setExamSubmitted(false);
            }}
            className="h-9 px-2.5 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-xs text-[#171923] dark:text-white"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Select chapter"
            value={currentChapter?.id || ''}
            onChange={(e) => {
              setChapterId(e.target.value);
              setTopicFilter('All');
              setIndex(0);
              setSubmitted(false);
              setExamSubmitted(false);
            }}
            className="h-9 px-2.5 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-xs text-[#171923] dark:text-white"
          >
            {currentSubject?.chapters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.number}. {c.title}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter topic"
            value={topicFilter}
            onChange={(e) => {
              setTopicFilter(e.target.value);
              setIndex(0);
            }}
            className="h-9 px-2.5 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-xs text-[#171923] dark:text-white"
          >
            {availableTopics.map((t) => (
              <option key={t} value={t}>
                {t === 'All' ? 'All Topics' : t}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter format"
            value={formatFilter}
            onChange={(e) => {
              setFormatFilter(e.target.value as QuestionFormat | 'All');
              setIndex(0);
            }}
            className="h-9 px-2.5 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-xs text-[#171923] dark:text-white"
          >
            {FORMAT_OPTIONS.map((f) => (
              <option key={f} value={f}>
                {f === 'All' ? 'All Formats' : f}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter difficulty"
            value={difficultyFilter}
            onChange={(e) => {
              setDifficultyFilter(e.target.value as DifficultyLevel | 'All');
              setIndex(0);
            }}
            className="h-9 px-2.5 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-xs text-[#171923] dark:text-white"
          >
            {DIFFICULTY_OPTIONS.map((d) => (
              <option key={d} value={d}>
                {d === 'All' ? 'All Levels (1–5)' : `${difficultyLabelToNumber(d)} · ${d}`}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter source"
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value);
              setIndex(0);
            }}
            className="h-9 px-2.5 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-xs text-[#171923] dark:text-white"
          >
            {SOURCE_FILTER_OPTIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        {/* AI Generator Bar */}
        <div className="pt-3 border-t border-[#E7E9EF] dark:border-[#222736] flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-medium text-[#737987] dark:text-slate-400">
            Generate AI practice:
          </span>
          <select
            aria-label="AI question format"
            value={genFormat}
            onChange={(e) => setGenFormat(e.target.value as QuestionFormat)}
            className="h-8 px-2.5 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-xs text-[#171923] dark:text-white"
          >
            {FORMAT_OPTIONS.filter((f) => f !== 'All').map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
          <select
            aria-label="AI difficulty"
            value={genDifficulty}
            onChange={(e) => setGenDifficulty(e.target.value as DifficultyLevel)}
            className="h-8 px-2.5 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-xs text-[#171923] dark:text-white"
          >
            {DIFFICULTY_OPTIONS.filter((d) => d !== 'All').map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select
            aria-label="AI question count"
            value={genCount}
            onChange={(e) => setGenCount(Number(e.target.value) as (typeof AI_BATCH_SIZES)[number])}
            className="h-8 px-2.5 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-xs text-[#171923] dark:text-white tabular-nums"
          >
            {AI_BATCH_SIZES.map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? 'question' : 'questions'}
              </option>
            ))}
          </select>
          <Button
            size="sm"
            onClick={handleGenerate}
            loading={generating}
            icon={<Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />}
          >
            Generate AI Batch
          </Button>
          <Button
            size="sm"
            variant="secondary"
            loading={generating}
            onClick={async () => {
              if (!currentSubject || !currentChapter) return;
              setGenerating(true);
              setGenError(null);
              try {
                const items = generateOfflineQuestionsForChapter(
                  {
                    studentClass: profile.studentClass,
                    stream: profile.stream,
                    subjectId: currentSubject.id,
                    subjectName: currentSubject.name,
                    chapterId: currentChapter.id,
                    chapterTitle: currentChapter.title,
                    chapterDef: currentChapter,
                    academicYear: profile.academicYear,
                  },
                  200
                );
                await saveOfflineQuestions(items);
                if (onRefreshOfflineBank) {
                  await onRefreshOfflineBank();
                } else {
                  setGeneratedQuestions((prev) => [...items, ...prev]);
                }
                setGenStatus(`Saved ${items.length} offline questions inside app storage for this chapter.`);
              } catch (err) {
                setGenError(err instanceof Error ? err.message : 'Offline save failed.');
              } finally {
                setGenerating(false);
              }
            }}
            icon={<Database className="w-3.5 h-3.5" strokeWidth={1.75} />}
          >
            Store Offline (No Internet)
          </Button>
          {genStatus && (
            <span className="text-xs text-[#16865B] dark:text-emerald-400">{genStatus}</span>
          )}
        </div>
      </div>

      {genError && (
        <div
          className="p-4 rounded-xl border border-[#D94848]/30 bg-red-50/70 dark:bg-red-950/30 text-sm text-[#D94848]"
          role="alert"
        >
          {genError}
        </div>
      )}

      {/* Exam Mode Summary Banner */}
      {mode === 'exam' && examSubmitted && examSummary && (
        <div className="p-5 rounded-2xl border border-[#4F46E5]/30 bg-indigo-50/60 dark:bg-indigo-950/30 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#171923] dark:text-white">
              Exam Submitted — Score: {examSummary.marksScored} / {examSummary.marksTotal} marks
            </p>
            <p className="text-xs text-[#737987] dark:text-slate-300 tabular-nums mt-0.5">
              {examSummary.correct} correct · {examSummary.attempted} attempted of {examSummary.total} questions. Browse questions below to inspect solutions.
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setExamAnswers({});
              setExamSubmitted(false);
              setIndex(0);
              resetCurrentInputs(pool[0]);
            }}
          >
            Retake Exam
          </Button>
        </div>
      )}

      {/* Question Card */}
      {activeQuestion ? (
        <div className="bg-white dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#262B3A] rounded-2xl p-6 md:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#737987] dark:text-slate-400">
              <span className="tabular-nums font-medium text-[#171923] dark:text-white">
                Q{safeIdx + 1} / {pool.length}
              </span>
              <span>·</span>
              <span>{activeQuestion.format}</span>
              <span>·</span>
              <span className="tabular-nums">
                L{activeQuestion.difficultyLevel || difficultyLabelToNumber(activeQuestion.difficulty)}{' '}
                ({activeQuestion.difficulty})
              </span>
              <span>·</span>
              <span className="tabular-nums">{activeQuestion.marks || 1} mark{(activeQuestion.marks || 1) > 1 ? 's' : ''}</span>
              {activeQuestion.estimatedTimeSeconds && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="w-3 h-3" />
                    {activeQuestion.estimatedTimeSeconds}s
                  </span>
                </>
              )}
              <SourceBadge question={activeQuestion} />
            </div>

            <button
              type="button"
              onClick={() => onToggleBookmark(activeQuestion)}
              aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark question'}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#737987] hover:text-[#4F46E5] cursor-pointer"
            >
              {isBookmarked ? (
                <>
                  <BookmarkCheck className="w-4 h-4 text-[#4F46E5]" strokeWidth={1.75} />
                  Saved
                </>
              ) : (
                <>
                  <Bookmark className="w-4 h-4" strokeWidth={1.75} />
                  Bookmark
                </>
              )}
            </button>
          </div>

          {activeQuestion.passage && (
            <div className="p-4 rounded-xl bg-[#F7F8FC] dark:bg-[#131620] border border-[#E7E9EF] dark:border-[#262B3A] text-sm text-[#171923] dark:text-slate-200 whitespace-pre-line leading-relaxed">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#737987] mb-1.5">
                Passage / Source / Context
              </p>
              {activeQuestion.passage}
            </div>
          )}

          <p className="text-lg font-medium text-[#171923] dark:text-white whitespace-pre-line leading-relaxed">
            {activeQuestion.prompt}
          </p>

          {isMultiSelect && !showReveal && (
            <p className="text-xs text-[#737987] dark:text-slate-400">
              Select all options that apply.
            </p>
          )}

          {activeQuestion.options.length > 0 ? (
            <div className="space-y-3">
              {activeQuestion.options.map((opt, idx) => {
                const isSelected = isMultiSelect
                  ? (mode === 'exam'
                      ? (examAnswers[activeQuestion.id] || '').split('; ').includes(opt)
                      : multiSelected.includes(opt))
                  : (mode === 'exam' ? examAnswers[activeQuestion.id] === opt : selectedOption === opt);

                const answerSet = new Set(
                  activeQuestion.correctAnswer.split(';').map((s) => s.trim().toLowerCase())
                );
                const isAnswer = isMultiSelect
                  ? answerSet.has(opt.trim().toLowerCase())
                  : opt.trim().toLowerCase() === activeQuestion.correctAnswer.trim().toLowerCase();

                let border = 'border-[#E7E9EF] dark:border-[#2A3042] hover:border-[#4F46E5]/50';
                let bg = 'bg-white dark:bg-[#171A24]';

                if (showReveal) {
                  if (isAnswer) {
                    border = 'border-[#16865B]';
                    bg = 'bg-emerald-50/70 dark:bg-emerald-950/30';
                  } else if (isSelected && !isAnswer) {
                    border = 'border-[#D94848]';
                    bg = 'bg-red-50/70 dark:bg-red-950/30';
                  }
                } else if (isSelected) {
                  border = 'border-[#4F46E5]';
                  bg = 'bg-[#4F46E5]/5 dark:bg-indigo-500/10';
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={showReveal}
                    onClick={() => handleSelectOption(opt)}
                    className={`w-full p-4 rounded-xl border ${border} ${bg} text-left text-sm text-[#171923] dark:text-slate-100 flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:cursor-default`}
                  >
                    <span>
                      <span className="font-mono text-xs text-[#737987] mr-3">
                        {String.fromCharCode(65 + idx)}.
                      </span>
                      {opt}
                    </span>
                    {showReveal && isAnswer && (
                      <CheckCircle2 className="w-4 h-4 text-[#16865B] shrink-0" strokeWidth={2} />
                    )}
                    {showReveal && isSelected && !isAnswer && (
                      <XCircle className="w-4 h-4 text-[#D94848] shrink-0" strokeWidth={2} />
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div>
              <label
                htmlFor="open-answer"
                className="block text-xs font-medium text-[#737987] dark:text-slate-400 mb-2"
              >
                Your answer
              </label>
              <textarea
                id="open-answer"
                rows={activeQuestion.format === 'Long Answer' ? 4 : 2}
                disabled={showReveal}
                value={mode === 'exam' ? examAnswers[activeQuestion.id] || '' : textAnswer}
                onChange={(e) => handleTextChange(e.target.value)}
                placeholder="Write your numerical, SQL, or descriptive answer..."
                className="w-full p-3.5 rounded-xl border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-sm text-[#171923] dark:text-white"
              />
            </div>
          )}

          {showReveal && (
            <div className="p-5 rounded-xl bg-[#F7F8FC] dark:bg-[#131620] border border-[#E7E9EF] dark:border-[#262B3A] space-y-3">
              <div className="flex items-start gap-4">
                <DinoMascot mood={dinoMood} size="sm" />
                <div className="space-y-1">
                  <p
                    className={`text-sm font-semibold ${
                      evaluateMatch(activeQuestion, currentDraftAnswer) || (mode !== 'exam' && isCorrect)
                        ? 'text-[#16865B] dark:text-emerald-400'
                        : 'text-[#D94848] dark:text-red-400'
                    }`}
                  >
                    {evaluateMatch(activeQuestion, currentDraftAnswer) || (mode !== 'exam' && isCorrect)
                      ? 'Correct answer'
                      : mode === 'exam'
                        ? 'Review solution'
                        : 'Added to your Mistake Notebook'}
                  </p>
                  <p className="text-xs text-[#737987] dark:text-slate-400">
                    Correct:{' '}
                    <strong className="text-[#171923] dark:text-white">
                      {activeQuestion.correctAnswer}
                    </strong>
                  </p>
                </div>
              </div>

              <p className="text-sm text-[#171923] dark:text-slate-200 leading-relaxed">
                {activeQuestion.explanation}
              </p>

              {activeQuestion.solutionSteps && activeQuestion.solutionSteps.length > 0 && (
                <div className="pt-2 space-y-1.5">
                  <p className="text-xs font-semibold text-[#171923] dark:text-white">
                    Step-by-step solution
                  </p>
                  <ol className="list-decimal list-inside space-y-1 text-xs text-[#737987] dark:text-slate-300">
                    {activeQuestion.solutionSteps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>
              )}

              {(activeQuestion.difficultyReason || activeQuestion.cognitiveSkill) && (
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#737987] dark:text-slate-400 pt-1">
                  {activeQuestion.cognitiveSkill && (
                    <span>
                      <strong>Skill:</strong> {activeQuestion.cognitiveSkill}
                    </span>
                  )}
                  {activeQuestion.difficultyReason && (
                    <span>
                      <strong>Why this level:</strong> {activeQuestion.difficultyReason}
                    </span>
                  )}
                </div>
              )}

              {activeQuestion.commonMistake && (
                <p className="text-xs text-[#737987] dark:text-slate-400">
                  <strong>Common mistake:</strong> {activeQuestion.commonMistake}
                </p>
              )}
              {activeQuestion.learningTip && (
                <p className="text-xs text-[#4F46E5] dark:text-indigo-400">
                  <strong>Tip:</strong> {activeQuestion.learningTip}
                </p>
              )}
            </div>
          )}

          {/* Footer Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E7E9EF] dark:border-[#222736]">
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={pool.length <= 1}
                onClick={() => {
                  const nextIdx = (safeIdx - 1 + pool.length) % pool.length;
                  setIndex(nextIdx);
                  resetCurrentInputs(pool[nextIdx]);
                }}
                icon={<ArrowLeft className="w-3.5 h-3.5" />}
              >
                Prev
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={pool.length <= 1}
                onClick={() => {
                  const nextIdx = (safeIdx + 1) % pool.length;
                  setIndex(nextIdx);
                  resetCurrentInputs(pool[nextIdx]);
                }}
                icon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                Next
              </Button>
            </div>

            {mode === 'exam' ? (
              !examSubmitted && (
                <Button
                  onClick={handleSubmitExam}
                  loading={submitting}
                  icon={<Flag className="w-4 h-4" />}
                >
                  Submit Exam ({Object.keys(examAnswers).length}/{pool.length} answered)
                </Button>
              )
            ) : !submitted ? (
              <Button
                onClick={handleSubmitInstant}
                loading={submitting}
                disabled={!currentDraftAnswer}
              >
                Submit answer
              </Button>
            ) : (
              <Button
                onClick={() => {
                  const nextIdx = (safeIdx + 1) % pool.length;
                  setIndex(nextIdx);
                  resetCurrentInputs(pool[nextIdx]);
                }}
                icon={<ArrowRight className="w-4 h-4" strokeWidth={1.75} />}
              >
                Next question
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="p-8 rounded-2xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24] text-left space-y-2">
          <p className="text-sm font-semibold text-[#171923] dark:text-white">
            {mode === 'pyq'
              ? 'No verified Previous-Year Questions (PYQs) uploaded for this chapter yet.'
              : mode === 'sample_paper'
                ? 'No official CBSE Sample Paper questions uploaded for this chapter yet.'
                : 'No questions match the current filters.'}
          </p>
          <p className="text-xs text-[#737987] dark:text-slate-400">
            {mode === 'pyq' || mode === 'sample_paper'
              ? 'DINO SCHOLAR never fabricates PYQ years or labels AI questions as official board papers. Switch to Normal Mode or generate original AI practice questions above.'
              : 'Try broadening your Topic, Format, Difficulty, or Source filter — or click Generate AI Batch above to create original syllabus-aligned practice questions.'}
          </p>
        </div>
      )}
    </div>
  );
};
