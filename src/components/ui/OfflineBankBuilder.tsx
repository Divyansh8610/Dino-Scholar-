import React, { useRef, useState } from 'react';
import { Database, Download, HardDrive, Square, Trash2 } from 'lucide-react';
import {
  clearOfflineQuestions,
  loadAllOfflineQuestions,
} from '../../lib/offlineBankDb';
import {
  buildAndStoreOfflineBank,
  type OfflineBuildProgress,
} from '../../lib/offlineQuestionGenerator';
import type { AcademicYear, StudentClass } from '../../types';
import { Button } from './Button';

interface OfflineBankBuilderProps {
  academicYear: AcademicYear;
  defaultClass: StudentClass;
  offlineCount: number;
  onBankUpdated: () => Promise<void>;
}

const TARGET_OPTIONS = [100, 500, 1000, 2000] as const;

export const OfflineBankBuilder: React.FC<OfflineBankBuilderProps> = ({
  academicYear,
  defaultClass,
  offlineCount,
  onBankUpdated,
}) => {
  const [selectedClass, setSelectedClass] = useState<StudentClass | 'All'>(defaultClass);
  const [perChapter, setPerChapter] = useState<(typeof TARGET_OPTIONS)[number]>(500);
  const [building, setBuilding] = useState(false);
  const [progress, setProgress] = useState<OfflineBuildProgress | null>(null);
  const stopRef = useRef(false);

  const handleBuild = async () => {
    stopRef.current = false;
    setBuilding(true);
    try {
      await buildAndStoreOfflineBank({
        academicYear,
        studentClassFilter: selectedClass,
        perChapterTarget: perChapter,
        onProgress: (p) => setProgress(p),
        shouldStop: () => stopRef.current,
      });
      await onBankUpdated();
    } finally {
      setBuilding(false);
    }
  };

  const handleExport = async () => {
    const all = await loadAllOfflineQuestions();
    const blob = new Blob([JSON.stringify(all)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dino-scholar-offline-bank-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClear = async () => {
    await clearOfflineQuestions();
    setProgress(null);
    await onBankUpdated();
  };

  const pct =
    progress && progress.totalChapters > 0
      ? Math.round((progress.chaptersDone / progress.totalChapters) * 100)
      : 0;

  return (
    <div className="p-5 rounded-2xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24] space-y-4 text-left">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#4F46E5]/10 text-[#4F46E5] dark:text-indigo-300 flex items-center justify-center shrink-0">
            <HardDrive className="w-4 h-4" strokeWidth={1.75} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#171923] dark:text-white">
              Offline Question Bank (Stored Inside App)
            </h3>
            <p className="text-xs text-[#737987] dark:text-slate-400 mt-0.5 leading-relaxed">
              Generate and save unique practice questions directly to IndexedDB on this device so Practice &amp; Tests work 100% offline with zero internet. Mathematically verified STEM/Commerce chapters generate up to 2,000 unique items each; theory chapters store honest NCERT concept drills.
            </p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="text-lg font-bold tabular-nums text-[#171923] dark:text-white">
            {offlineCount.toLocaleString()}
          </p>
          <p className="text-[11px] text-[#737987]">stored on device</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <select
          aria-label="Class to build offline"
          value={selectedClass}
          onChange={(e) => setSelectedClass(e.target.value as StudentClass | 'All')}
          disabled={building}
          className="h-9 px-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs"
        >
          <option value="All">All Classes (9–12)</option>
          <option value="9">Class 9</option>
          <option value="10">Class 10</option>
          <option value="11">Class 11</option>
          <option value="12">Class 12</option>
        </select>

        <select
          aria-label="Target questions per chapter"
          value={perChapter}
          onChange={(e) => setPerChapter(Number(e.target.value) as (typeof TARGET_OPTIONS)[number])}
          disabled={building}
          className="h-9 px-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-xs tabular-nums"
        >
          {TARGET_OPTIONS.map((n) => (
            <option key={n} value={n}>
              Up to {n.toLocaleString()} / chapter
            </option>
          ))}
        </select>

        {!building ? (
          <Button
            size="sm"
            onClick={() => void handleBuild()}
            icon={<Database className="w-3.5 h-3.5" />}
          >
            Build &amp; Store Offline Bank
          </Button>
        ) : (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              stopRef.current = true;
            }}
            icon={<Square className="w-3.5 h-3.5" />}
          >
            Stop
          </Button>
        )}

        {offlineCount > 0 && !building && (
          <>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void handleExport()}
              icon={<Download className="w-3.5 h-3.5" />}
            >
              Export JSON
            </Button>
            <Button
              size="sm"
              variant="tertiary"
              onClick={() => void handleClear()}
              icon={<Trash2 className="w-3.5 h-3.5 text-[#D94848]" />}
            >
              Clear
            </Button>
          </>
        )}
      </div>

      {progress && (
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-xs text-[#737987] dark:text-slate-400">
            <span className="truncate">{progress.currentChapterLabel}</span>
            <span className="tabular-nums shrink-0 ml-2">
              {progress.chaptersDone}/{progress.totalChapters} chapters · {progress.questionsSaved.toLocaleString()} saved
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#F1F3F8] dark:bg-[#232838] overflow-hidden">
            <div
              className="h-full bg-[#4F46E5] transition-all duration-200"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
