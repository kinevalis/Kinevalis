import React from 'react';
import type { EquipmentType } from '../../types/training';

const STOP_WORDS = new Set([
  'a',
  'ad',
  'ai',
  'al',
  'alla',
  'alle',
  'allo',
  'con',
  'da',
  'dal',
  'dalla',
  'de',
  'dei',
  'del',
  'della',
  'delle',
  'dello',
  'di',
  'e',
  'ed',
  'in',
  'il',
  'la',
  'le',
  'lo',
  'nel',
  'nella',
  'per',
  'su',
  'sul',
  'sulla',
  'sulle',
]);

const SHORT_EQUIPMENT: Record<EquipmentType, string> = {
  Bilanciere: 'BIL',
  Manubri: 'MAN',
  Cavi: 'CAVI',
  Macchine: 'MAC',
  'Corpo Libero': 'BW',
  Kettlebell: 'KB',
};

export function getExerciseMonogram(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[()[\]/-]+/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .trim();

  if (!cleaned) return 'EX';

  const rawWords = cleaned.split(/\s+/).filter(Boolean);
  const meaningful = rawWords.filter((w) => !STOP_WORDS.has(w.toLowerCase()));
  const words = meaningful.length > 0 ? meaningful : rawWords;

  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toLocaleUpperCase('it-IT');
  }
  const single = words[0];
  if (single.length >= 2) {
    return single.slice(0, 2).toLocaleUpperCase('it-IT');
  }
  return single.toLocaleUpperCase('it-IT');
}

interface ExerciseFallbackTileProps {
  name: string;
  equipment?: EquipmentType | null;
  size?: 'sm' | 'md' | 'lg';
  caption?: string;
}

/**
 * Minimalist monochrome monogram & equipment fallback shown when an exercise has no
 * matching photo in free-exercise-db or when images cannot be loaded offline.
 */
export function ExerciseFallbackTile({
  name,
  equipment,
  size = 'sm',
  caption,
}: ExerciseFallbackTileProps) {
  const monogram = getExerciseMonogram(name);

  if (size === 'sm') {
    const shortEq = equipment ? SHORT_EQUIPMENT[equipment] : null;
    return (
      <div className="h-full w-full flex flex-col items-center justify-center bg-[#F5F7FA] dark:bg-[#18181B] select-none px-0.5">
        <span className="text-[12px] font-semibold tracking-tight leading-none text-slate-800 dark:text-[#FFFFFF] tabular-nums">
          {monogram}
        </span>
        {shortEq && (
          <span className="mt-0.5 text-[8px] font-medium tracking-wide leading-none text-slate-600 dark:text-[#8E8E93]">
            {shortEq}
          </span>
        )}
      </div>
    );
  }

  if (size === 'md') {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center bg-[#F5F7FA] dark:bg-[#18181B] select-none p-3 text-center">
        <span className="text-[22px] font-semibold tracking-tight leading-none text-slate-800 dark:text-[#FFFFFF]">
          {monogram}
        </span>
        {equipment && (
          <span className="mt-1.5 text-[11px] font-medium text-orange-800 dark:text-[#F97316]">
            {equipment}
          </span>
        )}
        {caption && (
          <span className="mt-1 text-[10px] text-slate-600 dark:text-[#8E8E93] leading-snug">
            {caption}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="w-full py-8 px-4 flex flex-col items-center justify-center bg-[#F5F7FA] dark:bg-[#18181B] select-none text-center">
      <div className="h-14 w-14 rounded-xl border border-slate-200/90 dark:border-[#2C2C2E] bg-white dark:bg-[#111113] flex items-center justify-center">
        <span className="text-[20px] font-semibold tracking-tight text-slate-800 dark:text-[#FFFFFF]">
          {monogram}
        </span>
      </div>
      {equipment && (
        <div className="mt-2.5 text-[12px] font-medium text-orange-800 dark:text-[#F97316]">
          {equipment}
        </div>
      )}
      <p className="mt-1 text-[11px] text-slate-600 dark:text-[#8E8E93] max-w-[240px] leading-snug">
        {caption ?? 'Foto di esecuzione non disponibile per questa variante o modalità offline.'}
      </p>
    </div>
  );
}
