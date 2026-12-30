import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { getSubjectsForClass } from '../data/cbseCurriculum';
import type { AcademicYear, PreferredLanguage, StudentClass, UserProfile } from '../types';
import { Button } from './ui/Button';
import { DinoMascot } from './ui/DinoMascot';

interface OnboardingFlowProps {
  profile: UserProfile;
  onComplete: (updates: Partial<UserProfile>) => Promise<void>;
}

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({ profile, onComplete }) => {
  const [step, setStep] = useState(1);
  const [studentClass, setStudentClass] = useState<StudentClass>(profile.studentClass || '10');
  const [academicYear, setAcademicYear] = useState<AcademicYear>(profile.academicYear || '2026-27');
  const [preferredLanguage, setPreferredLanguage] = useState<PreferredLanguage>(
    profile.preferredLanguage || 'en'
  );
  const [dailyTargetMinutes, setDailyTargetMinutes] = useState(profile.dailyTargetMinutes || 60);
  const [examDate, setExamDate] = useState(profile.examDate || '2027-02-15');
  const [saving, setSaving] = useState(false);

  const handleFinish = async () => {
    setSaving(true);
    try {
      const subjects = getSubjectsForClass(studentClass).map((s) => s.id);
      await onComplete({
        studentClass,
        academicYear,
        preferredLanguage,
        selectedSubjects: subjects,
        dailyTargetMinutes,
        examDate,
        onboardingCompleted: true,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FC] dark:bg-[#0F1117] flex items-center justify-center p-6">
      <div className="w-full max-w-xl bg-white dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#262B3A] rounded-2xl p-8 text-left">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div className="text-xs font-medium text-[#737987] dark:text-slate-400">
            Step {step} of 3
          </div>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className={`h-1.5 w-8 rounded-full transition-colors ${
                  n <= step ? 'bg-[#4F46E5]' : 'bg-[#E7E9EF] dark:bg-[#2A3042]'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-4 mb-8">
          <DinoMascot mood={step === 3 ? 'celebrate' : 'welcome'} size="sm" />
          <div>
            <h1 className="text-2xl font-bold text-[#171923] dark:text-white">
              {step === 1 && 'Choose your class'}
              {step === 2 && 'Session and language'}
              {step === 3 && 'Set your study target'}
            </h1>
            <p className="text-sm text-[#737987] dark:text-slate-400">
              {step === 1 && `Welcome, ${profile.displayName}. You can change this later in Profile.`}
              {step === 2 && 'Keep syllabus, notes, and mock papers matched to your exam year.'}
              {step === 3 && 'Used to shape your daily study plan and exam countdown.'}
            </p>
          </div>
        </div>

        {step === 1 && (
          <div className="grid grid-cols-2 gap-4 mb-8">
            {(['9', '10', '11', '12'] as StudentClass[]).map((cls) => {
              const selected = studentClass === cls;
              return (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setStudentClass(cls)}
                  className={`p-5 rounded-xl border text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#4F46E5] bg-[#4F46E5]/5 dark:bg-indigo-500/10'
                      : 'border-[#E7E9EF] dark:border-[#262B3A] hover:border-[#4F46E5]/40'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-lg font-semibold text-[#171923] dark:text-white">
                      Class {cls}
                    </span>
                    {selected && <Check className="w-4 h-4 text-[#4F46E5]" strokeWidth={2} />}
                  </div>
                  <p className="text-xs text-[#737987] dark:text-slate-400">
                    {cls === '10'
                      ? 'Full 6-subject curriculum'
                      : cls === '9'
                        ? 'Standard & Advanced path'
                        : 'Core syllabus scaffold'}
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6 mb-8">
            <div>
              <label className="block text-sm font-medium text-[#171923] dark:text-slate-200 mb-2">
                Academic session
              </label>
              <div className="grid grid-cols-2 gap-3">
                {(['2026-27', '2027-28'] as AcademicYear[]).map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setAcademicYear(yr)}
                    className={`h-12 px-4 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                      academicYear === yr
                        ? 'border-[#4F46E5] bg-[#4F46E5]/5 text-[#4F46E5] dark:text-indigo-300'
                        : 'border-[#E7E9EF] dark:border-[#262B3A] text-[#171923] dark:text-slate-200'
                    }`}
                  >
                    {yr}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#171923] dark:text-slate-200 mb-2">
                Preferred explanation language
              </label>
              <div className="grid grid-cols-3 gap-3">
                {(
                  [
                    { id: 'en', label: 'English' },
                    { id: 'hi', label: 'हिंदी' },
                    { id: 'hinglish', label: 'Hinglish' },
                  ] as const
                ).map((lang) => (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => setPreferredLanguage(lang.id)}
                    className={`h-12 px-3 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                      preferredLanguage === lang.id
                        ? 'border-[#4F46E5] bg-[#4F46E5]/5 text-[#4F46E5] dark:text-indigo-300'
                        : 'border-[#E7E9EF] dark:border-[#262B3A] text-[#171923] dark:text-slate-200'
                    }`}
                  >
                    {lang.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6 mb-8">
            <div>
              <label
                htmlFor="daily-target"
                className="flex items-center justify-between text-sm font-medium text-[#171923] dark:text-slate-200 mb-2"
              >
                <span>Daily study target</span>
                <span className="tabular-nums text-[#4F46E5] dark:text-indigo-400">
                  {dailyTargetMinutes} minutes
                </span>
              </label>
              <input
                id="daily-target"
                type="range"
                min={20}
                max={240}
                step={10}
                value={dailyTargetMinutes}
                onChange={(e) => setDailyTargetMinutes(Number(e.target.value))}
                className="w-full accent-[#4F46E5]"
              />
            </div>

            <div>
              <label
                htmlFor="exam-date"
                className="block text-sm font-medium text-[#171923] dark:text-slate-200 mb-2"
              >
                Target examination date
              </label>
              <input
                id="exam-date"
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full h-11 px-4 rounded-xl border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#0F1117] text-sm text-[#171923] dark:text-white"
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-4 pt-4 border-t border-[#E7E9EF] dark:border-[#262B3A]">
          {step > 1 ? (
            <Button
              variant="secondary"
              onClick={() => setStep(step - 1)}
              icon={<ArrowLeft className="w-4 h-4" strokeWidth={1.75} />}
            >
              Back
            </Button>
          ) : (
            <div />
          )}

          {step < 3 ? (
            <Button
              onClick={() => setStep(step + 1)}
              icon={<ArrowRight className="w-4 h-4" strokeWidth={1.75} />}
            >
              Continue
            </Button>
          ) : (
            <Button onClick={handleFinish} loading={saving}>
              Start Learning
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
