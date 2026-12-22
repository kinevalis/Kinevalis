import { useState, type MouseEvent } from 'react';
import { Menu, Moon, Shield, Sun, X } from 'lucide-react';
import { KinevalisMark } from '../kinevalis-app/components/ui/KinevalisLogo';

interface NavbarProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  activeSection: string;
  onOpenAdmin: () => void;
}

const NAV_LINKS = [
  { id: 'home', label: 'Home', href: '#home' },
  { id: 'download', label: 'Download', href: '#download' },
  { id: 'faq', label: 'FAQ', href: '#faq' },
  { id: 'community', label: 'Community', href: '#community' },
] as const;

export function Navbar({ theme, onToggleTheme, activeSection, onOpenAdmin }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleOpenAdminLink = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
      e.preventDefault();
      setMobileMenuOpen(false);
      onOpenAdmin();
    }
  };

  return (
    <header className="fixed top-0 inset-x-0 z-40 h-14 sm:h-16 bg-[#F5F5F7]/90 dark:bg-[#000000]/90 backdrop-blur-md border-b border-neutral-200 dark:border-[#202024]">
      <div className="w-full max-w-[1600px] mx-auto h-full px-4 sm:px-6 lg:px-12 flex items-center justify-between gap-2 sm:gap-8">
        {/* Zone 1: Single-element Official KINEVALIS Wordmark */}
        <a
          href="#home"
          aria-label="Kinevalis — Torna in alto"
          className="inline-flex items-center gap-2 sm:gap-2.5 font-semibold tracking-[0.13em] sm:tracking-[0.14em] text-[13px] sm:text-sm text-[#111113] dark:text-white whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-sm"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          <KinevalisMark className="w-[20px] h-[20px] sm:w-[23px] sm:h-[23px] shrink-0" />
          <span className="leading-none">KINEVALIS</span>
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

        {/* Zone 3: Theme Switch + Area Admin Link (visible on single row across mobile & desktop) */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
            title={theme === 'dark' ? 'Tema chiaro' : 'Tema scuro'}
            className="h-9 w-9 sm:h-10 sm:w-10 inline-flex items-center justify-center rounded-lg border border-neutral-200 dark:border-[#26262B] bg-white dark:bg-[#111113] text-neutral-700 dark:text-neutral-300 hover:border-neutral-300 dark:hover:border-neutral-700 hover:text-[#111113] dark:hover:text-white transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <a
            href="/?admin=1"
            onClick={handleOpenAdminLink}
            className="inline-flex items-center gap-1.5 h-9 sm:h-10 px-2.5 sm:px-4 text-xs sm:text-sm font-medium rounded-lg border border-neutral-300 dark:border-[#2A2A30] bg-white dark:bg-[#111113] text-[#111113] dark:text-neutral-100 hover:border-neutral-400 dark:hover:border-neutral-600 hover:bg-neutral-50 dark:hover:bg-[#17171B] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-black"
          >
            <Shield className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400 shrink-0" aria-hidden="true" />
            <span>Area Admin</span>
          </a>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Chiudi menu' : 'Apri menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden h-9 w-9 inline-flex items-center justify-center rounded-lg border border-neutral-200 dark:border-[#26262B] bg-white dark:bg-[#111113] text-neutral-700 dark:text-neutral-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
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
              href="/?admin=1"
              onClick={handleOpenAdminLink}
              className="w-full h-11 inline-flex items-center justify-center gap-2 px-4 text-sm font-medium rounded-lg border border-neutral-300 dark:border-[#2A2A30] bg-[#F5F5F7] dark:bg-[#08080A] text-[#111113] dark:text-white cursor-pointer"
            >
              <Shield className="w-4 h-4 text-neutral-500 dark:text-neutral-400" aria-hidden="true" />
              <span>Area Admin</span>
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
