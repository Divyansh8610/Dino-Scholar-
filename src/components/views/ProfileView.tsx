import React, { useEffect, useState } from 'react';
import { Cloud, Download, LogOut, Moon, RefreshCw, Sun, Trash2 } from 'lucide-react';
import { estimateOfflineStorageKB } from '../../lib/offlineStore';
import type {
  AcademicYear,
  OfflinePack,
  PendingSyncItem,
  PreferredLanguage,
  StudentClass,
  UserProfile,
} from '../../types';
import { Button } from '../ui/Button';
import { OfflineBankBuilder } from '../ui/OfflineBankBuilder';
import { PWAInstallButton } from '../ui/PWAInstallButton';

interface ProfileViewProps {
  profile: UserProfile;
  offlinePacks: OfflinePack[];
  syncQueue: PendingSyncItem[];
  offlineBankCount: number;
  isLocalMode?: boolean;
  onRefreshOfflineBank: () => Promise<void>;
  onSaveProfile: (updates: Partial<UserProfile>) => Promise<void>;
  onRemovePack: (key: string) => void;
  onSyncPending: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSignInCloud?: () => Promise<void>;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  offlinePacks,
  syncQueue,
  offlineBankCount,
  isLocalMode = false,
  onRefreshOfflineBank,
  onSaveProfile,
  onRemovePack,
  onSyncPending,
  onSignOut,
  onSignInCloud,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [studentClass, setStudentClass] = useState<StudentClass>(profile.studentClass);
  const [academicYear, setAcademicYear] = useState<AcademicYear>(profile.academicYear);
  const [preferredLanguage, setPreferredLanguage] = useState<PreferredLanguage>(
    profile.preferredLanguage
  );
  const [dailyTargetMinutes, setDailyTargetMinutes] = useState(profile.dailyTargetMinutes);
  const [examDate, setExamDate] = useState(profile.examDate || '');
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [apkInfo, setApkInfo] = useState<{
    available: boolean;
    url?: string;
    sizeBytes?: number;
  }>({ available: false });

