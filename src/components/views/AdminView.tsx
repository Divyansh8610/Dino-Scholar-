import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Check,
  CheckCheck,
  Download,
  Plus,
  Search,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  BASE_QUESTION_BANK,
  getAllClassesAndChapters,
  getSubjectsForClass,
} from '../../data/cbseCurriculum';
import {
  batchCreateCuratedQuestions,
  createCuratedQuestion,
  deleteCuratedQuestion,
  listAllUsersAdmin,
  listAuditLogs,
  updateCuratedQuestionStatus,
  type CuratedQuestionInput,
} from '../../lib/firestoreService';
import {
  CHAPTER_QUESTION_TARGET,
  DIFFICULTY_META,
  detectDuplicateQuestion,
  difficultyLabelToNumber,
  validateQuestionRecord,
} from '../../lib/questionQuality';
import type {
  AcademicYear,
  AuditLog,
  BatchGenerationStats,
  DifficultyLevel,
  QuestionFormat,
  QuestionItem,
  QuestionSourceType,
  StreamType,
  StudentClass,
  UserProfile,
  VerificationStatus,
} from '../../types';
import { Button } from '../ui/Button';
import { SourceBadge } from '../ui/SourceBadge';

interface AdminViewProps {
  profile: UserProfile;
  curatedQuestions: QuestionItem[];
  onRefreshQuestions: () => Promise<void>;
}

