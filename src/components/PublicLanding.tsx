import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Download,
  Globe,
  Layers,
  MessageSquare,
  Moon,
  Sun,
  Target,
  WifiOff,
} from 'lucide-react';
import { ASSETS, CLASS_10_SUBJECTS } from '../data/cbseCurriculum';
import type { ThemeMode } from '../types';
import { Button } from './ui/Button';
import { PWAInstallButton } from './ui/PWAInstallButton';

interface PublicLandingProps {
  onSignIn: () => void;
  onStartOffline?: () => void;
  authLoading: boolean;
  authError: string | null;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

const FAQS = [
  {
    q: 'Is DINO SCHOLAR completely free?',
    a: 'Yes. Every subject, chapter note, adaptive question generator, AI Dino Tutor chat, layered diagram editor, interactive map, mock test, and offline study pack is free with no subscriptions or paid tiers.',
  },
  {
    q: 'Which CBSE classes and sessions are supported?',
    a: 'Class 10 includes all six core subjects — Mathematics, Science, Social Science, English, Hindi Course A, and Information Technology (402). Classes 9, 11, and 12 are structured on the same database schema for systematic expansion. Academic sessions 2026–27 and 2027–28 are kept strictly separated.',
  },
  {
    q: 'Are AI-generated questions labeled separately from NCERT/CBSE questions?',
    a: 'Yes. Every question carries explicit source metadata such as NCERT Practice, Concept Drill, CBSE Curated, or AI-Generated Original. AI-generated items are never labeled as official previous-year questions.',
  },
  {
    q: 'Does it work offline on Android and iOS?',
    a: 'Yes. Install DINO SCHOLAR as a Progressive Web App from Chrome, Edge, or Safari, then download chapter packs inside the app. Downloaded notes and practice sets open and record progress offline and sync once connectivity returns. Live AI tutoring requires an internet connection.',
  },
];

export const PublicLanding: React.FC<PublicLandingProps> = ({
  onSignIn,
  onStartOffline,
  authLoading,
  authError,
  theme,
  onToggleTheme,
}) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [apkUrl, setApkUrl] = useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    fetch('/api/apk-status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.available && typeof data.url === 'string') {
          setApkUrl(data.url);
        }
      })
      .catch(() => {
        if (active) setApkUrl(null);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-white dark:bg-[#0F1117] text-[#171923] dark:text-slate-100">
      {/* Top Bar Contract: 3 zones — Wordmark | 4 concise links | 1 primary action */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0F1117]/95 backdrop-blur-sm border-b border-[#E7E9EF] dark:border-[#222736]">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-[#171923] dark:text-white whitespace-nowrap shrink-0"
          >
            DINO SCHOLAR
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#737987] dark:text-slate-400">
            <a
              href="#subjects"
              className="hover:text-[#171923] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Subjects
            </a>
            <a
              href="#features"
              className="hover:text-[#171923] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#install"
              className="hover:text-[#171923] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Apps
            </a>
            <a
              href="#faq"
              className="hover:text-[#171923] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              FAQ
            </a>
          </nav>

          <div className="shrink-0">
            <Button onClick={onSignIn} loading={authLoading}>
              Sign in
            </Button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="max-w-[1200px] mx-auto px-6 py-16 md:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 text-left">
              <p className="text-sm font-medium text-[#4F46E5] dark:text-indigo-400 mb-4">
                Free CBSE preparation · Classes 9 to 12 · Sessions 2026–27 &amp; 2027–28
              </p>
              <h1
                className="text-4xl md:text-[52px] font-bold tracking-tight leading-[1.1] text-[#171923] dark:text-white max-w-2xl mb-6"
                style={{ textWrap: 'balance' }}
              >
                Clear concepts, steady practice, built for CBSE exams.
              </h1>
              <p className="text-base md:text-lg text-[#737987] dark:text-slate-400 leading-relaxed max-w-xl mb-8">
                Study structured chapters, ask the AI Dino Tutor in English, Hindi, or Hinglish,
                create editable layered diagrams, practise India and world maps, and track every
                mistake — with no fees or subscriptions.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <Button
                  size="lg"
                  onClick={onSignIn}
                  loading={authLoading}
                  icon={<ArrowRight className="w-4 h-4" strokeWidth={1.75} />}
                >
                  Continue with Google
                </Button>
                {onStartOffline && (
                  <Button
                    size="lg"
                    variant="secondary"
                    onClick={onStartOffline}
                    icon={<WifiOff className="w-4 h-4" strokeWidth={1.75} />}
                  >
                    Use Offline
                  </Button>
                )}
                <PWAInstallButton variant="secondary" />
                {apkUrl && (
                  <a
                    href={apkUrl}
                    download="god.apk"
                    className="h-12 inline-flex items-center justify-center gap-2 px-5 text-sm font-semibold rounded-xl bg-[#16865B] text-white hover:bg-[#13734D] transition-colors whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" strokeWidth={1.75} />
                    Download Android APK
                  </a>
                )}
                <button
                  type="button"
                  onClick={onToggleTheme}
                  aria-label="Toggle color theme"
                  className="h-12 w-12 inline-flex items-center justify-center rounded-xl border border-[#E7E9EF] dark:border-[#2A3042] text-[#737987] dark:text-slate-300 hover:bg-[#F7F8FC] dark:hover:bg-[#171A24] transition-colors cursor-pointer"
                >
                  {theme === 'light' ? (
                    <Moon className="w-4 h-4" strokeWidth={1.75} />
                  ) : (
                    <Sun className="w-4 h-4" strokeWidth={1.75} />
                  )}
                </button>
              </div>

              {authError && (
                <p className="mt-4 text-sm text-[#D94848]" role="alert">
                  {authError}
                </p>
              )}

              <div className="mt-10 pt-8 border-t border-[#E7E9EF] dark:border-[#222736] grid grid-cols-2 sm:grid-cols-3 gap-6">
                <div>
                  <p className="text-2xl font-bold tabular-nums text-[#171923] dark:text-white">6</p>
                  <p className="text-sm text-[#737987] dark:text-slate-400">Class 10 subjects</p>
                </div>
                <div>
                  <p className="text-2xl font-bold tabular-nums text-[#171923] dark:text-white">3</p>
                  <p className="text-sm text-[#737987] dark:text-slate-400">Tutor languages</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-[#16865B] dark:text-emerald-400">Free</p>
                  <p className="text-sm text-[#737987] dark:text-slate-400">No paywalls or ads</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 flex justify-start lg:justify-end">
              <div className="w-full max-w-[400px] aspect-square rounded-2xl overflow-hidden bg-[#F7F8FC] dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#262B3A]">
                <img
                  src={ASSETS.dinoHero}
                  alt="DINO SCHOLAR pink-and-white dinosaur mascot holding a tablet and pencil"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Subjects Preview */}
        <section id="subjects" className="bg-[#F7F8FC] dark:bg-[#131620] border-y border-[#E7E9EF] dark:border-[#222736]">
          <div className="max-w-[1200px] mx-auto px-6 py-16 md:py-24">
            <div className="max-w-xl mb-12 text-left">
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-[#171923] dark:text-white mb-3">
                Class 10 Subjects
              </h2>
              <p className="text-base text-[#737987] dark:text-slate-400">
                Complete chapter structure across Mathematics, Science, Social Science, English,
                Hindi Course A, and Information Technology.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {CLASS_10_SUBJECTS.map((subject) => (
                <div
                  key={subject.id}
                  className="group bg-white dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#262B3A] rounded-2xl overflow-hidden text-left transition-colors hover:border-[#4F46E5]/40"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#F7F8FC] dark:bg-[#1C2030]">
                    <img
                      src={subject.thumbnail}
                      alt={subject.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="p-6">
                    <div className="text-xs text-[#737987] dark:text-slate-400 mb-1">
                      Class 10 · {subject.chapters.length} chapters
                    </div>
                    <h3 className="text-lg font-semibold text-[#171923] dark:text-white mb-2">
                      {subject.name}
                    </h3>
                    <p className="text-sm text-[#737987] dark:text-slate-400 leading-relaxed">
                      {subject.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="max-w-[1200px] mx-auto px-6 py-16 md:py-24">
          <div className="max-w-xl mb-12 text-left">
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-[#171923] dark:text-white mb-3">
              Built for real exam preparation
            </h2>
            <p className="text-base text-[#737987] dark:text-slate-400">
              Every tool saves directly to your account and adapts to the topics you miss.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-10 text-left">
            {[
              {
                icon: MessageSquare,
                title: 'AI Dino Tutor',
                body: 'Step-by-step explanations in English, Hindi, or Hinglish aligned with your active class and academic session.',
              },
              {
                icon: Target,
                title: 'Adaptive Practice & Mistake Notebook',
                body: 'Generate fresh curriculum-aligned MCQs, Assertion-Reason, and numericals. Every wrong answer is tracked for reattempt.',
              },
              {
                icon: Layers,
                title: 'Editable Layered Diagrams',
                body: 'Generate layered SVG study diagrams where you toggle groups, edit labels live, adjust colors, and export clean SVG files.',
              },
              {
                icon: Globe,
                title: 'Interactive India & World Maps',
                body: 'Zoom, search, and practise CBSE History and Geography pin locations directly on clear outline maps.',
              },
              {
                icon: BookOpen,
                title: 'Timed Tests & Analytics',
                body: 'Complete chapter drills and mock papers with question navigation, review flags, accuracy breakdowns, and session history.',
              },
              {
                icon: WifiOff,
                title: 'Offline Study Packs',
                body: 'Download notes and question banks to study without internet. Pending progress syncs back to your account when online.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="pt-6 border-t border-[#E7E9EF] dark:border-[#222736]">
                  <Icon className="w-5 h-5 text-[#4F46E5] dark:text-indigo-400 mb-4" strokeWidth={1.75} />
                  <h3 className="text-base font-semibold text-[#171923] dark:text-white mb-2">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#737987] dark:text-slate-400 leading-relaxed">
                    {item.body}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Cross-platform & Install */}
        <section id="install" className="bg-[#F7F8FC] dark:bg-[#131620] border-y border-[#E7E9EF] dark:border-[#222736]">
          <div className="max-w-[1200px] mx-auto px-6 py-16 md:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 text-left">
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-[#171923] dark:text-white mb-4">
                One account across web, Android, and iOS
              </h2>
              <p className="text-base text-[#737987] dark:text-slate-400 leading-relaxed mb-6">
                Install DINO SCHOLAR directly to your phone or laptop as an app. All progress,
                bookmarks, mistakes, and saved diagrams sync securely via Firebase.
              </p>
              <ul className="space-y-3 mb-8 text-sm text-[#171923] dark:text-slate-200">
                {[
                  'Offline chapter notes & practice banks stored locally',
                  'Touch-friendly mobile navigation and keyboard-safe forms',
                  'No app-store paywall or subscription required',
                ].map((line) => (
                  <li key={line} className="flex items-start gap-3">
                    <Check className="w-4 h-4 text-[#16865B] mt-0.5 shrink-0" strokeWidth={2} />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-3">
                <PWAInstallButton variant="primary" />
                {apkUrl && (
                  <a
                    href={apkUrl}
                    download="god.apk"
                    className="h-10 inline-flex items-center justify-center gap-2 px-4 text-sm font-medium rounded-lg bg-[#16865B] text-white hover:bg-[#13734D] transition-colors whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" strokeWidth={1.75} />
                    Download APK
                  </a>
                )}
                <Button variant="secondary" onClick={onSignIn} loading={authLoading}>
                  Open Web App
                </Button>
              </div>
            </div>
            <div className="lg:col-span-6">
              <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden bg-white dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#262B3A]">
                <img
                  src={ASSETS.dinoStudying}
                  alt="DINO SCHOLAR mascot studying at a desk with a notebook and lamp"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="max-w-[820px] mx-auto px-6 py-16 md:py-24">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-[#171923] dark:text-white mb-8 text-left">
            Frequently asked questions
          </h2>
          <div className="divide-y divide-[#E7E9EF] dark:divide-[#222736] border-y border-[#E7E9EF] dark:border-[#222736]">
            {FAQS.map((item, idx) => {
              const open = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenFaq(open ? null : idx)}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="text-base font-medium text-[#171923] dark:text-white">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#737987] shrink-0 transition-transform duration-200 ${
                        open ? 'rotate-180' : ''
                      }`}
                      strokeWidth={1.75}
                    />
                  </button>
                  {open && (
                    <p className="pb-5 text-sm text-[#737987] dark:text-slate-400 leading-relaxed text-left">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E7E9EF] dark:border-[#222736] bg-white dark:bg-[#0F1117]">
        <div className="max-w-[1200px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-[#737987] dark:text-slate-400">
          <span>DINO SCHOLAR · Free CBSE Learning Platform</span>
          <div className="flex items-center gap-6">
            <a href="#subjects" className="hover:text-[#171923] dark:hover:text-white">
              Subjects
            </a>
            <a href="#features" className="hover:text-[#171923] dark:hover:text-white">
              Features
            </a>
            <a href="#faq" className="hover:text-[#171923] dark:hover:text-white">
              Privacy &amp; FAQ
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
