import { useEffect, useRef } from 'react';

/**
 * Full-page fixed technical/biometric background synchronized smoothly with
 * window.scrollY via requestAnimationFrame and GPU-composited transforms.
 * Mutates layer transforms directly via refs so scrolling triggers zero React re-renders.
 */
export function ScrollReactiveBackground() {
  const gridLayerRef = useRef<HTMLDivElement | null>(null);
  const linesLayerRef = useRef<HTMLDivElement | null>(null);
  const orbPrimaryRef = useRef<HTMLDivElement | null>(null);
  const orbSecondaryRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) return;

    let rafId = 0;
    let currentY = window.scrollY || 0;
    let targetY = currentY;
    let running = false;

    const applyTransforms = (y: number) => {
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const progress = Math.min(1, Math.max(0, y / maxScroll));

      // Layer 1: Precision metric grid (gentle parallax drift, wraps cleanly every 48px)
      if (gridLayerRef.current) {
        const gridY = -(y * 0.12) % 48;
        const gridX = -(y * 0.04) % 48;
        gridLayerRef.current.style.transform = `translate3d(${gridX.toFixed(2)}px, ${gridY.toFixed(2)}px, 0)`;
      }

      // Layer 2: Technical biometric contour lines (subtle lateral shift + light rotation)
      if (linesLayerRef.current) {
        const shiftY = -progress * 110;
        const shiftX = Math.sin(progress * Math.PI * 1.5) * 28;
        const rotateDeg = (progress - 0.5) * 4.5;
        linesLayerRef.current.style.transform = `translate3d(${shiftX.toFixed(2)}px, ${shiftY.toFixed(2)}px, 0) rotate(${rotateDeg.toFixed(2)}deg)`;
      }

      // Layer 3a: Subtle Cobalt ambient luminance field
      if (orbPrimaryRef.current) {
        const x = -progress * 160;
        const yPos = progress * 140;
        const rot = progress * 18;
        orbPrimaryRef.current.style.transform = `translate3d(${x.toFixed(2)}px, ${yPos.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg)`;
      }

      // Layer 3b: Subtle Emerald ambient luminance field
      if (orbSecondaryRef.current) {
        const x = progress * 150;
        const yPos = -progress * 130;
        const rot = -progress * 16;
        orbSecondaryRef.current.style.transform = `translate3d(${x.toFixed(2)}px, ${yPos.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg)`;
      }
    };

    const tick = () => {
      const diff = targetY - currentY;
      if (Math.abs(diff) < 0.25) {
        currentY = targetY;
        applyTransforms(currentY);
        running = false;
        return;
      }
      currentY += diff * 0.14;
      applyTransforms(currentY);
      rafId = window.requestAnimationFrame(tick);
    };

    const onScroll = () => {
      targetY = window.scrollY || 0;
      if (!running) {
        running = true;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    applyTransforms(currentY);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden"
    >
      {/* Layer 1: Calibrated full-page biometric metric grid */}
      <div
        ref={gridLayerRef}
        className="absolute -inset-16 will-change-transform text-neutral-900/[0.042] dark:text-white/[0.045]"
      >
        <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern
              id="kinevalis-global-grid"
              width="48"
              height="48"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 48 0 L 0 0 0 48"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
              />
              <circle cx="0" cy="0" r="1" fill="currentColor" opacity="0.55" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#kinevalis-global-grid)" />
        </svg>
      </div>

      {/* Layer 2: Subtle scroll-reactive Cobalt & Emerald ambient accents (lightweight GPU radial gradients) */}
      <div
        ref={orbPrimaryRef}
        className="absolute -top-44 -right-32 w-[560px] h-[560px] rounded-full will-change-transform opacity-[0.075] dark:opacity-[0.13]"
        style={{
          background:
            'radial-gradient(circle at center, #2563EB 0%, rgba(37,99,235,0.28) 32%, rgba(37,99,235,0.06) 58%, transparent 74%)',
        }}
      />
      <div
        ref={orbSecondaryRef}
        className="absolute -bottom-48 -left-32 w-[540px] h-[540px] rounded-full will-change-transform opacity-[0.07] dark:opacity-[0.12]"
        style={{
          background:
            'radial-gradient(circle at center, #059669 0%, rgba(5,150,105,0.26) 32%, rgba(5,150,105,0.06) 58%, transparent 74%)',
        }}
      />

      {/* Layer 3: Precision biometric contour & axis lines responding to scroll */}
      <div
        ref={linesLayerRef}
        className="absolute -inset-x-16 -top-12 -bottom-24 will-change-transform flex items-center justify-center"
      >
        <svg
          viewBox="0 0 1440 900"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Upper biometric curve (Cobalt) */}
          <path
            d="M-40 210 C 260 155, 480 285, 760 220 C 1040 155, 1230 250, 1480 190"
            className="stroke-[#2563EB]/[0.13] dark:stroke-[#3B82F6]/[0.16]"
            strokeWidth="1.25"
          />
          {/* Mid biometric curve (Emerald) */}
          <path
            d="M-40 470 C 310 530, 540 390, 830 465 C 1100 535, 1270 420, 1480 480"
            className="stroke-[#059669]/[0.11] dark:stroke-[#10B981]/[0.14]"
            strokeWidth="1.15"
          />
          {/* Lower dashed anthropometric reference line */}
          <path
            d="M-40 725 C 240 675, 510 770, 790 705 C 1060 645, 1250 740, 1480 695"
            className="stroke-neutral-500/[0.11] dark:stroke-neutral-400/[0.10]"
            strokeWidth="1"
            strokeDasharray="5 7"
          />
          {/* Subtle technical calibration crosshairs */}
          <g className="stroke-neutral-500/[0.16] dark:stroke-neutral-400/[0.14]" strokeWidth="1">
            <path d="M220 196V212M212 204H228" />
            <path d="M1180 456V472M1172 464H1188" />
            <path d="M760 212V228M752 220H768" />
          </g>
        </svg>
      </div>
    </div>
  );
}
