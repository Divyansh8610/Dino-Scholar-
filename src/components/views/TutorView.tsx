import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import { getSubjectsForClass } from '../../data/cbseCurriculum';
import type { DinoMood, PreferredLanguage, TutorMessage, UserProfile } from '../../types';
import { Button } from '../ui/Button';
import { DinoMascot } from '../ui/DinoMascot';

interface TutorViewProps {
  profile: UserProfile;
  messages: TutorMessage[];
  initialSubjectId?: string;
  initialChapterId?: string;
  onSaveMessage: (msg: Omit<TutorMessage, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
}

export const TutorView: React.FC<TutorViewProps> = ({
  profile,
  messages,
  initialSubjectId,
  initialChapterId,
  onSaveMessage,
}) => {
  const subjects = useMemo(
    () => getSubjectsForClass(profile.studentClass, profile.stream),
    [profile.studentClass, profile.stream]
  );
  const [subjectId, setSubjectId] = useState(initialSubjectId || subjects[0]?.id || 'math');
  const currentSubject = subjects.find((s) => s.id === subjectId) || subjects[0];
  const [chapterId, setChapterId] = useState(
    initialChapterId || currentSubject?.chapters[0]?.id || ''
  );
  const currentChapter =
    currentSubject?.chapters.find((c) => c.id === chapterId) || currentSubject?.chapters[0];
  const [language, setLanguage] = useState<PreferredLanguage>(profile.preferredLanguage || 'en');

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mood, setMood] = useState<DinoMood>('idle');
  const [followUps, setFollowUps] = useState<string[]>([]);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  const sendMessage = async (textOverride?: string) => {
    const trimmed = (textOverride ?? input).trim();
    if (!trimmed || sending) return;
    setError(null);
    setInput('');
    setSending(true);
    setMood('thinking');

    try {
      await onSaveMessage({
        role: 'user',
        content: trimmed,
        language,
        subjectId: currentSubject?.id,
        chapterId: currentChapter?.id,
        academicYear: profile.academicYear,
      });

      if (!navigator.onLine) {
        throw new Error('__OFFLINE__');
      }

      const resp = await fetch('/api/ai/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
          studentClass: profile.studentClass,
          academicYear: profile.academicYear,
          language,
          subject: currentSubject?.name,
          chapter: currentChapter?.title,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Could not reach Dino Tutor right now.');
      }

      const nextMood: DinoMood =
        data.reaction === 'celebrating'
          ? 'celebrate'
          : data.reaction === 'encouraging'
            ? 'encourage'
            : 'talking';
      setMood(nextMood);
      setFollowUps(Array.isArray(data.followUps) ? data.followUps : []);

      await onSaveMessage({
        role: 'assistant',
        content: String(data.reply || ''),
        language,
        subjectId: currentSubject?.id,
        chapterId: currentChapter?.id,
        academicYear: profile.academicYear,
        reaction: data.reaction,
      });
    } catch (err) {
      if (currentChapter && (!navigator.onLine || (err instanceof Error && (err.message === '__OFFLINE__' || err.message.includes('Failed to fetch'))))) {
        const offlineLines = [
          `[Offline Chapter Notes — live AI tutor requires internet]`,
          ``,
          `**${currentSubject?.name || ''} · ${currentChapter.number}. ${currentChapter.title}**`,
          currentChapter.summary,
          ``,
          `**Key Points:**`,
          ...currentChapter.keyPoints.map((kp) => `• ${kp}`),
        ];
        if (currentChapter.formulasOrDates && currentChapter.formulasOrDates.length > 0) {
          offlineLines.push('', '**Key Formulas / Dates:**', ...currentChapter.formulasOrDates.map((f) => `• ${f}`));
        }
        if (currentChapter.example) {
          offlineLines.push('', `**Example:** ${currentChapter.example.question}`, `**Solution:** ${currentChapter.example.solution}`);
        }
        setMood('studying');
        await onSaveMessage({
          role: 'assistant',
          content: offlineLines.join('\n'),
          language,
          subjectId: currentSubject?.id,
          chapterId: currentChapter?.id,
          academicYear: profile.academicYear,
          reaction: 'explaining',
        });
      } else {
        setError(err instanceof Error ? err.message : 'Unable to send message.');
        setMood('encourage');
      }
    } finally {
      setSending(false);
    }
  };

