import { ArrowRight, Check, Minus, X } from 'lucide-react';
import { AnatomicalEditorialFigure } from './AnatomicalEditorialFigure';

const PROTOCOL_PHASES = [
  {
    step: '01',
    accent: 'text-[#1D4ED8] dark:text-[#60A5FA]',
    title: 'Valutazione Antropometrica e Plicometrica',
    detail: '8 pliche ISAK, diametri e circonferenze con composizione corporea e storico.',
    output: 'Σ8 Pliche · Massa Grassa % · FFM',
  },
  {
    step: '02',
    accent: 'text-[#1D4ED8] dark:text-[#60A5FA]',
    title: 'Calcolo Dispendio Fattoriale 24h / MET',
    detail: 'Metabolismo basale e attività sulle 24 ore mediante coefficienti MET e LAF.',
    output: 'BMR · LAF · TDEE 24h',
  },
  {
    step: '03',
    accent: 'text-[#047857] dark:text-[#34D399]',
    title: 'Programmazione Allenamento e Piano LARN',
    detail: 'Mesocicli con carichi, RPE e foto guida integrati al piano nutrizionale LARN.',
    output: 'Mesociclo · Target kcal e Macro',
  },
  {
    step: '04',
    accent: 'text-[#047857] dark:text-[#34D399]',
    title: 'Sincronizzazione Live Operatore–Cliente',
    detail: 'Invio immediato sul profilo KVC con aggiornamento live di sedute, diario e wellness.',
    output: 'Sync Cloud · KVO / KVC · PIN',
  },
] as const;

const COMPARISON_ROWS = [
  {
    index: '01',
    dimension: 'Valutazione corporea',
    traditionalLabel: 'Dati frammentati',
    traditional:
      'Fogli sparsi e formule non standardizzate, difficili da confrontare tra una visita e l’altra.',
    kinevalisLabel: 'Protocollo ISAK',
    kinevalis:
      'Rilevazione standardizzata a 8 pliche con calcolo automatico della composizione corporea e trend cronologico.',
  },
  {
    index: '02',
    dimension: 'Dispendio energetico',
    traditionalLabel: 'Stime generiche',
    traditional:
      'Coefficienti statici approssimati e ricalcoli manuali a ogni variazione di carico o abitudini.',
    kinevalisLabel: 'Fattoriale 24h / MET',
    kinevalis:
      'Calcolo fattoriale sulle 24 ore integrato con gli standard LARN e aggiornamento immediato dei macronutrienti.',
  },
  {
    index: '03',
    dimension: 'Schede e piano nutrizionale',
    traditionalLabel: 'Documenti statici',
    traditional:
      'PDF inviati in chat subito superati al primo cambio di carico, serie o alternativa alimentare.',
    kinevalisLabel: 'Piano interattivo',
    kinevalis:
      'Schede con foto guida, storico carichi, timer recupero e diario alimentare sempre aggiornati sull’app.',
  },
  {
    index: '04',
    dimension: 'Monitoraggio quotidiano',
    traditionalLabel: 'Feedback tardivo',
    traditional:
      'Messaggi sparsi e resoconti soggettivi raccolti solo a fine settimana o in visita di controllo.',
    kinevalisLabel: 'Sync in tempo reale',
    kinevalis:
      'Check-in Daily Wellness, pesate settimanali e aderenza ai pasti visibili subito nella console Operatore.',
  },
  {
    index: '05',
    dimension: 'Privacy e controllo accessi',
    traditionalLabel: 'Archivi esposti',
    traditional:
      'File locali duplicati tra più dispositivi senza separazione netta tra note tecniche e vista cliente.',
    kinevalisLabel: 'KVO / KVC + PIN',
    kinevalis:
      'Profili isolati in cloud tramite codici univoci Operatore/Cliente e blocco locale PIN opzionale a 4 cifre.',
  },
] as const;

