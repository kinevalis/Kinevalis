import { useState } from 'react';

interface AnatomicalEditorialFigureProps {
  src: string;
  alt: string;
  kicker: string;
  caption: string;
  orientation: 'horizontal' | 'vertical';
}

/**
 * Desktop-only (hidden lg:flex) dedicated anatomical PNG cutout showcase.
 * Renders transparent silhouettes cleanly over the page background with zero
 * borders, zero blend-mode distortion, and a soft contoured drop shadow.
 */
export function AnatomicalEditorialFigure({
  src,
  alt,
  kicker,
  caption,
  orientation,
}: AnatomicalEditorialFigureProps) {
  const [failed, setFailed] = useState(false);

  const aspectClass =
    orientation === 'horizontal'
      ? 'aspect-[4/3] max-h-[440px]'
      : 'aspect-[3/4] max-h-[540px]';

  return (
    <figure className="hidden lg:flex w-full flex-col items-center bg-transparent border-0 rounded-none">
      <div
        className={`relative w-full ${aspectClass} flex items-center justify-center bg-transparent border-0 rounded-none`}
      >
        {!failed ? (
          <img
            src={src}
            alt={alt}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="w-full h-full mix-blend-normal bg-transparent border-0 rounded-none object-contain drop-shadow-[0_12px_28px_rgba(0,0,0,0.65)] contrast-105 saturate-90 select-none"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-center px-6 py-8 border border-dashed border-neutral-300 dark:border-[#26262C] bg-neutral-100/70 dark:bg-[#0B0B0E]/80 rounded-xl">
            <p className="font-mono tabular-nums text-[11px] text-[#2563EB] dark:text-[#60A5FA] mb-1.5">
              {kicker}
            </p>
            <p className="text-sm font-medium text-[#111113] dark:text-neutral-200 max-w-xs">
              {caption}
            </p>
          </div>
        )}
      </div>
      <figcaption className="mt-2.5 text-center font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
        {kicker} · {caption}
      </figcaption>
    </figure>
  );
}