  useEffect(() => {
    let active = true;
    fetch('/api/apk-status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && data.available === true && typeof data.url === 'string') {
          setApkInfo({
            available: true,
            url: data.url,
            sizeBytes: typeof data.sizeBytes === 'number' ? data.sizeBytes : undefined,
          });
        }
      })
      .catch(() => {
        // Offline or unreachable; keep APK download hidden.
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      await onSaveProfile({
        displayName: displayName.trim() || profile.displayName,
        studentClass,
        academicYear,
        preferredLanguage,
        dailyTargetMinutes,
        examDate: examDate || undefined,
      });
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-8 text-left">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#E7E9EF] dark:border-[#222736]">
        <div className="flex items-center gap-4">
          {profile.photoURL ? (
            <img
              src={profile.photoURL}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-full object-cover border border-[#E7E9EF]"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-[#4F46E5] text-white flex items-center justify-center text-lg font-semibold">
              {profile.displayName.charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <h1 className="text-2xl font-bold text-[#171923] dark:text-white">
              {profile.displayName}
            </h1>
            <p className="text-sm text-[#737987] dark:text-slate-400">{profile.email}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isLocalMode && onSignInCloud && (
            <Button
              variant="primary"
              icon={<Cloud className="w-4 h-4" strokeWidth={1.75} />}
              onClick={() => void onSignInCloud()}
            >
              Sign in to sync
            </Button>
          )}
          <Button
            variant="secondary"
            icon={<LogOut className="w-4 h-4" strokeWidth={1.75} />}
            onClick={() => void onSignOut()}
          >
            {isLocalMode ? 'Exit offline mode' : 'Sign out'}
          </Button>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        <h2 className="text-lg font-semibold text-[#171923] dark:text-white">
          Academic preferences
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium text-[#737987] mb-1.5">
              Display name
            </label>
            <input
              id="prof-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full h-11 px-4 rounded-xl border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-sm text-[#171923] dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="prof-class" className="block text-xs font-medium text-[#737987] mb-1.5">
              Class
            </label>
            <select
              id="prof-class"
              value={studentClass}
              onChange={(e) => setStudentClass(e.target.value as StudentClass)}
              className="w-full h-11 px-3 rounded-xl border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-sm text-[#171923] dark:text-white"
            >
              <option value="9">Class 9</option>
              <option value="10">Class 10</option>
              <option value="11">Class 11</option>
              <option value="12">Class 12</option>
            </select>
          </div>

          <div>
            <label htmlFor="prof-year" className="block text-xs font-medium text-[#737987] mb-1.5">
              Academic session
            </label>
            <select
              id="prof-year"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value as AcademicYear)}
              className="w-full h-11 px-3 rounded-xl border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-sm text-[#171923] dark:text-white"
            >
              <option value="2026-27">2026–27</option>
              <option value="2027-28">2027–28</option>
            </select>
          </div>

          <div>
            <label htmlFor="prof-lang" className="block text-xs font-medium text-[#737987] mb-1.5">
              Tutor language
            </label>
            <select
              id="prof-lang"
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value as PreferredLanguage)}
              className="w-full h-11 px-3 rounded-xl border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-sm text-[#171923] dark:text-white"
            >
              <option value="en">English</option>
              <option value="hi">हिंदी (Hindi)</option>
              <option value="hinglish">Hinglish</option>
            </select>
          </div>

          <div>
            <label htmlFor="prof-target" className="block text-xs font-medium text-[#737987] mb-1.5">
              Daily study goal (minutes)
            </label>
            <input
              id="prof-target"
              type="number"
              min={15}
              max={360}
              value={dailyTargetMinutes}
              onChange={(e) => setDailyTargetMinutes(Number(e.target.value))}
              className="w-full h-11 px-4 rounded-xl border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-sm tabular-nums text-[#171923] dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="prof-exam" className="block text-xs font-medium text-[#737987] mb-1.5">
              Target exam date
            </label>
            <input
              id="prof-exam"
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full h-11 px-4 rounded-xl border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-sm text-[#171923] dark:text-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-2">
          <Button type="submit" loading={saving}>
            Save changes
          </Button>
          {savedNotice && (
            <span className="text-sm text-[#16865B]">Saved to your account.</span>
          )}
        </div>
      </form>

      {/* Appearance & App Install */}
      <section className="pt-6 border-t border-[#E7E9EF] dark:border-[#222736] space-y-4">
        <h2 className="text-lg font-semibold text-[#171923] dark:text-white">
          Appearance &amp; installation
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            icon={
              profile.theme === 'light' ? (
                <Moon className="w-4 h-4" strokeWidth={1.75} />
              ) : (
                <Sun className="w-4 h-4" strokeWidth={1.75} />
              )
            }
            onClick={() =>
              void onSaveProfile({ theme: profile.theme === 'light' ? 'dark' : 'light' })
            }
          >
            Switch to {profile.theme === 'light' ? 'Dark' : 'Light'} theme
          </Button>
          <PWAInstallButton variant="secondary" />
          {apkInfo.available && apkInfo.url && (
            <a
              href={apkInfo.url}
              download="god.apk"
              className="inline-flex items-center justify-center gap-2 h-10 px-4 text-sm font-medium rounded-lg bg-[#4F46E5] text-white hover:bg-[#4338CA] transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" strokeWidth={1.75} />
              Download god.apk
              {apkInfo.sizeBytes ? ` (${(apkInfo.sizeBytes / (1024 * 1024)).toFixed(1)} MB)` : ''}
            </a>
          )}
        </div>
        <p className="text-xs text-[#737987] dark:text-slate-400 leading-relaxed max-w-xl">
          On <strong>Android</strong>, tap Install App (or Chrome menu &rarr; Install app) to run it as a standalone offline app. On <strong>iPhone/iPad</strong>, open in Safari &rarr; Share &rarr; Add to Home Screen.{' '}
          {apkInfo.available
            ? 'A verified god.apk release is available above for direct download.'
            : 'The GitHub Release workflow is configured; once published, god.apk will appear here for direct download.'}
        </p>
      </section>

      {/* Offline Downloads & Sync */}
      <section className="pt-6 border-t border-[#E7E9EF] dark:border-[#222736] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#171923] dark:text-white">
              Offline storage &amp; sync
            </h2>
            <p className="text-xs text-[#737987] dark:text-slate-400 tabular-nums">
              {offlinePacks.length} saved pack(s) · {estimateOfflineStorageKB()} KB local ·{' '}
              {syncQueue.length === 0 ? 'Synced' : `${syncQueue.length} waiting to sync`}
            </p>
          </div>
          {syncQueue.length > 0 && (
            <Button
              size="sm"
              variant="secondary"
              loading={syncing}
              icon={<RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />}
              onClick={async () => {
                setSyncing(true);
                try {
                  await onSyncPending();
                } finally {
                  setSyncing(false);
                }
              }}
            >
              Sync now
            </Button>
          )}
        </div>

        <OfflineBankBuilder
          academicYear={profile.academicYear}
          defaultClass={profile.studentClass}
          offlineCount={offlineBankCount}
          onBankUpdated={onRefreshOfflineBank}
        />

        {offlinePacks.length > 0 && (
          <div className="divide-y divide-[#E7E9EF] dark:divide-[#262B3A] border border-[#E7E9EF] dark:border-[#262B3A] rounded-2xl bg-white dark:bg-[#171A24]">
            {offlinePacks.map((pack) => (
              <div key={pack.key} className="p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#171923] dark:text-white truncate">
                    {pack.chapterTitle}
                  </p>
                  <p className="text-xs text-[#737987]">
                    {pack.subjectId} · {pack.academicYear}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Remove offline pack"
                  onClick={() => onRemovePack(pack.key)}
                  className="p-2 rounded-lg text-[#737987] hover:text-[#D94848] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
