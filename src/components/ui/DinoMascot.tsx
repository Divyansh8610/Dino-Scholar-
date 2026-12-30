import React from 'react';
import { ASSETS } from '../../data/cbseCurriculum';
import type { DinoMood } from '../../types';

interface DinoMascotProps {
  mood?: DinoMood;
  size?: 'sm' | 'md' | 'lg' | 'hero';
  caption?: string;
  className?: string;
}

const sizeMap = {
  sm: 'w-12 h-12 rounded-2xl',
  md: 'w-20 h-20 rounded-2xl',
  lg: 'w-32 h-32 rounded-2xl',
  hero: 'w-full max-w-[360px] aspect-square rounded-2xl',
};

export const DinoMascot: React.FC<DinoMascotProps> = ({
  mood = 'idle',
  size = 'md',
  caption,
  className = '',
}) => {
  const src =
    mood === 'celebrate'
      ? ASSETS.dinoTrophy
      : mood === 'studying' || mood === 'thinking'
        ? ASSETS.dinoStudying
        : ASSETS.dinoHero;

  const animClass =
    mood === 'celebrate'
      ? 'dino-celebrate'
      : mood === 'welcome' || mood === 'idle' || mood === 'talking'
        ? 'dino-breathe'
        : '';

  const aspectClass =
    mood === 'studying' || mood === 'thinking'
      ? size === 'hero'
        ? 'w-full max-w-[420px] aspect-[4/3] rounded-2xl'
        : size === 'lg'
          ? 'w-40 aspect-[4/3] rounded-2xl'
          : size === 'md'
            ? 'w-24 aspect-[4/3] rounded-xl'
            : 'w-14 aspect-[4/3] rounded-xl'
      : sizeMap[size];

  return (
    <div className={`inline-flex flex-col items-start gap-2 ${className}`}>
      <div
        className={`relative overflow-hidden bg-[#F7F8FC] dark:bg-[#1C2030] border border-[#E7E9EF] dark:border-[#262B3A] shrink-0 ${aspectClass} ${animClass}`}
      >
        <img
          src={src}
          alt={`DINO SCHOLAR mascot (${mood})`}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
      </div>
      {caption && (
        <p className="text-xs text-[#737987] dark:text-slate-400 leading-snug max-w-[260px]">
          {caption}
        </p>
      )}
    </div>
  );
};
