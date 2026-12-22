import { useMemo, useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { FAQ_ITEMS, type FaqCategory } from '../config/kinevalis';

const CATEGORIES: FaqCategory[] = [
  'Tutte',
  'Generale',
  'Codici e Sync',
  'Privacy e Sicurezza',
  'Installazione',
];

export function FaqSection() {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<FaqCategory>('Tutte');
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({
    gratuita: true,
    'codici-kvo-kvc': false,
  });

  const filteredItems = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      const matchesCategory =
        selectedCategory === 'Tutte' || item.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!normalized) return true;

      const haystack = [
        item.question,
        item.category,
        ...item.answer,
        ...item.keywords,
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(normalized);
    });
  }, [query, selectedCategory]);

  const toggleItem = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const resetFilters = () => {
    setQuery('');
    setSelectedCategory('Tutte');
  };

  return (
    <section
      id="faq"
      className="py-10 sm:py-20 border-t border-neutral-200/90 dark:border-[#202024]"
    >
      <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          {/* Left Sticky Summary & Search Controls */}
          <div className="lg:col-span-4">
            <div className="lg:sticky lg:top-24">
              <p className="font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400 mb-2">
                Documentazione · Risoluzione problemi
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#111113] dark:text-white">
                Domande frequenti
              </h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2.5 leading-relaxed">
                Chiarimenti su metodologia, accesso riservato con codici KVO/KVC, protezione dei
                dati con PIN opzionale, sincronizzazione cloud e installazione sui dispositivi.
              </p>

              {/* Quick FAQ Search Input */}
              <div className="mt-6">
                <label htmlFor="faq-search" className="sr-only">
                  Cerca nelle FAQ
                </label>
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="faq-search"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Cerca (es. KVO, PIN, APK, aggiornamenti)..."
                    className="w-full h-11 pl-10 pr-10 rounded-lg border border-neutral-200 dark:border-[#26262B] bg-white dark:bg-[#111113] text-sm text-[#111113] dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6] transition-colors"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label="Cancella ricerca"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 h-7 w-7 inline-flex items-center justify-center rounded-md text-neutral-400 hover:text-[#111113] dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Topic Filter Tabs */}
              <div
                className="mt-4 flex flex-wrap gap-1.5"
                role="group"
                aria-label="Filtra FAQ per argomento"
              >
                {CATEGORIES.map((category) => {
                  const active = selectedCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setSelectedCategory(category)}
                      className={`h-8 px-3 rounded-md text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#111113] dark:bg-white text-white dark:text-[#000000]'
                          : 'border border-neutral-200 dark:border-[#242428] bg-white dark:bg-[#111113] text-neutral-600 dark:text-neutral-400 hover:text-[#111113] dark:hover:text-white'
                      }`}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>

              {/* Quiet unboxed results count */}
              <p className="mt-4 font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400">
                {filteredItems.length} di {FAQ_ITEMS.length} argomenti visibili
              </p>
            </div>
          </div>

          {/* Right Column: Accordion List */}
          <div className="lg:col-span-8">
            {filteredItems.length === 0 ? (
              <div className="rounded-xl border border-neutral-200 dark:border-[#242428] bg-white dark:bg-[#111113] p-8 text-center">
                <p className="text-sm font-medium text-[#111113] dark:text-white">
                  Nessuna domanda trovata per “{query}”.
                </p>
                <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1.5">
                  Prova un termine più generico oppure reimposta i filtri.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 h-9 px-4 rounded-lg text-xs font-medium border border-neutral-300 dark:border-[#2A2A30] text-[#111113] dark:text-neutral-200 hover:border-neutral-400 dark:hover:border-neutral-600 cursor-pointer"
                >
                  Mostra tutte le FAQ
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-neutral-200 dark:border-[#242428] bg-white dark:bg-[#111113] divide-y divide-neutral-200 dark:divide-[#222226] overflow-hidden">
                {filteredItems.map((item, idx) => {
                  const isOpen = Boolean(openIds[item.id]);
                  const panelId = `faq-panel-${item.id}`;
                  const buttonId = `faq-btn-${item.id}`;
                  return (
                    <div key={item.id}>
                      <h3>
                        <button
                          id={buttonId}
                          type="button"
                          aria-expanded={isOpen}
                          aria-controls={panelId}
                          onClick={() => toggleItem(item.id)}
                          className="w-full px-5 sm:px-6 py-5 text-left flex items-start justify-between gap-4 hover:bg-neutral-50 dark:hover:bg-[#16161A] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2563EB]"
                        >
                          <div className="min-w-0">
                            <span className="block font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                              {String(idx + 1).padStart(2, '0')} · {item.category}
                            </span>
                            <span className="block text-sm sm:text-base font-medium text-[#111113] dark:text-white leading-snug">
                              {item.question}
                            </span>
                          </div>
                          <ChevronDown
                            className={`w-4 h-4 mt-1 shrink-0 text-neutral-500 dark:text-neutral-400 transition-transform duration-150 ${
                              isOpen ? 'rotate-180 text-[#111113] dark:text-white' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      </h3>

                      {isOpen && (
                        <div
                          id={panelId}
                          role="region"
                          aria-labelledby={buttonId}
                          className="px-5 sm:px-6 pb-5 pt-0.5 space-y-3 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed"
                        >
                          {item.answer.map((paragraph, pIndex) => (
                            <p key={pIndex}>{paragraph}</p>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
