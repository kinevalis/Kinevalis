import { type MouseEvent } from 'react';
import { ArrowDown, ArrowRight, ArrowUpRight } from 'lucide-react';
import { KINEVALIS_CONFIG } from '../config/kinevalis';
import { AppPreviewShowcase } from './AppPreviewShowcase';
import { AnatomicalEditorialFigure } from './AnatomicalEditorialFigure';

interface HeroSectionProps {
  onOpenWebApp: () => void;
}

const OPERATOR_FEATURES = [
  {
    index: '01.',
    title: 'Anamnesi e codici KVC',
    description: 'Archivio assistiti ordinato con generazione immediata del codice profilo.',
  },
  {
    index: '02.',
    title: 'Antropometria e plicometria ISAK',
    description: '8 pliche, diametri e circonferenze con trend di composizione corporea.',
  },
  {
    index: '03.',
    title: 'Target LARN / Fattoriale 24h',
    description: 'Calcolo del dispendio energetico sulle 24 ore e bilanciamento macronutrienti.',
  },
  {
    index: '04.',
    title: 'Programmazione strutturata',
    description: 'Mesocicli, carichi, RPE, recuperi e foto guida sincronizzati in tempo reale.',
  },
] as const;

const CLIENT_FEATURES = [
  {
    index: '01.',
    title: 'Diario alimentare chiaro',
    description: 'Pasti, porzioni e aderenza quotidiana in un’interfaccia ordinata e serena.',
  },
  {
    index: '02.',
    title: 'Schede con foto guida',
    description: 'Esercizi ordinati per seduta con storico carichi e timer recupero integrato.',
  },
  {
    index: '03.',
    title: 'Progressi e Daily Wellness',
    description: 'Sonno, energia, peso e andamento misure sempre allineati con il coach.',
  },
  {
    index: '04.',
    title: 'Accesso KVC e PIN opzionale',
    description: 'Profilo privato protetto da codice personale e blocco locale a 4 cifre.',
  },
] as const;

const METHODOLOGY_PILLARS = [
  {
    index: '01.',
    title: 'Protocollo ISAK standardizzato',
    description: '8 pliche e circonferenze comparabili nel tempo per misurare i progressi reali.',
  },
  {
    index: '02.',
    title: 'Standard LARN e calcolo fattoriale 24h',
    description: 'Metabolismo basale e coefficienti MET integrati in piani sostenibili.',
  },
  {
    index: '03.',
    title: 'Allenamento progressivo tracciabile',
    description: 'Volumi, RPE, recuperi e storico carichi organizzati seduta dopo seduta.',
  },
] as const;

const SECURITY_PILLARS = [
  {
    index: '01.',
    title: 'Sincronizzazione cloud live',
    description: 'Schede, diario e check-in sempre aggiornati tra Operatore e Cliente.',
  },
  {
    index: '02.',
    title: 'Codici univoci KVO / KVC',
    description: 'Netta separazione tra console professionista e profilo personale cliente.',
  },
  {
    index: '03.',
    title: 'Privacy locale con PIN',
    description: 'Blocco opzionale a 4 cifre sul dispositivo del cliente per la massima discrezione.',
  },
] as const;

