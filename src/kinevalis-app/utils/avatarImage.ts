const AVATAR_SIZE_PX = 256;
const AVATAR_JPEG_QUALITY = 0.78;
const MAX_RAW_FILE_BYTES = 20 * 1024 * 1024; // 20 MB safety guard

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(
        new Error(
          'Impossibile leggere il file immagine. Seleziona una foto in formato JPG, PNG o WebP.'
        )
      );
    img.src = src;
  });
}

/**
 * Center-crops an uploaded image file to a square and resizes it to max 256x256 px
 * (compressed image/jpeg) so it stays lightweight inside Firestore `clients`.
 */
export async function compressAvatarImage(file: File): Promise<string> {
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
    canvas.width = AVATAR_SIZE_PX;
    canvas.height = AVATAR_SIZE_PX;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Impossibile elaborare l’immagine su questo dispositivo.');
    }

    // White backdrop ensures transparent PNGs export cleanly as JPEG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, AVATAR_SIZE_PX, AVATAR_SIZE_PX);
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
      AVATAR_SIZE_PX,
      AVATAR_SIZE_PX
    );

    const dataUrl = canvas.toDataURL('image/jpeg', AVATAR_JPEG_QUALITY);
    if (!dataUrl || !dataUrl.startsWith('data:image/jpeg;base64,')) {
      throw new Error('Errore durante la compressione della foto profilo.');
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
