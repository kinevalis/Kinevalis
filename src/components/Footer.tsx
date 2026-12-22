import { KINEVALIS_CONFIG } from '../config/kinevalis';
import { KinevalisMark } from '../kinevalis-app/components/ui/KinevalisLogo';

interface FooterProps {
  onOpenWebApp: () => void;
  onOpenAdmin: () => void;
}

export function Footer({ onOpenWebApp, onOpenAdmin }: FooterProps) {
  return (
    <footer className="relative z-10 border-t border-neutral-200/90 dark:border-[#202024] bg-[#F5F5F7]/78 dark:bg-[#000000]/78 backdrop-blur-xs py-12">
      <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-12 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-3">
            <span
              className="inline-flex items-center gap-2 font-semibold tracking-[0.14em] text-sm text-[#111113] dark:text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              <KinevalisMark className="w-[18px] h-[18px] shrink-0" />
              <span>KINEVALIS</span>
            </span>
            <span className="font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400">
              {KINEVALIS_CONFIG.version} · {KINEVALIS_CONFIG.licenseLabel}
            </span>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Antropometria standardizzata ISAK, bilanciamento nutrizionale LARN/24h e programmazione
            dell’allenamento.
          </p>
        </div>

        <nav
          aria-label="Link rapidi footer"
          className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-neutral-600 dark:text-neutral-400"
        >
          <a href="#home" className="hover:text-[#111113] dark:hover:text-white transition-colors">
            Home
          </a>
          <a
            href="#download"
            className="hover:text-[#111113] dark:hover:text-white transition-colors"
          >
            Download
          </a>
          <a href="#faq" className="hover:text-[#111113] dark:hover:text-white transition-colors">
            FAQ
          </a>
          <a
            href="#community"
            className="hover:text-[#111113] dark:hover:text-white transition-colors"
          >
            Community
          </a>
          <a
            href="/app"
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                e.preventDefault();
                onOpenWebApp();
              }
            }}
            className="hover:text-[#111113] dark:hover:text-white transition-colors cursor-pointer"
          >
            Apri Kinevalis App
          </a>
        </nav>
      </div>

      <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-12 mt-8 pt-6 border-t border-neutral-200/80 dark:border-[#1A1A1E] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-500">
        <p>© {new Date().getFullYear()} Kinevalis. Tutti i diritti riservati.</p>
        <div className="flex items-center gap-4">
          <span className="font-mono tabular-nums">
            Release {KINEVALIS_CONFIG.version} · {KINEVALIS_CONFIG.releaseDate}
          </span>
          <span aria-hidden="true">·</span>
          <a
            href="?admin=1"
            onClick={(e) => {
              e.preventDefault();
              onOpenAdmin();
            }}
            className="hover:text-[#111113] dark:hover:text-neutral-300 transition-colors"
          >
            Area Admin
          </a>
        </div>
      </div>
    </footer>
  );
}
