import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Circle,
  Loader2,
  MessageSquare,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import { getSubjectsForClass } from '../../data/cbseCurriculum';
import type {
  ChapterProgress,
  MistakeEntry,
  NavSection,
  QuestionAttempt,
  StudyPlanTask,
  TestResult,
  UserProfile,
} from '../../types';
import { Button } from '../ui/Button';
import { DinoMascot } from '../ui/DinoMascot';

interface DashboardViewProps {
  profile: UserProfile;
  attempts: QuestionAttempt[];
  mistakes: MistakeEntry[];
  chapterProgress: ChapterProgress[];
  testResults: TestResult[];
  studyTasks: StudyPlanTask[];
  onNavigate: (section: NavSection, subjectId?: string, chapterId?: string) => void;
  onGenerateStudyPlan: () => Promise<void>;
  onToggleTask: (taskId: string, completed: boolean) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  planLoading: boolean;
  planError: string | null;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  attempts,
  mistakes,
  chapterProgress,
  testResults,
  studyTasks,
  onNavigate,
  onGenerateStudyPlan,
  onToggleTask,
  onDeleteTask,
  planLoading,
  planError,
}) => {
  const subjects = useMemo(
    () => getSubjectsForClass(profile.studentClass, profile.stream),
    [profile.studentClass, profile.stream]
  );
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

  const sessionAttempts = useMemo(
    () => attempts.filter((a) => a.academicYear === profile.academicYear),
    [attempts, profile.academicYear]
  );
  const correctCount = sessionAttempts.filter((a) => a.isCorrect).length;
  const accuracy =
    sessionAttempts.length > 0 ? Math.round((correctCount / sessionAttempts.length) * 100) : null;

  const unresolvedMistakes = useMemo(
    () =>
      mistakes.filter((m) => m.academicYear === profile.academicYear && m.status === 'unresolved'),
    [mistakes, profile.academicYear]
  );

  const subjectStats = useMemo(() => {
    return subjects.map((subj) => {
      const relevant = chapterProgress.filter(
        (p) => p.academicYear === profile.academicYear && p.subjectId === subj.id
      );
      const totalChapters = subj.chapters.length || 1;
      const avg =
        relevant.length > 0
          ? Math.round(
              relevant.reduce((acc, p) => acc + p.masteryPercent, 0) / totalChapters
            )
          : 0;
      return { subject: subj, mastery: avg, trackedCount: relevant.length };
    });
  }, [subjects, chapterProgress, profile.academicYear]);

  const overallProgress = useMemo(() => {
    if (subjectStats.length === 0) return 0;
    const sum = subjectStats.reduce((acc, s) => acc + s.mastery, 0);
    return Math.round(sum / subjectStats.length);
  }, [subjectStats]);

  const weakChapters = useMemo(() => {
    return chapterProgress
      .filter((p) => p.academicYear === profile.academicYear && p.masteryPercent < 60)
      .sort((a, b) => a.masteryPercent - b.masteryPercent)
      .slice(0, 3)
      .map((p) => {
        const subj = subjects.find((s) => s.id === p.subjectId);
        const chap = subj?.chapters.find((c) => c.id === p.chapterId);
        return {
          ...p,
          subjectName: subj?.name || p.subjectId,
          chapterTitle: chap?.title || p.chapterId,
        };
      });
  }, [chapterProgress, profile.academicYear, subjects]);

  const daysUntilExam = useMemo(() => {
    if (!profile.examDate) return null;
    const diff = new Date(profile.examDate).getTime() - Date.now();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }, [profile.examDate]);

  const firstName = profile.displayName.split(' ')[0] || 'Student';
  const sessionTasks = studyTasks.filter((t) => t.academicYear === profile.academicYear);

  return (
    <div className="space-y-8 text-left">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-[#E7E9EF] dark:border-[#222736]">
        <div>
          <p className="text-xs font-medium text-[#737987] dark:text-slate-400 mb-1">
            Class {profile.studentClass} · Session {profile.academicYear}
          </p>
          <h1 className="text-[28px] font-bold tracking-tight text-[#171923] dark:text-white">
            Good to see you, {firstName}
          </h1>
          <p className="text-sm text-[#737987] dark:text-slate-400 mt-1">
            {sessionAttempts.length === 0
              ? 'Start your first practice session or chapter note to build real progress.'
              : `${sessionAttempts.length} questions attempted this session · ${unresolvedMistakes.length} mistake${
                  unresolvedMistakes.length === 1 ? '' : 's'
                } to review.`}
          </p>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <DinoMascot
            mood={
              unresolvedMistakes.length > 3
                ? 'encourage'
                : sessionAttempts.length > 0 && (accuracy ?? 0) >= 75
                  ? 'celebrate'
                  : 'idle'
            }
            size="sm"
          />
          <Button
            variant="secondary"
            icon={<MessageSquare className="w-4 h-4" strokeWidth={1.75} />}
            onClick={() => onNavigate('tutor')}
          >
            Ask Dino Tutor
          </Button>
        </div>
      </div>

      {/* Key Metrics (100% real user data — empty states shown cleanly) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#262B3A] rounded-2xl p-5">
          <p className="text-xs text-[#737987] dark:text-slate-400 mb-2">Overall progress</p>
          <p className="text-2xl font-bold tabular-nums text-[#171923] dark:text-white">
            {overallProgress}%
          </p>
          <div className="mt-3 h-1.5 w-full rounded-full bg-[#F7F8FC] dark:bg-[#222736] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#4F46E5] transition-all duration-300"
              style={{ width: `${overallProgress}%` }}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#262B3A] rounded-2xl p-5">
          <p className="text-xs text-[#737987] dark:text-slate-400 mb-2">Practice accuracy</p>
          <p className="text-2xl font-bold tabular-nums text-[#171923] dark:text-white">
            {accuracy === null ? '—' : `${accuracy}%`}
          </p>
          <p className="text-xs text-[#737987] dark:text-slate-400 mt-2">
            {sessionAttempts.length === 0
              ? 'No attempts yet'
              : `${correctCount} of ${sessionAttempts.length} correct`}
          </p>
        </div>

        <div className="bg-white dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#262B3A] rounded-2xl p-5">
          <p className="text-xs text-[#737987] dark:text-slate-400 mb-2">Daily streak</p>
          <p className="text-2xl font-bold tabular-nums text-[#171923] dark:text-white">
            {profile.streakDays} {profile.streakDays === 1 ? 'day' : 'days'}
          </p>
          <p className="text-xs text-[#737987] dark:text-slate-400 mt-2 tabular-nums">
            {profile.totalPoints} learning points
          </p>
        </div>

        <div className="bg-white dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#262B3A] rounded-2xl p-5">
          <p className="text-xs text-[#737987] dark:text-slate-400 mb-2">Exam countdown</p>
          <p className="text-2xl font-bold tabular-nums text-[#171923] dark:text-white">
            {daysUntilExam === null
              ? 'Not set'
              : daysUntilExam > 0
                ? `${daysUntilExam}d`
                : 'Today'}
          </p>
          <p className="text-xs text-[#737987] dark:text-slate-400 mt-2">
            {profile.examDate ? `Target ${profile.examDate}` : 'Set date in Profile'}
          </p>
        </div>
      </div>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Today's Study Plan */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[#171923] dark:text-white">
                Today's study plan
              </h2>
              <p className="text-xs text-[#737987] dark:text-slate-400">
                Daily goal: {profile.dailyTargetMinutes} minutes
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              loading={planLoading}
              icon={<Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />}
              onClick={onGenerateStudyPlan}
            >
              Generate AI Plan
            </Button>
          </div>

          {planError && (
            <p className="text-sm text-[#D94848]" role="alert">
              {planError}
            </p>
          )}

          {sessionTasks.length === 0 ? (
            <div className="bg-[#F7F8FC] dark:bg-[#131620] border border-[#E7E9EF] dark:border-[#262B3A] rounded-2xl p-8">
              <Calendar className="w-5 h-5 text-[#737987] mb-3" strokeWidth={1.75} />
              <p className="text-sm font-medium text-[#171923] dark:text-white mb-1">
                No study tasks planned yet
              </p>
              <p className="text-sm text-[#737987] dark:text-slate-400 mb-4">
                Generate a personalised daily plan based on your weak chapters and exam date.
              </p>
              <Button size="sm" onClick={onGenerateStudyPlan} loading={planLoading}>
                Create study plan
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-[#E7E9EF] dark:divide-[#262B3A] border border-[#E7E9EF] dark:border-[#262B3A] rounded-2xl bg-white dark:bg-[#171A24]">
              {sessionTasks.slice(0, 6).map((task) => (
                <div
                  key={task.id}
                  className="p-4 flex items-center justify-between gap-4"
                >
                  <button
                    type="button"
                    disabled={busyTaskId === task.id}
                    onClick={async () => {
                      setBusyTaskId(task.id);
                      try {
                        await onToggleTask(task.id, !task.completed);
                      } finally {
                        setBusyTaskId(null);
                      }
                    }}
                    className="flex items-start gap-3 text-left flex-1 min-w-0 cursor-pointer"
                  >
                    {busyTaskId === task.id ? (
                      <Loader2 className="w-5 h-5 text-[#4F46E5] animate-spin mt-0.5 shrink-0" />
                    ) : task.completed ? (
                      <CheckCircle2
                        className="w-5 h-5 text-[#16865B] mt-0.5 shrink-0"
                        strokeWidth={1.75}
                      />
                    ) : (
                      <Circle
                        className="w-5 h-5 text-[#737987] mt-0.5 shrink-0"
                        strokeWidth={1.75}
                      />
                    )}
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          task.completed
                            ? 'line-through text-[#737987] dark:text-slate-500'
                            : 'text-[#171923] dark:text-white'
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="text-xs text-[#737987] dark:text-slate-400 mt-0.5 tabular-nums">
                        {task.subjectId} · {task.targetMinutes} min ·{' '}
                        {task.source === 'ai' ? 'AI estimate' : 'Custom'}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label="Remove task"
                    onClick={() => onDeleteTask(task.id)}
                    className="p-2 rounded-lg text-[#737987] hover:text-[#D94848] hover:bg-[#F7F8FC] dark:hover:bg-[#1E2230] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Weak Chapters & Quick Actions */}
        <section className="lg:col-span-5 space-y-6">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-[#171923] dark:text-white">
                Focus areas
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('mistakes')}
                className="text-xs font-medium text-[#4F46E5] dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Mistake Notebook ({unresolvedMistakes.length})
              </button>
            </div>

            {weakChapters.length === 0 ? (
              <div className="p-6 rounded-2xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24]">
                <p className="text-sm text-[#737987] dark:text-slate-400 leading-relaxed mb-4">
                  No weak chapters flagged yet. Complete a few practice questions and Dino Scholar
                  will highlight topics needing revision.
                </p>
                <Button
                  size="sm"
                  icon={<Target className="w-4 h-4" strokeWidth={1.75} />}
                  onClick={() => onNavigate('practice')}
                >
                  Start practicing
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {weakChapters.map((wc) => (
                  <button
                    key={wc.id}
                    type="button"
                    onClick={() => onNavigate('practice', wc.subjectId, wc.chapterId)}
                    className="w-full p-4 rounded-xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24] hover:border-[#4F46E5]/50 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs text-[#737987] dark:text-slate-400">
                        {wc.subjectName}
                      </p>
                      <p className="text-sm font-medium text-[#171923] dark:text-white truncate">
                        {wc.chapterTitle}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-semibold tabular-nums text-[#D58A20]">
                        {wc.masteryPercent}%
                      </span>
                      <ArrowRight className="w-4 h-4 text-[#737987]" strokeWidth={1.75} />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[#E7E9EF] dark:border-[#262B3A]">
            <h3 className="text-sm font-semibold text-[#171923] dark:text-white mb-3">
              Recent test results
            </h3>
            {testResults.length === 0 ? (
              <p className="text-sm text-[#737987] dark:text-slate-400">
                No tests completed yet.
              </p>
            ) : (
              <div className="space-y-2">
                {testResults.slice(0, 3).map((tr) => (
                  <div
                    key={tr.id}
                    className="flex items-center justify-between text-sm py-2 border-b border-[#E7E9EF]/70 dark:border-[#222736] last:border-b-0"
                  >
                    <span className="text-[#171923] dark:text-slate-200 truncate pr-4">
                      {tr.testTitle}
                    </span>
                    <span className="tabular-nums font-medium text-[#16865B] shrink-0">
                      {tr.scoredMarks}/{tr.totalMarks} ({tr.accuracyPercent}%)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Subject Progress Strip */}
      <section className="pt-6 border-t border-[#E7E9EF] dark:border-[#222736]">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-[#171923] dark:text-white">
            Your subjects
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('learn')}
            className="text-sm font-medium text-[#4F46E5] dark:text-indigo-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" strokeWidth={1.75} />
            Open curriculum
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {subjectStats.map(({ subject, mastery, trackedCount }) => (
            <button
              key={subject.id}
              type="button"
              onClick={() => onNavigate('learn', subject.id)}
              className="group bg-white dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#262B3A] rounded-2xl overflow-hidden text-left hover:border-[#4F46E5]/50 transition-colors cursor-pointer"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#F7F8FC] dark:bg-[#1C2030]">
                <img
                  src={subject.thumbnail}
                  alt={subject.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-5">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <h3 className="text-base font-semibold text-[#171923] dark:text-white">
                    {subject.name}
                  </h3>
                  <span className="text-xs font-medium tabular-nums text-[#737987] dark:text-slate-400">
                    {trackedCount > 0 ? `${mastery}%` : 'Not started'}
                  </span>
                </div>
                <p className="text-xs text-[#737987] dark:text-slate-400 mb-3">
                  {subject.chapters.length} chapters
                </p>
                <div className="h-1.5 w-full rounded-full bg-[#F7F8FC] dark:bg-[#222736] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#4F46E5] transition-all duration-300"
                    style={{ width: `${mastery}%` }}
                  />
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
