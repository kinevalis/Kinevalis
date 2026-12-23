import React, { useEffect, useMemo, useState } from 'react';
import type { AppRole } from '../../types/anthropometry';
import type {
  EquipmentType,
  ExerciseCatalogItem,
  ExerciseImageMap,
  MuscleGroup,
} from '../../types/training';
import { resolveExerciseCustomImage } from '../../utils/exerciseImages';
import { useExerciseRealPhotos } from '../../utils/exercisePhotoDb';
import { resolveExerciseGuide } from '../../utils/exerciseVisuals';
import { ExerciseFallbackTile } from './ExerciseFallbackTile';
import { ExerciseGuideModal } from './ExerciseGuideModal';

export type ExerciseThumbnailSize = 'sm' | 'md';

const SIZE_CLASSES: Record<ExerciseThumbnailSize, string> = {
  sm: 'h-11 w-11 min-h-[44px] min-w-[44px]',
  md: 'h-12 w-12 min-h-[48px] min-w-[48px]',
};

interface ExerciseThumbnailProps {
  name: string;
  muscleGroup?: MuscleGroup;
  equipment?: EquipmentType;
  role: AppRole;
  exerciseImages: ExerciseImageMap;
  customExercises?: ExerciseCatalogItem[];
  /** Explicit override URL (e.g. unsaved preview while creating a custom exercise) */
  previewImageUrl?: string;
  size?: ExerciseThumbnailSize;
  /** Disable tap-to-preview when rendering purely decorative preview */
  interactive?: boolean;
  onSetExerciseImage?: (
    exerciseName: string,
    dataUrl: string | undefined
  ) => { ok: boolean; error?: string };
}

/**
 * Hevy-style 44x44 px rounded-square real photo thumbnail shown beside every exercise name.
 * Priority: Operator customImageUrl -> free-exercise-db real execution photo -> minimalist monogram/equipment fallback.
 * Tapping opens the ExerciseGuideModal showing start & end execution photos + 3 technical guidelines.
 */
export function ExerciseThumbnail({
  name,
  muscleGroup,
  equipment,
  role,
  exerciseImages,
  customExercises,
  previewImageUrl,
  size = 'sm',
  interactive = true,
  onSetExerciseImage,
}: ExerciseThumbnailProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});

  const customImageUrl = useMemo(() => {
    if (previewImageUrl) return previewImageUrl;
    return resolveExerciseCustomImage(name, exerciseImages, customExercises);
  }, [previewImageUrl, name, exerciseImages, customExercises]);

  const guide = useMemo(
    () =>
      resolveExerciseGuide({
        name,
        muscleGroup,
        equipment,
        customExercises,
      }),
    [name, muscleGroup, equipment, customExercises]
  );

  const realPhotos = useExerciseRealPhotos(
    name,
    muscleGroup,
    guide.equipment ?? equipment
  );

  // Ordered candidate URLs: custom Operator photo -> real start/end photo -> technical 2-phase SVG illustration
  const activePhotoUrl = useMemo(() => {
    const candidates = [
      customImageUrl,
      realPhotos.startUrl,
      realPhotos.endUrl,
      realPhotos.technicalStartUrl,
      realPhotos.technicalEndUrl,
    ].filter((u): u is string => Boolean(u));
    return candidates.find((url) => !failedSrcs[url]) ?? null;
  }, [
    customImageUrl,
    realPhotos.startUrl,
    realPhotos.endUrl,
    realPhotos.technicalStartUrl,
    realPhotos.technicalEndUrl,
    failedSrcs,
  ]);

  useEffect(() => {
    setFailedSrcs({});
  }, [name, customImageUrl]);

  const isSvgIllustration = Boolean(
    activePhotoUrl && activePhotoUrl.startsWith('data:image/svg+xml')
  );

  const visualContent = activePhotoUrl ? (
    <img
      src={activePhotoUrl}
      alt={name}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() =>
        setFailedSrcs((prev) => ({
          ...prev,
          [activePhotoUrl]: true,
        }))
      }
      className={`h-full w-full ${isSvgIllustration ? 'object-contain' : 'object-cover'}`}
    />
  ) : (
    <ExerciseFallbackTile
      name={name}
      equipment={guide.equipment}
      size="sm"
    />
  );

  if (!interactive) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} rounded-[10px] border border-[#E5E5EA] dark:border-[#222225] bg-[#F5F5F7] dark:bg-[#18181B] overflow-hidden shrink-0`}
      >
        {visualContent}
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setModalOpen(true);
        }}
        aria-label={`Apri guida esercizio per ${name}`}
        title={`Guida esercizio: ${name}`}
        className={`${SIZE_CLASSES[size]} rounded-[10px] border border-[#E5E5EA] dark:border-[#222225] hover:border-[#EA580C] dark:hover:border-[#F97316] bg-[#F5F5F7] dark:bg-[#18181B] overflow-hidden shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]/40 dark:focus-visible:ring-[#F97316]/50`}
      >
        {visualContent}
      </button>

      {modalOpen && (
        <ExerciseGuideModal
          open={modalOpen}
          guide={guide}
          customImageUrl={customImageUrl}
          role={role}
          onClose={() => setModalOpen(false)}
          onSetExerciseImage={onSetExerciseImage}
        />
      )}
    </>
  );
}
