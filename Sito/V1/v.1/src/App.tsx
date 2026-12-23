import { useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import {
  DownloadSection,
  type ReleaseDownloadPayload,
} from './components/DownloadSection';
import { FaqSection } from './components/FaqSection';
import { CommunitySection } from './components/CommunitySection';
import { Footer } from './components/Footer';
import {
  FeedbackModal,
  ReleaseDownloadModal,
  WebAppModal,
} from './components/ActionModals';
import { AdminFeedbackView } from './components/AdminFeedbackView';

const THEME_STORAGE_KEY = 'kinevalis_theme_v1';

function getInitialTheme(): 'dark' | 'light' {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // Fallback to dark theme
  }
  return 'dark';
}

function isAdminQueryActive(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('admin') === '1';
  } catch {
    return false;
  }
}

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(getInitialTheme);
  const [adminView, setAdminView] = useState<boolean>(isAdminQueryActive);
  const [activeSection, setActiveSection] = useState<string>('home');
  const [webAppModalOpen, setWebAppModalOpen] = useState(false);
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [releasePayload, setReleasePayload] = useState<ReleaseDownloadPayload | null>(
    null
  );

  // Sync Tailwind .dark class on <html> and persist preference
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write errors
    }
  }, [theme]);

  // Listen for browser back/forward navigation on ?admin=1
  useEffect(() => {
    const handlePopState = () => {
      setAdminView(isAdminQueryActive());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Track visible section for header active indicator when on main site
  useEffect(() => {
    if (adminView) return;
    const sectionIds = ['home', 'download', 'faq', 'community'];
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          setActiveSection(visible[0].target.id);
        }
      },
      {
        rootMargin: '-25% 0px -55% 0px',
        threshold: [0.1, 0.35, 0.6],
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [adminView]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const openAdminView = () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('admin', '1');
      url.hash = '';
      window.history.pushState({}, '', `${url.pathname}${url.search}`);
    } catch {
      // Ignore history API errors
    }
    setAdminView(true);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const closeAdminView = () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('admin');
      const query = url.searchParams.toString();
      window.history.pushState({}, '', `${url.pathname}${query ? `?${query}` : ''}`);
    } catch {
      // Ignore history API errors
    }
    setAdminView(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  if (adminView) {
    return (
      <AdminFeedbackView
        theme={theme}
        onToggleTheme={toggleTheme}
        onExitToSite={closeAdminView}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#111113] dark:bg-[#000000] dark:text-[#F5F5F7] transition-colors duration-200">
      <Navbar
        theme={theme}
        onToggleTheme={toggleTheme}
        activeSection={activeSection}
        onOpenWebApp={() => setWebAppModalOpen(true)}
      />

      <main>
        <HeroSection />
        <DownloadSection
          onOpenWebApp={() => setWebAppModalOpen(true)}
          onTriggerReleaseDownload={(payload) => setReleasePayload(payload)}
        />
        <FaqSection />
        <CommunitySection onOpenFeedbackModal={() => setFeedbackModalOpen(true)} />
      </main>

      <Footer
        onOpenWebApp={() => setWebAppModalOpen(true)}
        onOpenAdmin={openAdminView}
      />

      <WebAppModal
        open={webAppModalOpen}
        onClose={() => setWebAppModalOpen(false)}
      />

      <ReleaseDownloadModal
        payload={releasePayload}
        onClose={() => setReleasePayload(null)}
      />

      <FeedbackModal
        open={feedbackModalOpen}
        onClose={() => setFeedbackModalOpen(false)}
      />
    </div>
  );
}
