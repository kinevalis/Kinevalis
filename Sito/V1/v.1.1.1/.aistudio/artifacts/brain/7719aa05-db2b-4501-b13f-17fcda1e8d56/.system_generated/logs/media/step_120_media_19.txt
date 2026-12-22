/**
 * Immediately resets window scroll position and any internal scrollable containers
 * to top (y = 0) with zero smooth-scroll lag when switching views or sub-tabs.
 */
export function scrollToTopInstant(): void {
  if (typeof window === 'undefined') return;

  try {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  } catch {
    window.scrollTo(0, 0);
  }

  if (document.documentElement) {
    document.documentElement.scrollTop = 0;
  }
  if (document.body) {
    document.body.scrollTop = 0;
  }

  const root = document.getElementById('root') ?? document.body;
  if (!root) return;

  const candidates = root.querySelectorAll<HTMLElement>(
    'main, [data-scroll-container], .overflow-y-auto, .overflow-auto'
  );
  candidates.forEach((el) => {
    if (el.scrollTop > 0) {
      el.scrollTop = 0;
    }
  });
}
