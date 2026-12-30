import React, { useMemo, useState } from 'react';
import { Bookmark, BookmarkCheck, CheckCircle2, RotateCcw } from 'lucide-react';
import type { MistakeEntry, UserProfile } from '../../types';
import { Button } from '../ui/Button';

interface MistakesViewProps {
  profile: UserProfile;
  mistakes: MistakeEntry[];
  onUpdateMistake: (
    mistakeId: string,
    updates: Partial<Pick<MistakeEntry, 'status' | 'bookmarked'>>
  ) => Promise<void>;
}

export const MistakesView: React.FC<MistakesViewProps> = ({
  profile,
  mistakes,
  onUpdateMistake,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'unresolved' | 'resolved'>('unresolved');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [revealedId, setRevealedId] = useState<string | null>(null);

  const sessionMistakes = useMemo(
    () => mistakes.filter((m) => m.academicYear === profile.academicYear),
    [mistakes, profile.academicYear]
  );

  const subjects = useMemo(
    () => Array.from(new Set(sessionMistakes.map((m) => m.subjectId))),
    [sessionMistakes]
  );

  const filtered = useMemo(() => {
    return sessionMistakes.filter(
      (m) =>
        (statusFilter === 'all' || m.status === statusFilter) &&
        (subjectFilter === 'all' || m.subjectId === subjectFilter)
    );
  }, [sessionMistakes, statusFilter, subjectFilter]);

  return (
    <div className="max-w-4xl space-y-6 text-left">
      <div>
        <p className="text-xs font-medium text-[#737987] dark:text-slate-400 mb-1">
          Session {profile.academicYear} · {sessionMistakes.filter((m) => m.status === 'unresolved').length} unresolved
        </p>
        <h1 className="text-[28px] font-bold tracking-tight text-[#171923] dark:text-white">
          Mistake Notebook
        </h1>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F7F8FC] dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#262B3A]">
          {(['unresolved', 'resolved', 'all'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize cursor-pointer ${
                statusFilter === s
                  ? 'bg-white dark:bg-[#222736] text-[#171923] dark:text-white shadow-sm'
                  : 'text-[#737987]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter by subject"
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="h-9 px-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-xs text-[#171923] dark:text-white"
        >
          <option value="all">All subjects</option>
          {subjects.map((sub) => (
            <option key={sub} value={sub}>
              {sub}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="p-8 rounded-2xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24]">
          <p className="text-sm font-medium text-[#171923] dark:text-white mb-1">
            No mistakes match this filter
          </p>
          <p className="text-sm text-[#737987] dark:text-slate-400">
            Any incorrect answer from Practice or Board Map Quiz is automatically recorded here for revision.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((m) => {
            const revealed = revealedId === m.id;
            return (
              <div
                key={m.id}
                className="p-6 rounded-2xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24] space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#737987] dark:text-slate-400">
                  <span>
                    {m.subjectId} · {m.topic || m.chapterId} · Failed {m.failedAttempts}× ·{' '}
                    {m.status === 'resolved' ? 'Understood' : 'Needs revision'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateMistake(m.id, { bookmarked: !m.bookmarked })}
                    className="inline-flex items-center gap-1 hover:text-[#4F46E5] cursor-pointer"
                  >
                    {m.bookmarked ? (
                      <>
                        <BookmarkCheck className="w-4 h-4 text-[#4F46E5]" /> Saved
                      </>
                    ) : (
                      <>
                        <Bookmark className="w-4 h-4" /> Save
                      </>
                    )}
                  </button>
                </div>

                <p className="text-base font-medium text-[#171923] dark:text-white whitespace-pre-line">
                  {m.questionText}
                </p>

                <div className="text-sm space-y-1">
                  {m.userAnswer && (
                    <p className="text-[#D94848]">Your previous answer: {m.userAnswer}</p>
                  )}
                  {revealed && (
                    <>
                      <p className="text-[#16865B] font-medium">
                        Correct answer: {m.correctAnswer}
                      </p>
                      {m.explanation && (
                        <p className="text-[#737987] dark:text-slate-300 pt-1 leading-relaxed">
                          {m.explanation}
                        </p>
                      )}
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E7E9EF] dark:border-[#222736]">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setRevealedId(revealed ? null : m.id)}
                  >
                    {revealed ? 'Hide solution' : 'View solution'}
                  </Button>
                  {m.status === 'unresolved' ? (
                    <Button
                      size="sm"
                      icon={<CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />}
                      onClick={() => onUpdateMistake(m.id, { status: 'resolved' })}
                    >
                      Mark understood
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="tertiary"
                      icon={<RotateCcw className="w-4 h-4" strokeWidth={1.75} />}
                      onClick={() => onUpdateMistake(m.id, { status: 'unresolved' })}
                    >
                      Move back to review
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