export function HeroSection({ onOpenWebApp }: HeroSectionProps) {
  const handleOpenAppLink = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
      e.preventDefault();
      onOpenWebApp();
    }
  };

  return (
    <section id="home" className="pt-22 pb-10 sm:pt-32 sm:pb-16">
      <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-12">
        {/* Hero Split: Value Proposition + Centered Client Smartphone Simulation */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 xl:gap-16 items-center">
          {/* Left Column */}
          <div className="lg:col-span-7 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400 mb-4 sm:mb-5">
                <span className="text-[#111113] dark:text-neutral-200 font-medium">
                  {KINEVALIS_CONFIG.version}
                </span>
                <span aria-hidden="true">·</span>
                <span>{KINEVALIS_CONFIG.licenseLabel}</span>
                <span aria-hidden="true">·</span>
                <span>Android, iOS e Desktop</span>
              </div>

              <h1
                className="text-3xl sm:text-4xl lg:text-[3.25rem] font-semibold tracking-tight leading-[1.12] sm:leading-[1.08] text-[#111113] dark:text-white mb-4 sm:mb-5"
                style={{ textWrap: 'balance' }}
              >
                Coaching sportivo, antropometria e nutrizione su basi scientifiche.
              </h1>

              <p className="text-[15px] sm:text-base leading-relaxed text-neutral-600 dark:text-neutral-400 max-w-xl xl:max-w-2xl mb-6 sm:mb-7">
                Valutazioni antropometriche e plicometriche standardizzate, programmazione
                strutturata dell’allenamento e bilanciamento nutrizionale LARN su calcolo
                fattoriale 24h: sincronizzati in cloud con codici profilo KVO/KVC e PIN opzionale.
              </p>

              {/* Primary + Secondary CTAs (thumb-friendly min-h-[44px]) */}
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
                <a
                  href="/app"
                  onClick={handleOpenAppLink}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-lg text-sm font-medium bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-black"
                >
                  <span>Apri Kinevalis App</span>
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </a>
                <div className="flex items-center gap-2.5">
                  <a
                    href="#download"
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg text-sm font-medium border border-neutral-300 dark:border-[#2A2A30] bg-white/90 dark:bg-[#111113]/90 text-[#111113] dark:text-neutral-200 hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                  >
                    <ArrowDown className="w-4 h-4" aria-hidden="true" />
                    <span>Installa l’App</span>
                  </a>
                  <a
                    href="#faq"
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 text-sm font-medium text-neutral-600 dark:text-neutral-400 hover:text-[#111113] dark:hover:text-white transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg"
                  >
                    <span>Esplora le FAQ</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>

            {/* Quiet Methodological Proof Strip */}
            <div className="mt-7 sm:mt-9 pt-5 border-t border-neutral-200/90 dark:border-[#202024] grid grid-cols-3 gap-3 sm:gap-4 max-w-xl xl:max-w-2xl">
              <div>
                <p className="font-mono tabular-nums text-xs sm:text-sm font-semibold text-[#111113] dark:text-white">
                  ISAK · 8 pliche
                </p>
                <p className="text-[11px] sm:text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 leading-snug">
                  Antropometria standard
                </p>
              </div>
              <div>
                <p className="font-mono tabular-nums text-xs sm:text-sm font-semibold text-[#111113] dark:text-white">
                  LARN · 24h
                </p>
                <p className="text-[11px] sm:text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 leading-snug">
                  Calcolo fattoriale
                </p>
              </div>
              <div>
                <p className="font-mono tabular-nums text-xs sm:text-sm font-semibold text-[#111113] dark:text-white">
                  KVO / KVC
                </p>
                <p className="text-[11px] sm:text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 leading-snug">
                  Cloud sync e PIN
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Centered Client Smartphone Focal Point */}
          <div className="lg:col-span-5 flex items-center justify-center">
            <AppPreviewShowcase />
          </div>
        </div>

        {/* Section 1 (Compact): Architettura a doppio ruolo · Operatore e Cliente */}
        <div className="mt-10 sm:mt-16 pt-10 border-t border-neutral-200/90 dark:border-[#202024]">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 sm:gap-4 mb-6">
            <div>
              <p className="font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                Architettura a doppio ruolo · Operatore e Cliente
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#111113] dark:text-white">
                Due ambienti separati, un unico percorso.
              </h2>
            </div>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-md leading-relaxed">
              Rigore tecnico per chi guida la preparazione, chiarezza essenziale per chi la vive
              ogni giorno.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 items-stretch">
            {/* Esperienza Operatore */}
            <article className="rounded-xl border border-neutral-200 dark:border-[#242428] bg-white/95 dark:bg-[#111113]/95 backdrop-blur-xs p-5 sm:p-6 flex flex-col">
              <div className="pb-3.5 border-b border-neutral-200 dark:border-[#222226] flex items-baseline justify-between gap-3">
                <div>
                  <p className="text-[11px] font-mono tabular-nums font-medium text-[#1D4ED8] dark:text-[#60A5FA]">
                    Accesso KVO · Area Professionista
                  </p>
                  <h3 className="text-lg font-semibold text-[#111113] dark:text-white mt-0.5">
                    Esperienza Operatore
                  </h3>
                </div>
                <span className="text-xs text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                  Coach e Specialisti
                </span>
              </div>

              <ol className="divide-y divide-neutral-200/80 dark:divide-[#222226] mt-1 flex-1">
                {OPERATOR_FEATURES.map((item) => (
                  <li key={item.index} className="py-3 last:pb-0">
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-mono tabular-nums text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] shrink-0">
                        {item.index}
                      </span>
                      <div className="min-w-0">
                        <h4 className="text-sm font-medium text-[#111113] dark:text-white leading-snug">
                          {item.title}
                        </h4>
                        <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-0.5 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </article>

            {/* Esperienza Cliente */}
            <article className="rounded-xl border border-neutral-200 dark:border-[#242428] bg-white/95 dark:bg-[#111113]/95 backdrop-blur-xs p-5 sm:p-6 flex flex-col">
              <div className="pb-3.5 border-b border-neutral-200 dark:border-[#222226] flex items-baseline justify-between gap-3">
                <div>
                  <p className="text-[11px] font-mono tabular-nums font-medium text-[#047857] dark:text-[#34D399]">
                    Accesso KVC · Area Personale
                  </p>
                  <h3 className="text-lg font-semibold text-[#111113] dark:text-white mt-0.5">
                    Esperienza Cliente
                  </h3>
                </div>
                <span className="text-xs text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                  Atleti e Assistiti
                </span>
              </div>

              <ol className="divide-y divide-neutral-200/80 dark:divide-[#222226] mt-1 flex-1">
                {CLIENT_FEATURES.map((item) => (
                  <li key={item.index} className="py-3 last:pb-0">
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-mono tabular-nums text-xs font-medium text-[#047857] dark:text-[#34D399] shrink-0">
                        {item.index}
                      </span>
                      <div className="min-w-0">
                        <h4 className="text-sm font-medium text-[#111113] dark:text-white leading-snug">
                          {item.title}
                        </h4>
                        <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-0.5 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </article>
          </div>

          {/* Dedicated Horizontal Visual Slot: Squat & Resistance Biomechanics (Right on Desktop, Stacked on Mobile) */}
          <div className="mt-8 sm:mt-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
            <div className="lg:col-span-5 space-y-2.5">
              <p className="font-mono tabular-nums text-xs text-[#1D4ED8] dark:text-[#60A5FA]">
                Programmazione del carico · Catena cinetica
              </p>
              <h3 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#111113] dark:text-white">
                Dalla scheda in studio all’esecuzione in sala.
              </h3>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Ogni esercitazione prescritta dall’Operatore si traduce in serie, carichi, RPE e
                recuperi chiari sullo smartphone del Cliente, mantenendo allineati tecnica,
                progressione e storico di volume nel tempo.
              </p>
            </div>
            <div className="hidden lg:flex lg:col-span-7 items-center justify-center">
              <AnatomicalEditorialFigure
                src="/images/anatomia-squat.png"
                alt="Illustrazione anatomica dell'esecuzione dello squat con bilanciere e attivazione delle catene muscolari"
                kicker="Allenamento contro resistenza"
                caption="Biomeccanica del carico e attivazione muscolare"
                orientation="horizontal"
              />
            </div>
          </div>
        </div>

        {/* Section 2 (Compact): Metodo scientifico · Protezione dei dati */}
        <div className="mt-10 sm:mt-14 pt-10 border-t border-neutral-200/90 dark:border-[#202024]">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 sm:gap-4 mb-6">
            <div>
              <p className="font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                Metodo scientifico · Protezione dei dati
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#111113] dark:text-white">
                Solidità metodologica e sicurezza operativa.
              </h2>
            </div>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-md leading-relaxed">
              Protocolli riconosciuti per il lavoro in studio e cloud sincronizzato con accesso
              riservato.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
            {/* Dedicated Vertical Visual Slot: ISAK Skinfold Caliper (Desktop-only Left Column) */}
            <div className="hidden lg:flex lg:col-span-4 items-center justify-center">
              <AnatomicalEditorialFigure
                src="/images/anatomia-plicometro.png"
                alt="Illustrazione anatomica della rilevazione antropometrica con plicometro su punti di repere ISAK"
                kicker="Protocollo ISAK · Plicometria"
                caption="Rilevazione pliche cutanee e punti di repere"
                orientation="vertical"
              />
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-10 rounded-xl border border-neutral-200 dark:border-[#242428] bg-white/95 dark:bg-[#111113]/95 backdrop-blur-xs p-5 sm:p-6">
            <div>
              <h3 className="text-xs font-mono tabular-nums font-medium text-[#1D4ED8] dark:text-[#60A5FA] pb-2.5 border-b border-neutral-200 dark:border-[#222226]">
                Solidità metodologica
              </h3>
              <ol className="divide-y divide-neutral-200/80 dark:divide-[#202024]">
                {METHODOLOGY_PILLARS.map((item) => (
                  <li key={item.index} className="py-3 last:pb-0">
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-mono tabular-nums text-xs text-neutral-400 dark:text-neutral-500 shrink-0">
                        {item.index}
                      </span>
                      <div>
                        <h4 className="text-sm font-medium text-[#111113] dark:text-white leading-snug">
                          {item.title}
                        </h4>
                        <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-0.5 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div>
              <h3 className="text-xs font-mono tabular-nums font-medium text-[#047857] dark:text-[#34D399] pb-2.5 border-b border-neutral-200 dark:border-[#222226]">
                Sicurezza e continuità
              </h3>
              <ol className="divide-y divide-neutral-200/80 dark:divide-[#202024]">
                {SECURITY_PILLARS.map((item) => (
                  <li key={item.index} className="py-3 last:pb-0">
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-mono tabular-nums text-xs text-neutral-400 dark:text-neutral-500 shrink-0">
                        {item.index}
                      </span>
                      <div>
                        <h4 className="text-sm font-medium text-[#111113] dark:text-white leading-snug">
                          {item.title}
                        </h4>
                        <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-0.5 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
          </div>
        </div>
      </div>
    </section>
  );
}