export function OperationalProtocolSection() {
  return (
    <section
      id="protocollo"
      className="py-10 sm:py-16 border-t border-neutral-200/90 dark:border-[#202024]"
    >
      <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-12 space-y-10 sm:space-y-12">
        {/* Part 1: 4-Phase Operational Protocol Visual Flow */}
        <div>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 sm:gap-4 mb-6">
            <div>
              <p className="font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                Flusso clinico-sportivo · 4 fasi integrate
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#111113] dark:text-white">
                Protocollo Operativo Kinevalis.
              </h2>
            </div>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-md leading-relaxed">
              Dalla plicometria iniziale alla sincronizzazione quotidiana sullo smartphone del
              cliente, senza strumenti scollegati.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
            <ol className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {PROTOCOL_PHASES.map((phase, idx) => (
              <li
                key={phase.step}
                className="rounded-xl border border-neutral-200 dark:border-[#242428] bg-white/95 dark:bg-[#111113]/95 backdrop-blur-xs p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-neutral-200/80 dark:border-[#222226]">
                    <span className={`font-mono tabular-nums text-xs font-semibold ${phase.accent}`}>
                      Fase {phase.step}
                    </span>
                    {idx < PROTOCOL_PHASES.length - 1 ? (
                      <ArrowRight
                        className="w-3.5 h-3.5 text-neutral-400 dark:text-neutral-500 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <span className="font-mono text-[11px] text-[#047857] dark:text-[#34D399]">
                        Ciclo continuo
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm sm:text-[15px] font-semibold text-[#111113] dark:text-white mt-3 leading-snug">
                    {phase.title}
                  </h3>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1.5 leading-relaxed">
                    {phase.detail}
                  </p>
                </div>

                <p className="pt-3 border-t border-neutral-200/80 dark:border-[#222226] font-mono tabular-nums text-[11px] text-neutral-500 dark:text-neutral-400">
                  {phase.output}
                </p>
              </li>
            ))}
            </ol>

            {/* Dedicated Vertical Visual Slot: Dynamic Sport Biomechanics (Desktop-only Right Column) */}
            <div className="hidden lg:flex lg:col-span-4 items-center justify-center">
              <AnatomicalEditorialFigure
                src="/images/anatomia-sport.png"
                alt="Illustrazione anatomica di gesto sportivo dinamico e catene cinetiche in movimento"
                kicker="Performance atletica"
                caption="Biomeccanica del gesto sportivo dinamico"
                orientation="vertical"
              />
            </div>
          </div>
        </div>

        {/* Part 2: Redesigned Adaptive "Confronto operativo" (Desktop Table + Mobile Stacked Cards) */}
        <div>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 mb-6">
            <div>
              <p className="font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                Confronto operativo · Metodo a confronto
              </p>
              <h3 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#111113] dark:text-white">
                Gestione Tradizionale vs. Metodo Integrato Kinevalis.
              </h3>
            </div>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-md leading-relaxed">
              Cinque differenze concrete tra documenti scollegati e un ambiente scientifico
              unificato.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
            {/* Dedicated Vertical Visual Slot: Sports Nutrition & Metabolism (Desktop-only Left Column) */}
            <div className="hidden lg:flex lg:col-span-4 order-2 lg:order-1 items-center justify-center">
              <AnatomicalEditorialFigure
                src="/images/anatomia-nutrizione.png"
                alt="Illustrazione anatomica dedicata alla nutrizione sportiva, al metabolismo e al recupero muscolare"
                kicker="Nutrizione sportiva · LARN 24h"
                caption="Bilanciamento energetico e macronutrienti"
                orientation="vertical"
              />
            </div>

            <div className="lg:col-span-8 order-1 lg:order-2">
          {/* Desktop & Tablet View (md:block): Structured Comparative Table with Highlighted Kinevalis Column */}
          <div className="hidden md:block rounded-xl border border-neutral-200 dark:border-[#242428] bg-white/95 dark:bg-[#111113]/95 backdrop-blur-xs overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="border-b border-neutral-200 dark:border-[#24242A]">
                  <th
                    scope="col"
                    className="py-4 px-5 bg-[#F5F5F7] dark:bg-[#151519] text-xs font-mono font-medium text-neutral-500 dark:text-neutral-400 w-[23%]"
                  >
                    Criterio operativo
                  </th>
                  <th
                    scope="col"
                    className="py-4 px-5 bg-[#F5F5F7] dark:bg-[#151519] text-xs font-mono font-medium text-neutral-500 dark:text-neutral-400 w-[35%] border-l border-neutral-200/80 dark:border-[#222228]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Minus className="w-3.5 h-3.5 text-neutral-400" aria-hidden="true" />
                      <span>Gestione Tradizionale</span>
                    </span>
                  </th>
                  <th
                    scope="col"
                    className="py-4 px-5 bg-[#2563EB]/[0.07] dark:bg-[#3B82F6]/[0.12] text-xs font-mono font-semibold text-[#1D4ED8] dark:text-[#60A5FA] w-[42%] border-l border-[#2563EB]/20 dark:border-[#3B82F6]/25"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Check
                        className="w-3.5 h-3.5 text-[#059669] dark:text-[#34D399]"
                        aria-hidden="true"
                      />
                      <span>Metodo Integrato Kinevalis</span>
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200/80 dark:divide-[#222228] text-sm">
                {COMPARISON_ROWS.map((row) => (
                  <tr
                    key={row.dimension}
                    className="transition-colors hover:bg-neutral-50/70 dark:hover:bg-[#15151A]/60"
                  >
                    <th
                      scope="row"
                      className="py-4 px-5 align-top font-semibold text-[#111113] dark:text-white"
                    >
                      <span className="block font-mono tabular-nums text-[11px] font-medium text-neutral-400 dark:text-neutral-500 mb-0.5">
                        {row.index}
                      </span>
                      <span className="leading-snug">{row.dimension}</span>
                    </th>

                    <td className="py-4 px-5 align-top border-l border-neutral-200/70 dark:border-[#222228] text-neutral-600 dark:text-neutral-400">
                      <div className="flex items-start gap-2.5">
                        <span
                          aria-hidden="true"
                          className="mt-0.5 w-5 h-5 rounded-md border border-neutral-200 dark:border-[#2A2A32] bg-neutral-100 dark:bg-[#1A1A20] text-neutral-400 dark:text-neutral-500 inline-flex items-center justify-center shrink-0"
                        >
                          <X className="w-3 h-3" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-mono text-neutral-500 dark:text-neutral-500 mb-0.5">
                            {row.traditionalLabel}
                          </p>
                          <p className="text-sm leading-relaxed">{row.traditional}</p>
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-5 align-top border-l border-[#2563EB]/20 dark:border-[#3B82F6]/25 bg-[#2563EB]/[0.03] dark:bg-[#3B82F6]/[0.05] text-[#111113] dark:text-neutral-100">
                      <div className="flex items-start gap-2.5">
                        <span
                          aria-hidden="true"
                          className="mt-0.5 w-5 h-5 rounded-md bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#000000] inline-flex items-center justify-center shrink-0"
                        >
                          <Check className="w-3 h-3" strokeWidth={2.5} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-mono font-medium text-[#047857] dark:text-[#34D399] mb-0.5">
                            {row.kinevalisLabel}
                          </p>
                          <p className="text-sm leading-relaxed">{row.kinevalis}</p>
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile View (md:hidden): Stacked Compact Comparison Cards (Zero Horizontal Scroll) */}
          <div className="md:hidden space-y-3.5">
            {COMPARISON_ROWS.map((row) => (
              <article
                key={row.dimension}
                className="rounded-xl border border-neutral-200 dark:border-[#242428] bg-white/95 dark:bg-[#111113]/95 backdrop-blur-xs overflow-hidden"
              >
                {/* Criterion Header */}
                <div className="px-4 py-3 border-b border-neutral-200 dark:border-[#222226] bg-[#F5F5F7]/80 dark:bg-[#151519] flex items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-[#111113] dark:text-white leading-snug">
                    {row.dimension}
                  </h4>
                  <span className="font-mono tabular-nums text-[11px] text-neutral-400 dark:text-neutral-500 shrink-0">
                    {row.index} / 05
                  </span>
                </div>

                {/* Comparison Body */}
                <div className="divide-y divide-neutral-200/80 dark:divide-[#222226]">
                  {/* Traditional Row (Muted) */}
                  <div className="px-4 py-3.5">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        aria-hidden="true"
                        className="w-4 h-4 rounded-sm border border-neutral-300 dark:border-[#2E2E36] bg-neutral-100 dark:bg-[#1A1A20] text-neutral-400 dark:text-neutral-500 inline-flex items-center justify-center shrink-0"
                      >
                        <X className="w-2.5 h-2.5" />
                      </span>
                      <span className="font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
                        Gestione Tradizionale · {row.traditionalLabel}
                      </span>
                    </div>
                    <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed pl-6">
                      {row.traditional}
                    </p>
                  </div>

                  {/* Kinevalis Row (High-Contrast Highlight) */}
                  <div className="px-4 py-3.5 bg-[#2563EB]/[0.035] dark:bg-[#3B82F6]/[0.06]">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        aria-hidden="true"
                        className="w-4 h-4 rounded-sm bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#000000] inline-flex items-center justify-center shrink-0"
                      >
                        <Check className="w-2.5 h-2.5" strokeWidth={2.5} />
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-[#047857] dark:text-[#34D399]">
                        Kinevalis · {row.kinevalisLabel}
                      </span>
                    </div>
                    <p className="text-sm text-[#111113] dark:text-neutral-100 leading-relaxed pl-6">
                      {row.kinevalis}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