  const suggestedPrompts = [
    `Summarise ${currentChapter?.title || 'this chapter'} in 5 bullet points`,
    `Give me a step-by-step solved example from ${currentChapter?.title || 'this chapter'}`,
    `What common mistakes do students make in ${currentChapter?.title || 'this topic'}?`,
  ];

  return (
    <div className="max-w-4xl flex flex-col h-[calc(100dvh-140px)] md:h-[calc(100vh-110px)] text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E7E9EF] dark:border-[#222736] shrink-0">
        <div className="flex items-center gap-3">
          <DinoMascot mood={mood} size="sm" />
          <div>
            <h1 className="text-xl font-bold text-[#171923] dark:text-white">
              Dino Tutor
            </h1>
            <p className="text-xs text-[#737987] dark:text-slate-400">
              Class {profile.studentClass} · Session {profile.academicYear} · AI-generated explanations
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Tutor subject"
            value={currentSubject?.id || ''}
            onChange={(e) => {
              const s = subjects.find((x) => x.id === e.target.value);
              setSubjectId(e.target.value);
              setChapterId(s?.chapters[0]?.id || '');
            }}
            className="h-9 px-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-xs text-[#171923] dark:text-white"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.shortName}
              </option>
            ))}
          </select>

          <select
            aria-label="Tutor chapter"
            value={currentChapter?.id || ''}
            onChange={(e) => setChapterId(e.target.value)}
            className="h-9 px-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-xs text-[#171923] dark:text-white max-w-[180px]"
          >
            {currentSubject?.chapters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>

          <select
            aria-label="Explanation language"
            value={language}
            onChange={(e) => setLanguage(e.target.value as PreferredLanguage)}
            className="h-9 px-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-xs text-[#171923] dark:text-white"
          >
            <option value="en">English</option>
            <option value="hi">हिंदी</option>
            <option value="hinglish">Hinglish</option>
          </select>
        </div>
      </div>

      {/* Chat Thread */}
      <div className="flex-1 overflow-y-auto py-6 space-y-5">
        {messages.length === 0 ? (
          <div className="space-y-4">
            <p className="text-sm text-[#737987] dark:text-slate-400">
              Ask any CBSE question in English, Hindi, or Hinglish. Try one of these starters:
            </p>
            <div className="grid grid-cols-1 gap-2">
              {suggestedPrompts.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => void sendMessage(p)}
                  className="p-4 rounded-xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24] hover:border-[#4F46E5]/50 text-left text-sm text-[#171923] dark:text-slate-200 transition-colors cursor-pointer"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-5 py-3.5 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-[#4F46E5] text-white'
                    : 'bg-[#F7F8FC] dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#262B3A] text-[#171923] dark:text-slate-100'
                }`}
              >
                {m.content}
              </div>
            </div>
          ))
        )}

        {sending && (
          <div className="flex items-center gap-2 text-xs text-[#737987] dark:text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-[#4F46E5]" />
            Dino Tutor is thinking...
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl border border-[#D94848]/30 bg-red-50/70 dark:bg-red-950/30 text-sm text-[#D94848]" role="alert">
            {error}
          </div>
        )}

        {followUps.length > 0 && !sending && (
          <div className="flex flex-wrap gap-2 pt-2">
            {followUps.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => void sendMessage(q)}
                className="px-3 py-1.5 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-xs text-[#4F46E5] dark:text-indigo-400 hover:bg-[#4F46E5]/5 cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Keyboard-aware Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="pt-4 border-t border-[#E7E9EF] dark:border-[#222736] flex items-center gap-3 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about a formula, diagram, poem, or numerical..."
          className="flex-1 h-12 px-4 rounded-xl border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-sm text-[#171923] dark:text-white"
        />
        <Button
          type="submit"
          size="lg"
          disabled={!input.trim()}
          loading={sending}
          icon={<Send className="w-4 h-4" strokeWidth={1.75} />}
        >
          Send
        </Button>
      </form>
    </div>
  );
};
