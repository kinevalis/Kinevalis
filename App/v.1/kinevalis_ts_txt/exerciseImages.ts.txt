import type { ExerciseCatalogItem, ExerciseImageMap } from '../types/training';

export const EXERCISE_IMAGES_STORAGE_KEY = 'kinevalis_exercise_images_v1';
const EXERCISE_IMAGE_SIZE_PX = 240;
const EXERCISE_IMAGE_JPEG_QUALITY = 0.8;
const MAX_RAW_FILE_BYTES = 20 * 1024 * 1024; // 20 MB safety guard
const MAX_DATA_URL_LENGTH = 220_000;

/**
 * Normalizes an exercise name into a deterministic lookup key so routines,
 * live sessions, history logs, and catalog items always resolve the same photo.
 */
export function normalizeExerciseImageKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function sanitizeExerciseImageUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_DATA_URL_LENGTH) return undefined;
  if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

export function sanitizeExerciseImageMap(raw: unknown): ExerciseImageMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: ExerciseImageMap = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const normalizedKey = normalizeExerciseImageKey(key);
    const validUrl = sanitizeExerciseImageUrl(val);
    if (normalizedKey && validUrl) {
      result[normalizedKey] = validUrl;
    }
  }
  return result;
}

export function loadExerciseImageMap(): ExerciseImageMap {
  try {
    const raw = localStorage.getItem(EXERCISE_IMAGES_STORAGE_KEY);
    if (!raw) return {};
    return sanitizeExerciseImageMap(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function saveExerciseImageMap(map: ExerciseImageMap): {
  ok: boolean;
  error?: string;
} {
  try {
    const sanitized = sanitizeExerciseImageMap(map);
    localStorage.setItem(EXERCISE_IMAGES_STORAGE_KEY, JSON.stringify(sanitized));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error:
        'Spazio di archiviazione del browser esaurito. Rimuovi qualche foto non utilizzata prima di salvarne di nuove.',
    };
  }
}

export function resolveExerciseCustomImage(
  exerciseName: string,
  globalImages: ExerciseImageMap,
  customExercises?: ExerciseCatalogItem[]
): string | undefined {
  const key = normalizeExerciseImageKey(exerciseName);
  if (!key) return undefined;

  const fromGlobal = sanitizeExerciseImageUrl(globalImages[key]);
  if (fromGlobal) return fromGlobal;

  if (customExercises && customExercises.length > 0) {
    const match = customExercises.find(
      (ex) => normalizeExerciseImageKey(ex.name) === key && Boolean(ex.customImageUrl)
    );
    if (match?.customImageUrl) {
      return sanitizeExerciseImageUrl(match.customImageUrl);
    }
  }

  return undefined;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(
        new Error(
          'Impossibile leggere il file selezionato. Scegli una foto valida in formato JPG, PNG o WebP.'
        )
      );
    img.src = src;
  });
}

/**
 * Center-crops an uploaded image to a square and resizes it via <canvas> to
 * 240x240 px (image/jpeg, quality 0.8) so exercise photos remain ultra-lightweight
 * in localStorage.
 */
export async function compressExerciseImage(file: File): Promise<string> {
  if (!file) {
    throw new Error('Nessun file immagine selezionato.');
  }
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error('Seleziona un file immagine valido (JPG, PNG o WebP).');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error("L'immagine selezionata è troppo pesante (massimo 20 MB).");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const srcWidth = img.naturalWidth || img.width;
    const srcHeight = img.naturalHeight || img.height;

    if (!srcWidth || !srcHeight) {
      throw new Error('Dimensioni immagine non valide.');
    }

    const cropSide = Math.min(srcWidth, srcHeight);
    const sx = Math.floor((srcWidth - cropSide) / 2);
    const sy = Math.floor((srcHeight - cropSide) / 2);

    const canvas = document.createElement('canvas');
    canvas.width = EXERCISE_IMAGE_SIZE_PX;
    canvas.height = EXERCISE_IMAGE_SIZE_PX;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Impossibile elaborare l’immagine su questo dispositivo.');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, EXERCISE_IMAGE_SIZE_PX, EXERCISE_IMAGE_SIZE_PX);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      img,
      sx,
      sy,
      cropSide,
      cropSide,
      0,
      0,
      EXERCISE_IMAGE_SIZE_PX,
      EXERCISE_IMAGE_SIZE_PX
    );

    const dataUrl = canvas.toDataURL('image/jpeg', EXERCISE_IMAGE_JPEG_QUALITY);
    if (!dataUrl || !dataUrl.startsWith('data:image/jpeg;base64,')) {
      throw new Error('Errore durante la compressione della foto esercizio.');
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
