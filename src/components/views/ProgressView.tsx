import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getSubjectsForClass } from '../../data/cbseCurriculum';
import type { ChapterProgress, QuestionAttempt, TestResult, UserProfile } from '../../types';

interface ProgressViewProps {
  profile: UserProfile;
  attempts: QuestionAttempt[];
  chapterProgress: ChapterProgress[];
  testResults: TestResult[];
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  profile,
  attempts,
  chapterProgress,
  testResults,
}) => {
  const subjects = useMemo(
    () => getSubjectsForClass(profile.studentClass, profile.stream),
    [profile.studentClass, profile.stream]
  );

  const sessionAttempts = useMemo(
    () => attempts.filter((a) => a.academicYear === profile.academicYear),
    [attempts, profile.academicYear]
  );

  const avgTime = useMemo(() => {
    if (sessionAttempts.length === 0) return null;
    const sum = sessionAttempts.reduce((acc, a) => acc + (a.timeSpentSeconds || 0), 0);
    return Math.round(sum / sessionAttempts.length);
  }, [sessionAttempts]);

  const subjectData = useMemo(() => {
    return subjects.map((subj) => {
      const relevant = chapterProgress.filter(
        (p) => p.academicYear === profile.academicYear && p.subjectId === subj.id
      );
      const mastery =
        relevant.length > 0
          ? Math.round(
              relevant.reduce((acc, p) => acc + p.masteryPercent, 0) / (subj.chapters.length || 1)
            )
          : 0;
      return {
        name: subj.shortName,
        mastery,
      };
    });
  }, [subjects, chapterProgress, profile.academicYear]);

  const testSeries = useMemo(() => {
    return [...testResults]
      .filter((t) => t.academicYear === profile.academicYear)
      .reverse()
      .map((t, idx) => ({
        name: `Test ${idx + 1}`,
        accuracy: t.accuracyPercent,
      }));
  }, [testResults, profile.academicYear]);

  const totalCorrect = sessionAttempts.filter((a) => a.isCorrect).length;
  const accuracy =
    sessionAttempts.length > 0 ? Math.round((totalCorrect / sessionAttempts.length) * 100) : null;

  return (
    <div className="space-y-8 text-left">
      <div>
        <p className="text-xs font-medium text-[#737987] dark:text-slate-400 mb-1">
          Class {profile.studentClass} · Session {profile.academicYear}
        </p>
        <h1 className="text-[28px] font-bold tracking-tight text-[#171923] dark:text-white">
          Your Progress
        </h1>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24]">
          <p className="text-xs text-[#737987] mb-1">Questions solved</p>
          <p className="text-2xl font-bold tabular-nums text-[#171923] dark:text-white">
            {sessionAttempts.length}
          </p>
        </div>
        <div className="p-5 rounded-2xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24]">
          <p className="text-xs text-[#737987] mb-1">Overall accuracy</p>
          <p className="text-2xl font-bold tabular-nums text-[#16865B]">
            {accuracy === null ? '—' : `${accuracy}%`}
          </p>
        </div>
        <div className="p-5 rounded-2xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24]">
          <p className="text-xs text-[#737987] mb-1">Avg time / question</p>
          <p className="text-2xl font-bold tabular-nums text-[#171923] dark:text-white">
            {avgTime === null ? '—' : `${avgTime}s`}
          </p>
        </div>
        <div className="p-5 rounded-2xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24]">
          <p className="text-xs text-[#737987] mb-1">Tests completed</p>
          <p className="text-2xl font-bold tabular-nums text-[#171923] dark:text-white">
            {testSeries.length}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24]">
          <h2 className="text-base font-semibold text-[#171923] dark:text-white mb-4">
            Subject mastery (%)
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E9EF" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#737987' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#737987' }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="mastery" fill="#4F46E5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-6 rounded-2xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24]">
          <h2 className="text-base font-semibold text-[#171923] dark:text-white mb-4">
            Test accuracy trend (%)
          </h2>
          {testSeries.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-[#737987] dark:text-slate-400">
              Complete a test to see your score history chart.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={testSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E9EF" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#737987' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#737987' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Line type="monotone" dataKey="accuracy" stroke="#16865B" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#171923] dark:text-white">
          Chapter mastery details
        </h2>
        {chapterProgress.filter((p) => p.academicYear === profile.academicYear).length === 0 ? (
          <p className="text-sm text-[#737987] dark:text-slate-400">
            Your chapter progress will appear here as you read notes and answer questions.
          </p>
        ) : (
          <div className="overflow-x-auto border border-[#E7E9EF] dark:border-[#262B3A] rounded-2xl bg-white dark:bg-[#171A24]">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-[#E7E9EF] dark:border-[#262B3A] text-xs text-[#737987]">
                <tr>
                  <th className="px-5 py-3 font-medium">Subject</th>
                  <th className="px-5 py-3 font-medium">Chapter</th>
                  <th className="px-5 py-3 font-medium">Notes</th>
                  <th className="px-5 py-3 font-medium">Attempted</th>
                  <th className="px-5 py-3 font-medium">Mastery</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E9EF] dark:divide-[#262B3A]">
                {chapterProgress
                  .filter((p) => p.academicYear === profile.academicYear)
                  .map((p) => (
                    <tr key={p.id}>
                      <td className="px-5 py-3 font-medium text-[#171923] dark:text-white">
                        {p.subjectId}
                      </td>
                      <td className="px-5 py-3 text-[#737987] dark:text-slate-300">
                        {p.chapterId}
                      </td>
                      <td className="px-5 py-3 text-[#737987] dark:text-slate-300">
                        {p.notesRead ? 'Read' : 'Pending'}
                      </td>
                      <td className="px-5 py-3 tabular-nums text-[#171923] dark:text-slate-200">
                        {p.questionsCorrect}/{p.questionsAttempted}
                      </td>
                      <td className="px-5 py-3 tabular-nums font-medium text-[#4F46E5] dark:text-indigo-400">
                        {p.masteryPercent}%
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
