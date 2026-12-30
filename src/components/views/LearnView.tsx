import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Download,
  MessageSquare,
  Target,
  Trash2,
} from 'lucide-react';
import { BASE_QUESTION_BANK, getSubjectsForClass } from '../../data/cbseCurriculum';
import type {
  BookmarkItem,
  ChapterProgress,
  OfflinePack,
  UserProfile,
} from '../../types';
import { Button } from '../ui/Button';

interface LearnViewProps {
  profile: UserProfile;
  initialSubjectId?: string;
  initialChapterId?: string;
  chapterProgress: ChapterProgress[];
  bookmarks: BookmarkItem[];
  offlinePacks: OfflinePack[];
  onMarkNotesRead: (subjectId: string, chapterId: string, read: boolean) => Promise<void>;
  onToggleBookmark: (item: {
    itemType: 'chapter';
    itemId: string;
    subjectId: string;
    chapterId: string;
    title: string;
    snippet: string;
  }) => Promise<void>;
  onDownloadPack: (pack: OfflinePack) => void;
  onRemovePack: (key: string) => void;
  onStartPractice: (subjectId: string, chapterId: string) => void;
  onAskTutor: (subjectId: string, chapterId: string) => void;
}

export const LearnView: React.FC<LearnViewProps> = ({
  profile,
  initialSubjectId,
  initialChapterId,
  chapterProgress,
  bookmarks,
  offlinePacks,
  onMarkNotesRead,
  onToggleBookmark,
  onDownloadPack,
  onRemovePack,
  onStartPractice,
  onAskTutor,
}) => {
  const subjects = useMemo(
    () => getSubjectsForClass(profile.studentClass, profile.stream),
    [profile.studentClass, profile.stream]
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(
    initialSubjectId || null
  );
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(
    initialChapterId || null
  );
  const [marking, setMarking] = useState(false);

  const selectedSubject = subjects.find((s) => s.id === selectedSubjectId) || null;
  const selectedChapter =
    selectedSubject?.chapters.find(
      (c) => c.id === selectedChapterId && c.academicYears.includes(profile.academicYear)
    ) || null;

  // Chapter Reading View (Screen 7)
  if (selectedSubject && selectedChapter) {
    const progress = chapterProgress.find(
      (p) =>
        p.academicYear === profile.academicYear &&
        p.subjectId === selectedSubject.id &&
        p.chapterId === selectedChapter.id
    );
    const isRead = Boolean(progress?.notesRead);
    const isBookmarked = bookmarks.some(
      (b) => b.itemType === 'chapter' && b.itemId === selectedChapter.id
    );
    const packKey = `${profile.academicYear}_${selectedSubject.id}_${selectedChapter.id}`;
    const isDownloaded = offlinePacks.some((p) => p.key === packKey);

    return (
      <div className="max-w-3xl text-left space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setSelectedChapterId(null)}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#737987] hover:text-[#171923] dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
            Back to {selectedSubject.name}
          </button>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              icon={
                isBookmarked ? (
                  <BookmarkCheck className="w-4 h-4 text-[#4F46E5]" strokeWidth={1.75} />
                ) : (
                  <Bookmark className="w-4 h-4" strokeWidth={1.75} />
                )
              }
              onClick={() =>
                onToggleBookmark({
                  itemType: 'chapter',
                  itemId: selectedChapter.id,
                  subjectId: selectedSubject.id,
                  chapterId: selectedChapter.id,
                  title: `${selectedSubject.shortName}: ${selectedChapter.title}`,
                  snippet: selectedChapter.summary,
                })
              }
            >
              {isBookmarked ? 'Saved' : 'Bookmark'}
            </Button>

            {isDownloaded ? (
              <Button
                size="sm"
                variant="secondary"
                icon={<Trash2 className="w-4 h-4 text-[#737987]" strokeWidth={1.75} />}
                onClick={() => onRemovePack(packKey)}
              >
                Offline saved
              </Button>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                icon={<Download className="w-4 h-4" strokeWidth={1.75} />}
                onClick={() => {
                  const questions = BASE_QUESTION_BANK.filter(
                    (q) => q.subjectId === selectedSubject.id && q.chapterId === selectedChapter.id
                  );
                  onDownloadPack({
                    key: packKey,
                    subjectId: selectedSubject.id,
                    chapterId: selectedChapter.id,
                    chapterTitle: selectedChapter.title,
                    academicYear: profile.academicYear,
                    downloadedAt: new Date().toISOString(),
                    summary: selectedChapter.summary,
                    keyPoints: selectedChapter.keyPoints,
                    formulasOrDates: selectedChapter.formulasOrDates,
                    questions,
                  });
                }}
              >
                Save offline
              </Button>
            )}
          </div>
        </div>

        <header className="pb-6 border-b border-[#E7E9EF] dark:border-[#222736]">
          <p className="text-xs font-medium text-[#4F46E5] dark:text-indigo-400 mb-2">
            {selectedSubject.name} · Chapter {selectedChapter.number} · Session {profile.academicYear}
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#171923] dark:text-white mb-3">
            {selectedChapter.title}
          </h1>
          <p className="text-base text-[#737987] dark:text-slate-400 leading-relaxed">
            {selectedChapter.summary}
          </p>
          <p className="text-xs text-[#737987] dark:text-slate-400 mt-3">
            {selectedChapter.weightageNote} · Estimated {selectedChapter.estimatedMinutes} minutes
          </p>
        </header>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-[#171923] dark:text-white">
            Core concepts
          </h2>
          <ul className="space-y-3 text-[15px] text-[#171923] dark:text-slate-200 leading-relaxed">
            {selectedChapter.keyPoints.map((pt, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 p-4 rounded-xl bg-[#F7F8FC] dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#262B3A]"
              >
                <span className="text-xs font-semibold tabular-nums text-[#4F46E5] dark:text-indigo-400 mt-1 shrink-0">
                  0{idx + 1}
                </span>
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </section>

        {selectedChapter.formulasOrDates && selectedChapter.formulasOrDates.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-[#171923] dark:text-white">
              Key formulas, equations &amp; dates
            </h2>
            <div className="divide-y divide-[#E7E9EF] dark:divide-[#262B3A] border border-[#E7E9EF] dark:border-[#262B3A] rounded-2xl bg-white dark:bg-[#171A24]">
              {selectedChapter.formulasOrDates.map((line, idx) => (
                <div
                  key={idx}
                  className="px-5 py-3.5 font-mono text-sm text-[#171923] dark:text-slate-100"
                >
                  {line}
                </div>
              ))}
            </div>
          </section>
        )}

        {selectedChapter.example && (
          <section className="space-y-3 p-6 rounded-2xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24]">
            <h2 className="text-base font-semibold text-[#171923] dark:text-white">
              Worked example
            </h2>
            <p className="text-sm font-medium text-[#171923] dark:text-slate-100">
              {selectedChapter.example.question}
            </p>
            <p className="text-sm text-[#737987] dark:text-slate-300 leading-relaxed pt-2 border-t border-[#E7E9EF] dark:border-[#222736]">
              {selectedChapter.example.solution}
            </p>
          </section>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-6 border-t border-[#E7E9EF] dark:border-[#222736]">
          <Button
            variant={isRead ? 'secondary' : 'primary'}
            loading={marking}
            icon={<CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />}
            onClick={async () => {
              setMarking(true);
              try {
                await onMarkNotesRead(selectedSubject.id, selectedChapter.id, !isRead);
              } finally {
                setMarking(false);
              }
            }}
          >
            {isRead ? 'Marked as read' : 'Mark notes read'}
          </Button>
          <Button
            variant="secondary"
            icon={<Target className="w-4 h-4" strokeWidth={1.75} />}
            onClick={() => onStartPractice(selectedSubject.id, selectedChapter.id)}
          >
            Practise chapter
          </Button>
          <Button
            variant="tertiary"
            icon={<MessageSquare className="w-4 h-4" strokeWidth={1.75} />}
            onClick={() => onAskTutor(selectedSubject.id, selectedChapter.id)}
          >
            Explain with Dino Tutor
          </Button>
        </div>
      </div>
    );
  }

  // Chapter List View (Screen 6)
  if (selectedSubject) {
    const chapters = selectedSubject.chapters.filter((c) =>
      c.academicYears.includes(profile.academicYear)
    );
    return (
      <div className="space-y-8 text-left">
        <div>
          <button
            type="button"
            onClick={() => setSelectedSubjectId(null)}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#737987] hover:text-[#171923] dark:hover:text-white mb-4 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
            All subjects
          </button>
          <h1 className="text-3xl font-bold tracking-tight text-[#171923] dark:text-white mb-2">
            {selectedSubject.name}
          </h1>
          <p className="text-sm text-[#737987] dark:text-slate-400">
            Class {profile.studentClass} · Session {profile.academicYear}
            {selectedSubject.books ? ` · ${selectedSubject.books.join(', ')}` : ''}
          </p>
        </div>

        <div className="divide-y divide-[#E7E9EF] dark:divide-[#262B3A] border border-[#E7E9EF] dark:border-[#262B3A] rounded-2xl bg-white dark:bg-[#171A24]">
          {chapters.map((chapter) => {
            const prog = chapterProgress.find(
              (p) =>
                p.academicYear === profile.academicYear &&
                p.subjectId === selectedSubject.id &&
                p.chapterId === chapter.id
            );
            const mastery = prog?.masteryPercent || 0;
            const packKey = `${profile.academicYear}_${selectedSubject.id}_${chapter.id}`;
            const savedOffline = offlinePacks.some((p) => p.key === packKey);

            return (
              <div
                key={chapter.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="text-xs text-[#737987] dark:text-slate-400 mb-1">
                    Chapter {chapter.number}
                    {chapter.strand ? ` · ${chapter.strand}` : ''}
                    {savedOffline ? ' · Available offline' : ''}
                  </div>
                  <h2 className="text-base font-semibold text-[#171923] dark:text-white">
                    {chapter.title}
                  </h2>
                  <p className="text-xs text-[#737987] dark:text-slate-400 mt-1">
                    {chapter.weightageNote} · {chapter.estimatedMinutes} min
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right hidden sm:block">
                    <p className="text-xs font-medium tabular-nums text-[#171923] dark:text-white">
                      {prog ? `${mastery}% mastery` : 'Not started'}
                    </p>
                    {prog?.notesRead && (
                      <p className="text-xs text-[#16865B]">Notes read</p>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setSelectedChapterId(chapter.id)}
                  >
                    Open notes
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => onStartPractice(selectedSubject.id, chapter.id)}
                  >
                    Practice
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Subject Selection Grid (Screen 5)
  return (
    <div className="space-y-8 text-left">
      <div>
        <p className="text-xs font-medium text-[#737987] dark:text-slate-400 mb-1">
          Class {profile.studentClass} · Session {profile.academicYear}
        </p>
        <h1 className="text-[28px] font-bold tracking-tight text-[#171923] dark:text-white mb-2">
          Subjects
        </h1>
        <p className="text-sm text-[#737987] dark:text-slate-400">
          Select a subject to read notes, save offline study packs, or launch chapter practice.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {subjects.map((subject) => {
          const relevant = chapterProgress.filter(
            (p) => p.academicYear === profile.academicYear && p.subjectId === subject.id
          );
          const avg =
            relevant.length > 0
              ? Math.round(
                  relevant.reduce((acc, p) => acc + p.masteryPercent, 0) /
                    (subject.chapters.length || 1)
                )
              : 0;
          return (
            <button
              key={subject.id}
              type="button"
              onClick={() => setSelectedSubjectId(subject.id)}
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
                <div className="text-xs text-[#737987] dark:text-slate-400 mb-1">
                  {subject.chapters.length} chapters ·{' '}
                  {relevant.length > 0 ? `${avg}% mastery` : 'No progress yet'}
                </div>
                <h2 className="text-lg font-semibold text-[#171923] dark:text-white mb-1.5">
                  {subject.name}
                </h2>
                <p className="text-sm text-[#737987] dark:text-slate-400 leading-relaxed">
                  {subject.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {offlinePacks.length > 0 && (
        <section className="pt-6 border-t border-[#E7E9EF] dark:border-[#222736] space-y-4">
          <h2 className="text-lg font-semibold text-[#171923] dark:text-white">
            Downloaded offline packs ({offlinePacks.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {offlinePacks.map((pack) => (
              <div
                key={pack.key}
                className="p-4 rounded-xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24] flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#171923] dark:text-white truncate">
                    {pack.chapterTitle}
                  </p>
                  <p className="text-xs text-[#737987] dark:text-slate-400">
                    {pack.subjectId} · {pack.academicYear} · {pack.questions.length} saved questions
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setSelectedSubjectId(pack.subjectId);
                    setSelectedChapterId(pack.chapterId);
                  }}
                >
                  Read
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
