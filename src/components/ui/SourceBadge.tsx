import React, { useState } from 'react';
import { Info, ShieldCheck, X } from 'lucide-react';
import { getSourceMeta } from '../../lib/questionQuality';
import type { QuestionItem } from '../../types';

interface SourceBadgeProps {
  question: QuestionItem;
}

export const SourceBadge: React.FC<SourceBadgeProps> = ({ question }) => {
  const [open, setOpen] = useState(false);
  const meta = getSourceMeta(question.sourceType);
  const badgeLabel =
    question.sourceYear && (question.sourceType === 'PYQ' || question.sourceType === 'BOARD_PAPER')
      ? `${meta.shortLabel} · ${question.sourceYear}`
      : question.sourceType === 'SAMPLE_PAPER'
        ? `${meta.shortLabel} · ${question.academicYear}`
        : meta.shortLabel;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-medium whitespace-nowrap cursor-pointer transition-opacity hover:opacity-85 ${meta.toneClass}`}
      >
        {meta.official ? (
          <ShieldCheck className="w-3 h-3 shrink-0" strokeWidth={2} />
        ) : (
          <Info className="w-3 h-3 shrink-0" strokeWidth={2} />
        )}
        <span>{badgeLabel}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="source-modal-title"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#2A3042] rounded-2xl p-6 text-left space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#737987] dark:text-slate-400">
                  Source Identity
                </p>
                <h3
                  id="source-modal-title"
                  className="text-lg font-semibold text-[#171923] dark:text-white"
                >
                  {meta.fullLabel}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close source info"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-[#737987] hover:bg-[#F7F8FC] dark:hover:bg-[#1E2230] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <dl className="divide-y divide-[#E7E9EF] dark:divide-[#262B3A] border border-[#E7E9EF] dark:border-[#262B3A] rounded-xl text-xs">
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <dt className="text-[#737987]">Category</dt>
                <dd className="font-medium text-[#171923] dark:text-white">{question.sourceType}</dd>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <dt className="text-[#737987]">Title</dt>
                <dd className="font-medium text-[#171923] dark:text-white text-right">
                  {question.sourceTitle || meta.fullLabel}
                </dd>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <dt className="text-[#737987]">Academic Session</dt>
                <dd className="font-medium tabular-nums text-[#171923] dark:text-white">
                  {question.academicYear}
                </dd>
              </div>
              {question.sourceYear && (
                <div className="px-4 py-2.5 flex justify-between gap-4">
                  <dt className="text-[#737987]">Exam Year</dt>
                  <dd className="font-medium tabular-nums text-[#171923] dark:text-white">
                    {question.sourceYear}
                  </dd>
                </div>
              )}
              {question.paperCode && (
                <div className="px-4 py-2.5 flex justify-between gap-4">
                  <dt className="text-[#737987]">Paper Code</dt>
                  <dd className="font-mono text-[#171923] dark:text-white">{question.paperCode}</dd>
                </div>
              )}
              {question.questionNumber && (
                <div className="px-4 py-2.5 flex justify-between gap-4">
                  <dt className="text-[#737987]">Question #</dt>
                  <dd className="font-mono text-[#171923] dark:text-white">{question.questionNumber}</dd>
                </div>
              )}
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <dt className="text-[#737987]">Verification</dt>
                <dd className="font-medium capitalize text-[#171923] dark:text-white">
                  {question.verificationStatus || 'reviewed'}
                </dd>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <dt className="text-[#737987]">Syllabus Status</dt>
                <dd className="font-medium text-[#16865B]">
                  {question.syllabusStatus === 'out_of_syllabus'
                    ? 'Out of current syllabus'
                    : 'Current syllabus'}
                </dd>
              </div>
              {question.sourceReference && (
                <div className="px-4 py-2.5 flex justify-between gap-4">
                  <dt className="text-[#737987]">Reference</dt>
                  <dd className="text-[#171923] dark:text-white text-right truncate max-w-[200px]">
                    {question.sourceReference}
                  </dd>
                </div>
              )}
            </dl>

            <p className="text-xs text-[#737987] dark:text-slate-400 leading-relaxed">
              {meta.official
                ? 'Source attribution is populated only from verified records.'
                : 'AI-generated and independent drill questions are kept strictly separate from official CBSE board papers and PYQs.'}
            </p>
          </div>
        </div>
      )}
    </>
  );
};
