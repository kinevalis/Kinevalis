import { useState, type MouseEvent } from 'react';
import { Menu, Moon, Sun, X, ArrowUpRight } from 'lucide-react';

interface NavbarProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  activeSection: string;
  onOpenWebApp: () => void;
}

const NAV_LINKS = [
  { id: 'home', label: 'Home', href: '#home' },
  { id: 'download', label: 'Download', href: '#download' },
  { id: 'faq', label: 'FAQ', href: '#faq' },
  { id: 'community', label: 'Community', href: '#community' },
] as const;

export function Navbar({ theme, onToggleTheme, activeSection, onOpenWebApp }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleOpenAppLink = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
      e.preventDefault();
      setMobileMenuOpen(false);
      onOpenWebApp();
    }
  };

  return (
    <header className="fixed top-0 inset-x-0 z-40 h-16 bg-[#F5F5F7]/85 dark:bg-[#000000]/85 backdrop-blur-md border-b border-neutral-200 dark:border-[#202024]">
      <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <a
          href="#home"
          className="flex items-center gap-2.5 font-semibold tracking-[0.14em] text-sm text-[#111113] dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-sm"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect
              x="2"
              y="2"
              width="20"
              height="20"
              rx="4"
              className="stroke-[#111113] dark:stroke-white"
              strokeWidth="1.75"
            />
            <path
              d="M8.5 7V17M8.5 12L14.5 7M10.8 10.2L15.5 17"
              className="stroke-[#2563EB] dark:stroke-[#3B82F6]"
              strokeWidth="1.9"
              strokeLinecap="square"
            />
          </svg>
          <span>KINEVALIS</span>
        </a>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Navigazione principale"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_LINKS.map((link) => {
            const isActive = activeSection === link.id;
            return (
              <a
                key={link.id}
                href={link.href}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-sm ${
                  isActive
                    ? 'text-[#111113] dark:text-white'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-[#111113] dark:hover:text-white'
                }`}
              >
                {link.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-[21px] h-[1.5px] bg-[#111113] dark:bg-white"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Theme Switch + Primary Action */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
            title={theme === 'dark' ? 'Tema chiaro' : 'Tema scuro'}
            className="h-10 w-10 inline-flex items-center justify-center rounded-lg border border-neutral-200 dark:border-[#26262B] bg-white dark:bg-[#111113] text-neutral-700 dark:text-neutral-300 hover:border-neutral-300 dark:hover:border-neutral-700 hover:text-[#111113] dark:hover:text-white transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <a
            href="/app"
            onClick={handleOpenAppLink}
            className="hidden sm:inline-flex items-center gap-1.5 h-10 px-4 text-sm font-medium rounded-lg bg-[#111113] dark:bg-white text-white dark:text-[#000000] hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-black"
          >
            <span>Apri Web App</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </a>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Chiudi menu' : 'Apri menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden h-10 w-10 inline-flex items-center justify-center rounded-lg border border-neutral-200 dark:border-[#26262B] bg-white dark:bg-[#111113] text-neutral-700 dark:text-neutral-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-neutral-200 dark:border-[#202024] bg-white dark:bg-[#111113] px-4 py-4">
          <nav className="flex flex-col gap-1" aria-label="Navigazione mobile">
            {NAV_LINKS.map((link) => (
              <a
                key={link.id}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  activeSection === link.id
                    ? 'bg-neutral-100 dark:bg-[#1C1C20] text-[#111113] dark:text-white'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-[#111113] dark:hover:text-white'
                }`}
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="mt-3 pt-3 border-t border-neutral-200 dark:border-[#222226]">
            <a
              href="/app"
              onClick={handleOpenAppLink}
              className="w-full h-11 inline-flex items-center justify-center gap-2 px-4 text-sm font-medium rounded-lg bg-[#111113] dark:bg-white text-white dark:text-[#000000] cursor-pointer"
            >
              <span>Apri Web App</span>
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
