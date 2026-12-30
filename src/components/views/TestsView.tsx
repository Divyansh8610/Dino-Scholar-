import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Flag,
  Play,
  XCircle,
} from 'lucide-react';
import { BASE_QUESTION_BANK, getSubjectsForClass } from '../../data/cbseCurriculum';
import type { QuestionItem, TestResult, UserProfile } from '../../types';
import { Button } from '../ui/Button';

interface TestsViewProps {
  profile: UserProfile;
  curatedQuestions: QuestionItem[];
  testResults: TestResult[];
  onSaveResult: (result: Omit<TestResult, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
}

interface ActiveTestSession {
  id: string;
  title: string;
  testType: string;
  subjectId: string;
  questions: QuestionItem[];
  durationSeconds: number;
  remainingSeconds: number;
  answers: Record<number, string>;
  markedForReview: Record<number, boolean>;
  currentIdx: number;
  startedAt: number;
}

export const TestsView: React.FC<TestsViewProps> = ({
  profile,
  curatedQuestions,
  testResults,
  onSaveResult,
}) => {
  const subjects = useMemo(
    () => getSubjectsForClass(profile.studentClass, profile.stream),
    [profile.studentClass, profile.stream]
  );
  const [session, setSession] = useState<ActiveTestSession | null>(null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [summary, setSummary] = useState<Omit<TestResult, 'id' | 'userId' | 'createdAt'> | null>(
    null
  );
  const [saving, setSaving] = useState(false);

  const finalizeTest = async (active: ActiveTestSession) => {
    setConfirmSubmit(false);
    setSaving(true);
    let correct = 0;
    let incorrect = 0;
    let unattempted = 0;
    active.questions.forEach((q, idx) => {
      const picked = active.answers[idx];
      if (!picked) {
        unattempted += 1;
      } else if (picked.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase()) {
        correct += 1;
      } else {
        incorrect += 1;
      }
    });
    const totalMarks = active.questions.length;
    const accuracyPercent =
      totalMarks > 0 ? Math.round((correct / totalMarks) * 100) : 0;
    const elapsed = Math.max(1, Math.round((Date.now() - active.startedAt) / 1000));

    const payload: Omit<TestResult, 'id' | 'userId' | 'createdAt'> = {
      testId: active.id,
      testTitle: active.title,
      testType: active.testType,
      subjectId: active.subjectId,
      academicYear: profile.academicYear,
      totalMarks,
      scoredMarks: correct,
      correctCount: correct,
      incorrectCount: incorrect,
      unattemptedCount: unattempted,
      accuracyPercent,
      timeSpentSeconds: elapsed,
    };

    try {
      await onSaveResult(payload);
    } finally {
      setSaving(false);
      setSummary(payload);
      setSession(null);
    }
  };

  useEffect(() => {
    if (!session) return;
    const timer = window.setInterval(() => {
      setSession((prev) => {
        if (!prev) return null;
        if (prev.remainingSeconds <= 1) {
          window.clearInterval(timer);
          void finalizeTest(prev);
          return null;
        }
        return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
      });
    }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(session)]);

  const startTest = (config: {
    id: string;
    title: string;
    testType: string;
    subjectId: string;
    questions: QuestionItem[];
    minutes: number;
  }) => {
    setSummary(null);
    setSession({
      id: config.id,
      title: config.title,
      testType: config.testType,
      subjectId: config.subjectId,
      questions: config.questions,
      durationSeconds: config.minutes * 60,
      remainingSeconds: config.minutes * 60,
      answers: {},
      markedForReview: {},
      currentIdx: 0,
      startedAt: Date.now(),
    });
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Active Examination Screen (Screen 10)
  if (session) {
    const q = session.questions[session.currentIdx];
    const picked = session.answers[session.currentIdx] || '';
    const isMarked = Boolean(session.markedForReview[session.currentIdx]);

    return (
      <div className="space-y-6 text-left">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E7E9EF] dark:border-[#222736]">
          <div>
            <p className="text-xs text-[#737987] dark:text-slate-400">
              {session.testType} · Session {profile.academicYear}
            </p>
            <h1 className="text-xl font-bold text-[#171923] dark:text-white">
              {session.title}
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="inline-flex items-center gap-2 text-sm font-mono font-semibold tabular-nums text-[#171923] dark:text-white">
              <Clock className="w-4 h-4 text-[#4F46E5]" strokeWidth={1.75} />
              {formatTimer(session.remainingSeconds)}
            </div>
            <Button size="sm" variant="primary" onClick={() => setConfirmSubmit(true)}>
              Submit test
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#262B3A] rounded-2xl p-6 space-y-6">
            <div className="flex items-center justify-between text-xs text-[#737987] dark:text-slate-400">
              <span>
                Question {session.currentIdx + 1} of {session.questions.length} · {q.difficulty}
              </span>
              <button
                type="button"
                onClick={() =>
                  setSession((prev) =>
                    prev
                      ? {
                          ...prev,
                          markedForReview: {
                            ...prev.markedForReview,
                            [prev.currentIdx]: !prev.markedForReview[prev.currentIdx],
                          },
                        }
                      : null
                  )
                }
                className={`inline-flex items-center gap-1.5 font-medium cursor-pointer ${
                  isMarked ? 'text-[#D58A20]' : 'text-[#737987]'
                }`}
              >
                <Flag className="w-3.5 h-3.5" strokeWidth={1.75} />
                {isMarked ? 'Marked for review' : 'Mark for review'}
              </button>
            </div>

            <p className="text-lg font-medium text-[#171923] dark:text-white whitespace-pre-line">
              {q.prompt}
            </p>

            <div className="space-y-3">
              {q.options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() =>
                    setSession((prev) =>
                      prev
                        ? { ...prev, answers: { ...prev.answers, [prev.currentIdx]: opt } }
                        : null
                    )
                  }
                  className={`w-full p-4 rounded-xl border text-left text-sm transition-colors cursor-pointer ${
                    picked === opt
                      ? 'border-[#4F46E5] bg-[#4F46E5]/5 text-[#171923] dark:text-white'
                      : 'border-[#E7E9EF] dark:border-[#2A3042] text-[#171923] dark:text-slate-200 hover:border-[#4F46E5]/40'
                  }`}
                >
                  <span className="font-mono text-xs text-[#737987] mr-3">
                    {String.fromCharCode(65 + idx)}.
                  </span>
                  {opt}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-[#E7E9EF] dark:border-[#222736]">
              <Button
                variant="secondary"
                disabled={session.currentIdx === 0}
                onClick={() =>
                  setSession((prev) =>
                    prev ? { ...prev, currentIdx: Math.max(0, prev.currentIdx - 1) } : null
                  )
                }
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                disabled={session.currentIdx === session.questions.length - 1}
                onClick={() =>
                  setSession((prev) =>
                    prev
                      ? {
                          ...prev,
                          currentIdx: Math.min(prev.questions.length - 1, prev.currentIdx + 1),
                        }
                      : null
                  )
                }
              >
                Next
              </Button>
            </div>
          </div>

          <aside className="lg:col-span-4 space-y-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#262B3A]">
              <h2 className="text-sm font-semibold text-[#171923] dark:text-white mb-4">
                Question navigation
              </h2>
              <div className="grid grid-cols-5 gap-2">
                {session.questions.map((_, idx) => {
                  const answered = Boolean(session.answers[idx]);
                  const marked = Boolean(session.markedForReview[idx]);
                  const active = session.currentIdx === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        setSession((prev) => (prev ? { ...prev, currentIdx: idx } : null))
                      }
                      className={`h-10 rounded-lg text-xs font-semibold tabular-nums border cursor-pointer ${
                        active
                          ? 'border-[#4F46E5] ring-2 ring-[#4F46E5]/30'
                          : 'border-[#E7E9EF] dark:border-[#2A3042]'
                      } ${
                        marked
                          ? 'bg-[#D58A20] text-white border-[#D58A20]'
                          : answered
                            ? 'bg-[#16865B] text-white border-[#16865B]'
                            : 'bg-[#F7F8FC] dark:bg-[#131620] text-[#171923] dark:text-slate-200'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 space-y-1 text-xs text-[#737987] dark:text-slate-400">
                <p>Green = Answered · Amber = Review · Neutral = Unanswered</p>
              </div>
            </div>
          </aside>
        </div>

        {confirmSubmit && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6" role="dialog" aria-modal="true">
            <div className="max-w-sm w-full bg-white dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#2A3042] rounded-2xl p-6 text-left space-y-4">
              <h3 className="text-lg font-semibold text-[#171923] dark:text-white">
                Submit test?
              </h3>
              <p className="text-sm text-[#737987] dark:text-slate-400">
                Answered {Object.keys(session.answers).length} of {session.questions.length} questions.
              </p>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setConfirmSubmit(false)}>
                  Cancel
                </Button>
                <Button loading={saving} onClick={() => void finalizeTest(session)}>
                  Confirm submit
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Test Result Summary (Screen 11)
  const combinedPool = [
    ...curatedQuestions.filter(
      (q) => q.verificationStatus === 'verified' || q.verificationStatus === 'approved'
    ),
    ...BASE_QUESTION_BANK,
  ];

  const availableTests = [
    {
      id: `quick-all-${profile.academicYear}`,
      title: 'Quick Multi-Subject Revision',
      testType: 'Quick Test',
      subjectId: 'all',
      minutes: 10,
      questions: combinedPool.slice(0, 8),
    },
    ...subjects
      .map((s) => ({
        id: `subj-${s.id}-${profile.academicYear}`,
        title: `${s.name} Practice Test`,
        testType: 'Subject Test',
        subjectId: s.id,
        minutes: 12,
        questions: combinedPool.filter((q) => q.subjectId === s.id),
      }))
      .filter((t) => t.questions.length > 0),
  ];

  return (
    <div className="space-y-8 text-left">
      <div>
        <p className="text-xs font-medium text-[#737987] dark:text-slate-400 mb-1">
          Timed mock assessments · Session {profile.academicYear}
        </p>
        <h1 className="text-[28px] font-bold tracking-tight text-[#171923] dark:text-white">
          Tests
        </h1>
      </div>

      {summary && (
        <div className="p-6 rounded-2xl bg-white dark:bg-[#171A24] border border-[#4F46E5]/30 space-y-4">
          <h2 className="text-lg font-semibold text-[#171923] dark:text-white">
            Result: {summary.testTitle}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-[#737987]">Marks</p>
              <p className="text-2xl font-bold tabular-nums text-[#171923] dark:text-white">
                {summary.scoredMarks}/{summary.totalMarks}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#737987]">Accuracy</p>
              <p className="text-2xl font-bold tabular-nums text-[#16865B]">
                {summary.accuracyPercent}%
              </p>
            </div>
            <div>
              <p className="text-xs text-[#737987]">Correct / Wrong</p>
              <p className="text-lg font-semibold tabular-nums flex items-center gap-3 mt-1">
                <span className="inline-flex items-center gap-1 text-[#16865B]">
                  <CheckCircle2 className="w-4 h-4" />
                  {summary.correctCount}
                </span>
                <span className="inline-flex items-center gap-1 text-[#D94848]">
                  <XCircle className="w-4 h-4" />
                  {summary.incorrectCount}
                </span>
              </p>
            </div>
            <div>
              <p className="text-xs text-[#737987]">Time taken</p>
              <p className="text-2xl font-bold tabular-nums text-[#171923] dark:text-white">
                {summary.timeSpentSeconds}s
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {availableTests.map((t) => (
          <div
            key={t.id}
            className="p-6 rounded-2xl bg-white dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#262B3A] flex flex-col justify-between gap-4"
          >
            <div>
              <p className="text-xs text-[#737987] dark:text-slate-400 mb-1">
                {t.testType} · {t.questions.length} questions · {t.minutes} min
              </p>
              <h2 className="text-lg font-semibold text-[#171923] dark:text-white">
                {t.title}
              </h2>
            </div>
            <div>
              <Button
                size="sm"
                icon={<Play className="w-3.5 h-3.5" strokeWidth={1.75} />}
                onClick={() => startTest(t)}
              >
                Start test
              </Button>
            </div>
          </div>
        ))}
      </div>

      <section className="pt-6 border-t border-[#E7E9EF] dark:border-[#222736] space-y-4">
        <h2 className="text-lg font-semibold text-[#171923] dark:text-white">
          Test history
        </h2>
        {testResults.length === 0 ? (
          <p className="text-sm text-[#737987] dark:text-slate-400">
            No tests completed yet.
          </p>
        ) : (
          <div className="overflow-x-auto border border-[#E7E9EF] dark:border-[#262B3A] rounded-2xl bg-white dark:bg-[#171A24]">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-[#E7E9EF] dark:border-[#262B3A] text-xs text-[#737987] dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Test</th>
                  <th className="px-5 py-3 font-medium">Session</th>
                  <th className="px-5 py-3 font-medium">Score</th>
                  <th className="px-5 py-3 font-medium">Accuracy</th>
                  <th className="px-5 py-3 font-medium">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E9EF] dark:divide-[#262B3A]">
                {testResults.map((tr) => (
                  <tr key={tr.id}>
                    <td className="px-5 py-3.5 font-medium text-[#171923] dark:text-white">
                      {tr.testTitle}
                    </td>
                    <td className="px-5 py-3.5 text-[#737987] dark:text-slate-400 tabular-nums">
                      {tr.academicYear}
                    </td>
                    <td className="px-5 py-3.5 tabular-nums text-[#171923] dark:text-slate-200">
                      {tr.scoredMarks}/{tr.totalMarks}
                    </td>
                    <td className="px-5 py-3.5 tabular-nums font-medium text-[#16865B]">
                      {tr.accuracyPercent}%
                    </td>
                    <td className="px-5 py-3.5 tabular-nums text-[#737987] dark:text-slate-400">
                      {tr.timeSpentSeconds}s
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