const ALL_FORMATS: QuestionFormat[] = [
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

const ALL_DIFFICULTIES: DifficultyLevel[] = [
  'Very Easy',
  'Easy',
  'Moderate',
  'Hard',
  'Very Hard',
];

const ALL_SOURCES: Array<{ id: QuestionSourceType; label: string }> = [
  { id: 'NCERT', label: 'NCERT Textbook' },
  { id: 'NCERT_EXEMPLAR', label: 'NCERT Exemplar' },
  { id: 'PYQ', label: 'Verified PYQ' },
  { id: 'BOARD_PAPER', label: 'Official Board Paper' },
  { id: 'SAMPLE_PAPER', label: 'Official Sample Paper' },
  { id: 'CBSE_OFFICIAL', label: 'CBSE Official' },
  { id: 'REFERENCE_BOOK', label: 'Reference Book' },
  { id: 'TEACHER_CREATED', label: 'Teacher Created' },
  { id: 'COMPETENCY_BASED', label: 'Competency Based' },
  { id: 'PRACTICE_SET', label: 'Practice Set' },
  { id: 'AI_GENERATED', label: 'AI Generated' },
  { id: 'AI_ADAPTED', label: 'AI Adapted' },
];

const BATCH_SIZES = [10, 25, 50, 100] as const;

export const AdminView: React.FC<AdminViewProps> = ({
  profile,
  curatedQuestions,
  onRefreshQuestions,
}) => {
  const [tab, setTab] = useState<'tracker' | 'batch' | 'questions' | 'users' | 'audit'>('tracker');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [health, setHealth] = useState<{ ok: boolean; aiConfigured: boolean } | null>(null);

  // Tracker filters
  const [trackerClass, setTrackerClass] = useState<StudentClass | 'All'>('10');
  const [trackerSession, setTrackerSession] = useState<AcademicYear>('2026-27');

  // Batch AI Generator state
  const [bClass, setBClass] = useState<StudentClass>('10');
  const [bStream, setBStream] = useState<StreamType>('Science');
  const bSubjects = useMemo(
    () => getSubjectsForClass(bClass, bClass === '11' || bClass === '12' ? bStream : undefined),
    [bClass, bStream]
  );
  const [bSubjectId, setBSubjectId] = useState('math');
  const activeBSubject = bSubjects.find((s) => s.id === bSubjectId) || bSubjects[0];
  const [bChapterId, setBChapterId] = useState('real-numbers');
  const activeBChapter =
    activeBSubject?.chapters.find((c) => c.id === bChapterId) || activeBSubject?.chapters[0];
  const [bFormat, setBFormat] = useState<QuestionFormat>('MCQ');
  const [bDifficulty, setBDifficulty] = useState<DifficultyLevel>('Moderate');
  const [bCount, setBCount] = useState<(typeof BATCH_SIZES)[number]>(10);
  const [bSession, setBSession] = useState<AcademicYear>('2026-27');
  const stopBatchRef = useRef(false);
  const [batchStats, setBatchStats] = useState<BatchGenerationStats>({
    requested: 0,
    generated: 0,
    saved: 0,
    duplicates: 0,
    rejected: 0,
    running: false,
    statusText: '',
  });

  // Manual question form
  const [mClass, setMClass] = useState<StudentClass>('10');
  const [mStream, setMStream] = useState<StreamType>('Science');
  const mSubjects = useMemo(
    () => getSubjectsForClass(mClass, mClass === '11' || mClass === '12' ? mStream : undefined),
    [mClass, mStream]
  );
  const [mSubjectId, setMSubjectId] = useState('math');
  const activeMSubject = mSubjects.find((s) => s.id === mSubjectId) || mSubjects[0];
  const [mChapterId, setMChapterId] = useState('real-numbers');
  const [mSession, setMSession] = useState<AcademicYear>('2026-27');
  const [mFormat, setMFormat] = useState<QuestionFormat>('MCQ');
  const [mDifficulty, setMDifficulty] = useState<DifficultyLevel>('Moderate');
  const [mSourceType, setMSourceType] = useState<QuestionSourceType>('NCERT');
  const [mSourceTitle, setMSourceTitle] = useState('');
  const [mSourceYear, setMSourceYear] = useState('');
  const [mPaperCode, setMPaperCode] = useState('');
  const [mMarks, setMMarks] = useState('1');
  const [mPrompt, setMPrompt] = useState('');
  const [mOptionsText, setMOptionsText] = useState('');
  const [mCorrectAnswer, setMCorrectAnswer] = useState('');
  const [mExplanation, setMExplanation] = useState('');
  const [mSaving, setMSaving] = useState(false);

  // Question Bank list filters & duplicate scanner
  const [statusFilter, setStatusFilter] = useState<VerificationStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [dupReport, setDupReport] = useState<Array<{ aId: string; bId: string; similarity: number; prompt: string }> | null>(null);

  useEffect(() => {
    void fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setHealth(d))
      .catch(() => setHealth(null));
    void listAllUsersAdmin().then(setUsers).catch(() => setUsers([]));
    void listAuditLogs().then(setLogs).catch(() => setLogs([]));
  }, []);

  const allCombinedForCounts = useMemo(
    () => [...curatedQuestions, ...BASE_QUESTION_BANK],
    [curatedQuestions]
  );

  const trackerRows = useMemo(() => {
    const qualifying = new Set(['verified', 'approved', 'reviewed']);
    const pendingSet = new Set(['pending', 'draft', 'ai_generated']);
    return getAllClassesAndChapters()
      .filter((r) => trackerClass === 'All' || r.studentClass === trackerClass)
      .map((row) => {
        const matches = allCombinedForCounts.filter(
          (q) =>
            q.studentClass === row.studentClass &&
            q.subjectId === row.subjectId &&
            q.chapterId === row.chapterId &&
            q.academicYear === trackerSession
        );
        const actual = matches.filter(
          (q) => !q.verificationStatus || qualifying.has(q.verificationStatus)
        ).length;
        const pending = matches.filter(
          (q) => q.verificationStatus && pendingSet.has(q.verificationStatus)
        ).length;
        return {
          ...row,
          actual,
          pending,
          remaining: Math.max(0, row.targetQuestionCount - actual),
        };
      });
  }, [allCombinedForCounts, trackerClass, trackerSession]);

  const trackerTotals = useMemo(() => {
    return trackerRows.reduce(
      (acc, r) => ({
        chapters: acc.chapters + 1,
        target: acc.target + r.targetQuestionCount,
        actual: acc.actual + r.actual,
        pending: acc.pending + r.pending,
        remaining: acc.remaining + r.remaining,
      }),
      { chapters: 0, target: 0, actual: 0, pending: 0, remaining: 0 }
    );
  }, [trackerRows]);

  const breakdowns = useMemo(() => {
    const byDifficulty = new Map<string, number>();
    const byFormat = new Map<string, number>();
    const bySource = new Map<string, number>();
    allCombinedForCounts.forEach((q) => {
      const dl = q.difficultyLevel || difficultyLabelToNumber(q.difficulty);
      const dKey = `L${dl} · ${DIFFICULTY_META[dl].label}`;
      byDifficulty.set(dKey, (byDifficulty.get(dKey) || 0) + 1);
      byFormat.set(q.format, (byFormat.get(q.format) || 0) + 1);
      bySource.set(q.sourceType, (bySource.get(q.sourceType) || 0) + 1);
    });
    return {
      difficulty: Array.from(byDifficulty.entries()).sort((a, b) => a[0].localeCompare(b[0])),
      format: Array.from(byFormat.entries()).sort((a, b) => b[1] - a[1]),
      source: Array.from(bySource.entries()).sort((a, b) => b[1] - a[1]),
    };
  }, [allCombinedForCounts]);

  const handleRunBatchGenerator = async () => {
    if (!activeBSubject || !activeBChapter) return;
    stopBatchRef.current = false;
    const chunkSize = 5;
    let remainingToRequest = bCount;
    let totalGenerated = 0;
    let totalSaved = 0;
    let totalDuplicates = 0;
    let totalRejected = 0;

    const existingPool: Pick<QuestionItem, 'id' | 'prompt'>[] = allCombinedForCounts
      .filter((q) => q.subjectId === activeBSubject.id && q.chapterId === activeBChapter.id)
      .map((q) => ({ id: q.id, prompt: q.prompt }));

    setBatchStats({
      requested: bCount,
      generated: 0,
      saved: 0,
      duplicates: 0,
      rejected: 0,
      running: true,
      statusText: `Starting batch generation of ${bCount} questions…`,
    });

    while (remainingToRequest > 0 && !stopBatchRef.current) {
      const askCount = Math.min(chunkSize, remainingToRequest);
      setBatchStats((prev) => ({
        ...prev,
        statusText: `Generating chunk of ${askCount} questions (${totalSaved}/${bCount} saved so far)…`,
      }));

      try {
        const resp = await fetch('/api/ai/questions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            studentClass: bClass,
            stream: bClass === '11' || bClass === '12' ? bStream : undefined,
            academicYear: bSession,
            subject: activeBSubject.name,
            chapter: activeBChapter.title,
            difficulty: bDifficulty,
            format: bFormat,
            count: askCount,
            existingPrompts: existingPool.slice(-15).map((q) => q.prompt.slice(0, 220)),
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || 'Batch API call failed.');
        }

        const rawItems = Array.isArray(data.questions) ? data.questions : [];
        totalGenerated += rawItems.length;
        const toSave: CuratedQuestionInput[] = [];

        for (const item of rawItems) {
          const candidate: CuratedQuestionInput = {
            subjectId: activeBSubject.id,
            chapterId: activeBChapter.id,
            topic: String(item.topic || activeBChapter.title),
            subtopic: item.subtopic ? String(item.subtopic) : undefined,
            studentClass: bClass,
            stream: bClass === '11' || bClass === '12' ? bStream : null,
            academicYear: bSession,
            format: bFormat,
            difficulty: bDifficulty,
            difficultyLevel: difficultyLabelToNumber(bDifficulty),
            difficultyReason: String(item.difficultyReason || ''),
            cognitiveSkill: String(item.cognitiveSkill || 'Understanding'),
            marks: Number(item.marks) || 1,
            estimatedTimeSeconds: Number(item.estimatedTimeSeconds) || 60,
            sourceType: 'AI_GENERATED',
            sourceTitle: 'DINO SCHOLAR AI Batch Generator',
            sourceYear: null,
            verificationStatus: 'pending',
            syllabusStatus: 'current',
            prompt: String(item.prompt || '').trim(),
            passage: item.passage ? String(item.passage) : undefined,
            options: Array.isArray(item.options) ? item.options.map(String) : [],
            correctAnswer: String(item.correctAnswer || '').trim(),
            explanation: String(item.explanation || '').trim(),
            solutionSteps: Array.isArray(item.solutionSteps) ? item.solutionSteps.map(String) : [],
            commonMistake: String(item.commonMistake || ''),
            learningTip: String(item.learningTip || ''),
          };

          const validation = validateQuestionRecord({
            ...candidate,
            format: candidate.format as QuestionFormat,
            sourceType: candidate.sourceType as QuestionSourceType,
          });
          if (!validation.valid) {
            totalRejected += 1;
            continue;
          }

          const dup = detectDuplicateQuestion(candidate.prompt, existingPool);
          if (dup.isDuplicate) {
            totalDuplicates += 1;
            continue;
          }

          toSave.push(candidate);
          existingPool.push({ id: `batch_${Date.now()}_${toSave.length}`, prompt: candidate.prompt });
        }

        if (toSave.length > 0) {
          await batchCreateCuratedQuestions(profile.uid, profile.email, toSave);
          totalSaved += toSave.length;
        }

        remainingToRequest -= askCount;
        setBatchStats({
          requested: bCount,
          generated: totalGenerated,
          saved: totalSaved,
          duplicates: totalDuplicates,
          rejected: totalRejected,
          running: remainingToRequest > 0 && !stopBatchRef.current,
          statusText:
            remainingToRequest > 0 && !stopBatchRef.current
              ? `Chunk saved. Preparing next chunk…`
              : stopBatchRef.current
                ? `Stopped early. ${totalSaved} unique AI questions saved as pending review.`
                : `Completed. ${totalSaved} unique AI questions saved to Firestore (pending review).`,
        });
      } catch (err) {
        setBatchStats((prev) => ({
          ...prev,
          running: false,
          statusText: `Error: ${err instanceof Error ? err.message : 'Batch generation stopped.'}`,
        }));
        break;
      }
    }

    setBatchStats((prev) => ({ ...prev, running: false }));
    await onRefreshQuestions();
    setLogs(await listAuditLogs().catch(() => []));
  };

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mPrompt.trim() || !mCorrectAnswer.trim()) return;
    setMSaving(true);
    try {
      const options = mOptionsText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(0, 6);
      const parsedYear = mSourceYear.trim() ? Number(mSourceYear.trim()) : null;
      await createCuratedQuestion(profile.uid, profile.email, {
        subjectId: mSubjectId,
        chapterId: mChapterId,
        studentClass: mClass,
        stream: mClass === '11' || mClass === '12' ? mStream : null,
        academicYear: mSession,
        format: mFormat,
        difficulty: mDifficulty,
        difficultyLevel: difficultyLabelToNumber(mDifficulty),
        marks: Number(mMarks) || 1,
        sourceType: mSourceType,
        sourceTitle: mSourceTitle.trim() || undefined,
        sourceYear: parsedYear && !Number.isNaN(parsedYear) ? parsedYear : null,
        paperCode: mPaperCode.trim() || null,
        verificationStatus: 'verified',
        syllabusStatus: 'current',
        prompt: mPrompt.trim(),
        options,
        correctAnswer: mCorrectAnswer.trim(),
        explanation: mExplanation.trim() || 'Reviewed and verified by administrator.',
      });
      setMPrompt('');
      setMOptionsText('');
      setMCorrectAnswer('');
      setMExplanation('');
      setMSourceYear('');
      setMPaperCode('');
      await onRefreshQuestions();
      setLogs(await listAuditLogs().catch(() => []));
    } finally {
      setMSaving(false);
    }
  };

  const handleScanDuplicates = () => {
    const found: Array<{ aId: string; bId: string; similarity: number; prompt: string }> = [];
    for (let i = 0; i < curatedQuestions.length; i += 1) {
      for (let j = i + 1; j < curatedQuestions.length; j += 1) {
        const res = detectDuplicateQuestion(curatedQuestions[i].prompt, [
          { id: curatedQuestions[j].id, prompt: curatedQuestions[j].prompt },
        ]);
        if (res.isDuplicate) {
          found.push({
            aId: curatedQuestions[i].id,
            bId: curatedQuestions[j].id,
            similarity: res.similarity,
            prompt: curatedQuestions[i].prompt.slice(0, 90),
          });
        }
      }
    }
    setDupReport(found);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(curatedQuestions, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dino-scholar-question-bank-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredQuestions = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    return curatedQuestions.filter((item) => {
      if (statusFilter !== 'all' && item.verificationStatus !== statusFilter) return false;
      if (qLower) {
        const hay = `${item.prompt} ${item.subjectId} ${item.chapterId} ${item.topic} ${item.sourceType}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });
  }, [curatedQuestions, statusFilter, searchQuery]);

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#E7E9EF] dark:border-[#222736]">
        <div>
          <p className="text-xs font-medium text-[#737987] mb-1">
            Restricted administration · {profile.email}
          </p>
          <h1 className="text-[28px] font-bold tracking-tight text-[#171923] dark:text-white">
            Question Bank Admin
          </h1>
        </div>
        <div className="text-xs text-[#737987] tabular-nums">
          Users: {users.length} · Curated docs: {curatedQuestions.length} · API:{' '}
          {health?.ok ? (health.aiConfigured ? 'Ready' : 'AI key missing') : 'Checking'}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#F7F8FC] dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#262B3A] w-fit">
        {(
          [
            { id: 'tracker', label: 'Progress Tracker' },
            { id: 'batch', label: 'Batch AI Generator' },
            { id: 'questions', label: 'Question Bank' },
            { id: 'users', label: 'Users' },
            { id: 'audit', label: 'Audit Logs' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
              tab === t.id
                ? 'bg-white dark:bg-[#222736] text-[#171923] dark:text-white shadow-sm'
                : 'text-[#737987]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. Honest Progress Tracker */}
      {tab === 'tracker' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <select
                aria-label="Filter tracker class"
                value={trackerClass}
                onChange={(e) => setTrackerClass(e.target.value as StudentClass | 'All')}
                className="h-9 px-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-xs"
              >
                <option value="All">All Classes (9–12)</option>
                <option value="9">Class 9</option>
                <option value="10">Class 10</option>
                <option value="11">Class 11</option>
                <option value="12">Class 12</option>
              </select>
              <select
                aria-label="Filter tracker session"
                value={trackerSession}
                onChange={(e) => setTrackerSession(e.target.value as AcademicYear)}
                className="h-9 px-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-xs"
              >
                <option value="2026-27">2026-27</option>
                <option value="2027-28">2027-28</option>
              </select>
            </div>
            <p className="text-xs text-[#737987]">
              Counts show verified/approved unique questions vs the honest 2,000-per-chapter target.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24]">
              <p className="text-xs text-[#737987]">Chapters Shown</p>
              <p className="text-2xl font-bold tabular-nums text-[#171923] dark:text-white mt-1">
                {trackerTotals.chapters}
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24]">
              <p className="text-xs text-[#737987]">Qualifying Verified</p>
              <p className="text-2xl font-bold tabular-nums text-[#16865B] dark:text-emerald-400 mt-1">
                {trackerTotals.actual.toLocaleString()}
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24]">
              <p className="text-xs text-[#737987]">Pending / AI Review</p>
              <p className="text-2xl font-bold tabular-nums text-[#D58A20] dark:text-amber-400 mt-1">
                {trackerTotals.pending.toLocaleString()}
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24]">
              <p className="text-xs text-[#737987]">Remaining to Target</p>
              <p className="text-2xl font-bold tabular-nums text-[#171923] dark:text-white mt-1">
                {trackerTotals.remaining.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto border border-[#E7E9EF] dark:border-[#262B3A] rounded-2xl bg-white dark:bg-[#171A24]">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-[#E7E9EF] dark:border-[#262B3A] text-[#737987]">
                <tr>
                  <th className="px-4 py-3 font-medium">Class</th>
                  <th className="px-4 py-3 font-medium">Subject</th>
                  <th className="px-4 py-3 font-medium">Chapter</th>
                  <th className="px-4 py-3 font-medium text-right">Target</th>
                  <th className="px-4 py-3 font-medium text-right">Actual</th>
                  <th className="px-4 py-3 font-medium text-right">Pending</th>
                  <th className="px-4 py-3 font-medium text-right">Remaining</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E9EF] dark:divide-[#262B3A] tabular-nums">
                {trackerRows.map((row) => (
                  <tr key={`${row.studentClass}_${row.subjectId}_${row.chapterId}`}>
                    <td className="px-4 py-2.5 text-[#737987]">
                      {row.studentClass}
                      {row.stream ? ` · ${row.stream}` : ''}
                    </td>
                    <td className="px-4 py-2.5 text-[#171923] dark:text-slate-200">
                      {row.subjectName}
                    </td>
                    <td className="px-4 py-2.5 text-[#171923] dark:text-white font-medium">
                      {row.chapterNumber}. {row.chapterTitle}
                    </td>
                    <td className="px-4 py-2.5 text-right text-[#737987]">
                      {CHAPTER_QUESTION_TARGET.toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 text-right text-[#16865B] dark:text-emerald-400 font-medium">
                      {row.actual}
                    </td>
                    <td className="px-4 py-2.5 text-right text-[#D58A20] dark:text-amber-400">
                      {row.pending}
                    </td>
                    <td className="px-4 py-2.5 text-right text-[#737987]">
                      {row.remaining.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { title: 'By Difficulty (1–5)', items: breakdowns.difficulty },
              { title: 'By Question Format', items: breakdowns.format },
              { title: 'By Source Identity', items: breakdowns.source },
            ].map((panel) => (
              <div
                key={panel.title}
                className="p-4 rounded-xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24] space-y-2"
              >
                <h3 className="text-xs font-semibold text-[#171923] dark:text-white">
                  {panel.title}
                </h3>
                <div className="space-y-1.5 text-xs">
                  {panel.items.map(([label, count]) => (
                    <div key={label} className="flex items-center justify-between gap-2">
                      <span className="text-[#737987] dark:text-slate-400 truncate">{label}</span>
                      <span className="tabular-nums font-medium text-[#171923] dark:text-white">
                        {count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. Batch AI Generator */}
      {tab === 'batch' && (
        <div className="p-6 rounded-2xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24] space-y-5">
          <div>
            <h2 className="text-base font-semibold text-[#171923] dark:text-white">
              Batch AI Question Generator
            </h2>
            <p className="text-xs text-[#737987] dark:text-slate-400 mt-1">
              Generates unique questions in 5-item chunks, runs validation and duplicate checks, and saves valid entries as{' '}
              <strong>AI_GENERATED</strong> with <strong>pending</strong> review status. Never labels AI items as official PYQs.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <select
              value={bClass}
              onChange={(e) => {
                const cls = e.target.value as StudentClass;
                setBClass(cls);
                const subs = getSubjectsForClass(cls, cls === '11' || cls === '12' ? bStream : undefined);
                setBSubjectId(subs[0]?.id || 'math');
                setBChapterId(subs[0]?.chapters[0]?.id || '');
              }}
              className="h-10 px-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs"
            >
              <option value="9">Class 9</option>
              <option value="10">Class 10</option>
              <option value="11">Class 11</option>
              <option value="12">Class 12</option>
            </select>

            {(bClass === '11' || bClass === '12') && (
              <select
                value={bStream}
                onChange={(e) => {
                  const st = e.target.value as StreamType;
                  setBStream(st);
                  const subs = getSubjectsForClass(bClass, st);
                  setBSubjectId(subs[0]?.id || '');
                  setBChapterId(subs[0]?.chapters[0]?.id || '');
                }}
                className="h-10 px-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs"
              >
                <option value="Science">Science Stream</option>
                <option value="Commerce">Commerce Stream</option>
                <option value="Humanities">Humanities Stream</option>
              </select>
            )}

            <select
              value={activeBSubject?.id || ''}
              onChange={(e) => {
                setBSubjectId(e.target.value);
                const sub = bSubjects.find((s) => s.id === e.target.value);
                setBChapterId(sub?.chapters[0]?.id || '');
              }}
              className="h-10 px-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs"
            >
              {bSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              value={activeBChapter?.id || ''}
              onChange={(e) => setBChapterId(e.target.value)}
              className="h-10 px-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs"
            >
              {activeBSubject?.chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.number}. {c.title}
                </option>
              ))}
            </select>

            <select
              value={bSession}
              onChange={(e) => setBSession(e.target.value as AcademicYear)}
              className="h-10 px-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs"
            >
              <option value="2026-27">2026-27</option>
              <option value="2027-28">2027-28</option>
            </select>

            <select
              value={bFormat}
              onChange={(e) => setBFormat(e.target.value as QuestionFormat)}
              className="h-10 px-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs"
            >
              {ALL_FORMATS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>

            <select
              value={bDifficulty}
              onChange={(e) => setBDifficulty(e.target.value as DifficultyLevel)}
              className="h-10 px-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs"
            >
              {ALL_DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  L{difficultyLabelToNumber(d)} · {d}
                </option>
              ))}
            </select>

            <select
              value={bCount}
              onChange={(e) => setBCount(Number(e.target.value) as (typeof BATCH_SIZES)[number])}
              className="h-10 px-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs tabular-nums"
            >
              {BATCH_SIZES.map((n) => (
                <option key={n} value={n}>
                  Batch: {n} questions
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!batchStats.running ? (
              <Button
                onClick={handleRunBatchGenerator}
                icon={<Sparkles className="w-4 h-4" />}
              >
                Start Batch Generation ({bCount})
              </Button>
            ) : (
              <Button
                variant="secondary"
                onClick={() => {
                  stopBatchRef.current = true;
                }}
                icon={<Square className="w-4 h-4" />}
              >
                Stop After Current Chunk
              </Button>
            )}
            {batchStats.statusText && (
              <span className="text-xs text-[#737987] dark:text-slate-300">
                {batchStats.statusText}
              </span>
            )}
          </div>

          {batchStats.requested > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
              {[
                ['Requested', batchStats.requested],
                ['Generated', batchStats.generated],
                ['Saved', batchStats.saved],
                ['Duplicates', batchStats.duplicates],
                ['Rejected', batchStats.rejected],
              ].map(([label, val]) => (
                <div
                  key={label}
                  className="p-3 rounded-xl bg-[#F7F8FC] dark:bg-[#131620] border border-[#E7E9EF] dark:border-[#262B3A]"
                >
                  <p className="text-[11px] text-[#737987]">{label}</p>
                  <p className="text-lg font-bold tabular-nums text-[#171923] dark:text-white">
                    {val}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. Question Bank Review & Manual Entry */}
      {tab === 'questions' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddManual}
            className="p-6 rounded-2xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24] space-y-4"
          >
            <h2 className="text-base font-semibold text-[#171923] dark:text-white">
              Add verified question manually
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <select
                value={mClass}
                onChange={(e) => {
                  const cls = e.target.value as StudentClass;
                  setMClass(cls);
                  const subs = getSubjectsForClass(cls, cls === '11' || cls === '12' ? mStream : undefined);
                  setMSubjectId(subs[0]?.id || 'math');
                  setMChapterId(subs[0]?.chapters[0]?.id || '');
                }}
                className="h-9 px-2.5 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs"
              >
                <option value="9">Class 9</option>
                <option value="10">Class 10</option>
                <option value="11">Class 11</option>
                <option value="12">Class 12</option>
              </select>

              {(mClass === '11' || mClass === '12') && (
                <select
                  value={mStream}
                  onChange={(e) => setMStream(e.target.value as StreamType)}
                  className="h-9 px-2.5 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs"
                >
                  <option value="Science">Science</option>
                  <option value="Commerce">Commerce</option>
                  <option value="Humanities">Humanities</option>
                </select>
              )}

              <select
                value={activeMSubject?.id || ''}
                onChange={(e) => {
                  setMSubjectId(e.target.value);
                  const sub = mSubjects.find((s) => s.id === e.target.value);
                  setMChapterId(sub?.chapters[0]?.id || '');
                }}
                className="h-9 px-2.5 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs"
              >
                {mSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>

              <select
                value={mChapterId}
                onChange={(e) => setMChapterId(e.target.value)}
                className="h-9 px-2.5 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs"
              >
                {activeMSubject?.chapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.number}. {c.title}
                  </option>
                ))}
              </select>

              <select
                value={mSession}
                onChange={(e) => setMSession(e.target.value as AcademicYear)}
                className="h-9 px-2.5 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs"
              >
                <option value="2026-27">2026-27</option>
                <option value="2027-28">2027-28</option>
              </select>

              <select
                value={mFormat}
                onChange={(e) => setMFormat(e.target.value as QuestionFormat)}
                className="h-9 px-2.5 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs"
              >
                {ALL_FORMATS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>

              <select
                value={mDifficulty}
                onChange={(e) => setMDifficulty(e.target.value as DifficultyLevel)}
                className="h-9 px-2.5 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs"
              >
                {ALL_DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    L{difficultyLabelToNumber(d)} · {d}
                  </option>
                ))}
              </select>

              <select
                value={mSourceType}
                onChange={(e) => setMSourceType(e.target.value as QuestionSourceType)}
                className="h-9 px-2.5 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs"
              >
                {ALL_SOURCES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={mSourceTitle}
                onChange={(e) => setMSourceTitle(e.target.value)}
                placeholder="Source title (optional)"
                className="h-9 px-2.5 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs"
              />
              <input
                type="number"
                value={mSourceYear}
                onChange={(e) => setMSourceYear(e.target.value)}
                placeholder="Exam year (verified only)"
                className="h-9 px-2.5 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs"
              />
              <input
                type="text"
                value={mPaperCode}
                onChange={(e) => setMPaperCode(e.target.value)}
                placeholder="Paper code (optional)"
                className="h-9 px-2.5 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs"
              />
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="20"
                value={mMarks}
                onChange={(e) => setMMarks(e.target.value)}
                placeholder="Marks"
                className="h-9 px-2.5 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs"
              />
            </div>

            <textarea
              required
              rows={2}
              value={mPrompt}
              onChange={(e) => setMPrompt(e.target.value)}
              placeholder="Question prompt..."
              className="w-full p-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-sm"
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <textarea
                rows={3}
                value={mOptionsText}
                onChange={(e) => setMOptionsText(e.target.value)}
                placeholder="Options (one per line, optional)"
                className="w-full p-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs"
              />
              <div className="space-y-2">
                <input
                  required
                  type="text"
                  value={mCorrectAnswer}
                  onChange={(e) => setMCorrectAnswer(e.target.value)}
                  placeholder="Exact correct answer"
                  className="w-full h-9 px-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs"
                />
                <input
                  type="text"
                  value={mExplanation}
                  onChange={(e) => setMExplanation(e.target.value)}
                  placeholder="Step-by-step explanation"
                  className="w-full h-9 px-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs"
                />
              </div>
            </div>
            <Button type="submit" size="sm" loading={mSaving} icon={<Plus className="w-4 h-4" />}>
              Publish verified question
            </Button>
          </form>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#737987] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search questions..."
                  className="h-9 pl-8 pr-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-xs"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as VerificationStatus | 'all')}
                className="h-9 px-2.5 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-xs"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending Review</option>
                <option value="verified">Verified</option>
                <option value="approved">Approved</option>
                <option value="reviewed">Reviewed</option>
                <option value="rejected">Rejected</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={handleScanDuplicates}>
                Scan Duplicates
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleExportJson}
                icon={<Download className="w-3.5 h-3.5" />}
              >
                Export JSON
              </Button>
            </div>
          </div>

          {dupReport !== null && (
            <div className="p-4 rounded-xl border border-[#E7E9EF] dark:border-[#262B3A] bg-[#F7F8FC] dark:bg-[#131620] text-xs space-y-1">
              <p className="font-semibold text-[#171923] dark:text-white">
                Duplicate Scan Result: {dupReport.length} near-duplicate pair{dupReport.length === 1 ? '' : 's'} found
              </p>
              {dupReport.slice(0, 8).map((d, i) => (
                <p key={i} className="text-[#737987]">
                  {Math.round(d.similarity * 100)}% match · “{d.prompt}…” ({d.aId} ↔ {d.bId})
                </p>
              ))}
            </div>
          )}

          <div className="overflow-x-auto border border-[#E7E9EF] dark:border-[#262B3A] rounded-2xl bg-white dark:bg-[#171A24]">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-[#E7E9EF] dark:border-[#262B3A] text-[#737987]">
                <tr>
                  <th className="px-4 py-3 font-medium">Question</th>
                  <th className="px-4 py-3 font-medium">Source</th>
                  <th className="px-4 py-3 font-medium">Class / Subject</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E9EF] dark:divide-[#262B3A]">
                {filteredQuestions.map((q) => (
                  <tr key={q.id}>
                    <td className="px-4 py-3 max-w-xs truncate text-[#171923] dark:text-white">
                      {q.prompt}
                    </td>
                    <td className="px-4 py-3">
                      <SourceBadge question={q} />
                    </td>
                    <td className="px-4 py-3 text-[#737987]">
                      C{q.studentClass} · {q.subjectId} / {q.chapterId}
                    </td>
                    <td className="px-4 py-3 text-[#737987]">{q.verificationStatus}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          title="Approve"
                          aria-label="Approve"
                          onClick={async () => {
                            await updateCuratedQuestionStatus(profile.uid, profile.email, q.id, 'approved');
                            await onRefreshQuestions();
                          }}
                          className="p-1.5 rounded text-[#16865B] hover:bg-[#F7F8FC] cursor-pointer"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Verify"
                          aria-label="Verify"
                          onClick={async () => {
                            await updateCuratedQuestionStatus(profile.uid, profile.email, q.id, 'verified');
                            await onRefreshQuestions();
                          }}
                          className="p-1.5 rounded text-[#4F46E5] hover:bg-[#F7F8FC] cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Reject"
                          aria-label="Reject"
                          onClick={async () => {
                            await updateCuratedQuestionStatus(profile.uid, profile.email, q.id, 'rejected');
                            await onRefreshQuestions();
                          }}
                          className="p-1.5 rounded text-[#D58A20] hover:bg-[#F7F8FC] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Archive"
                          aria-label="Archive"
                          onClick={async () => {
                            await updateCuratedQuestionStatus(profile.uid, profile.email, q.id, 'archived');
                            await onRefreshQuestions();
                          }}
                          className="p-1.5 rounded text-[#737987] hover:bg-[#F7F8FC] cursor-pointer"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete"
                          aria-label="Delete"
                          onClick={async () => {
                            await deleteCuratedQuestion(profile.uid, profile.email, q.id);
                            await onRefreshQuestions();
                          }}
                          className="p-1.5 rounded text-[#D94848] hover:bg-[#F7F8FC] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredQuestions.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-[#737987]">
                      No curated questions match this filter yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. Users */}
      {tab === 'users' && (
        <div className="overflow-x-auto border border-[#E7E9EF] dark:border-[#262B3A] rounded-2xl bg-white dark:bg-[#171A24]">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-[#E7E9EF] dark:border-[#262B3A] text-xs text-[#737987]">
              <tr>
                <th className="px-4 py-3 font-medium">Student</th>
                <th className="px-4 py-3 font-medium">Class</th>
                <th className="px-4 py-3 font-medium">Session</th>
                <th className="px-4 py-3 font-medium">Points</th>
                <th className="px-4 py-3 font-medium">Streak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E9EF] dark:divide-[#262B3A]">
              {users.map((u) => (
                <tr key={u.uid}>
                  <td className="px-4 py-3 font-medium text-[#171923] dark:text-white">
                    {u.displayName} ({u.email})
                  </td>
                  <td className="px-4 py-3 text-[#737987]">
                    {u.studentClass}
                    {u.stream ? ` · ${u.stream}` : ''}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-[#737987]">{u.academicYear}</td>
                  <td className="px-4 py-3 tabular-nums text-[#171923] dark:text-slate-200">
                    {u.totalPoints}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-[#171923] dark:text-slate-200">
                    {u.streakDays}d
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 5. Audit Logs */}
      {tab === 'audit' && (
        <div className="divide-y divide-[#E7E9EF] dark:divide-[#262B3A] border border-[#E7E9EF] dark:border-[#262B3A] rounded-2xl bg-white dark:bg-[#171A24]">
          {logs.length === 0 ? (
            <p className="p-6 text-sm text-[#737987]">No audit actions recorded yet.</p>
          ) : (
            logs.map((log) => (
              <div key={log.id} className="p-4 text-sm">
                <p className="font-medium text-[#171923] dark:text-white">
                  {log.action} · {log.summary}
                </p>
                <p className="text-xs text-[#737987]">
                  {log.actorEmail} · {log.targetPath}
                </p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
