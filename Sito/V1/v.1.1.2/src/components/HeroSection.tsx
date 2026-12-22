import { useState, type MouseEvent } from 'react';
import { ArrowDown, ArrowRight, ArrowUpRight, Lock, Check } from 'lucide-react';
import { KINEVALIS_CONFIG } from '../config/kinevalis';

type PreviewRole = 'operator' | 'client';

interface HeroSectionProps {
  onOpenWebApp: () => void;
}

const OPERATOR_FEATURES = [
  {
    index: '01.',
    title: 'Gestione clienti e anamnesi strutturata',
    description:
      'Archivio ordinato dei profili assistiti con storico misurazioni, note clinico-sportive e assegnazione immediata del codice KVC.',
  },
  {
    index: '02.',
    title: 'Valutazione plicometrica e antropometria ISAK',
    description:
      'Inserimento rapido di 8 pliche cutanee, diametri e circonferenze secondo protocollo ISAK con calcolo istantaneo di composizione corporea e somatotipo.',
  },
  {
    index: '03.',
    title: 'Target calorici LARN / Fattoriale 24h',
    description:
      'Stima scientifica del metabolismo basale e del dispendio energetico giornaliero tramite metodo fattoriale sulle 24 ore e distribuzione dei macronutrienti.',
  },
  {
    index: '04.',
    title: 'Creazione schede e progressione carichi',
    description:
      'Programmazione di mesocicli, serie, ripetizioni, RPE, tempi di recupero e abbinamento di foto esecutive dal catalogo esercizi.',
  },
];

const CLIENT_FEATURES = [
  {
    index: '01.',
    title: 'Diario alimentare senza numeri calorici ansiogeni',
    description:
      'Interfaccia calma orientata a porzioni, qualità dei pasti e aderenza quotidiana, nascondendo i calcoli calorici tecnici quando non necessari.',
  },
  {
    index: '02.',
    title: 'Schede allenamento con foto guida',
    description:
      'Sessioni ordinate giorno per giorno con fotografie esecutive chiare, registrazione dei carichi utilizzati e cronometro integrato per il recupero.',
  },
  {
    index: '03.',
    title: 'Daily Wellness in 20 secondi',
    description:
      'Monitoraggio essenziale di sonno, percezione della fatica, idratazione e umore per fornire al coach un feedback costante prima della seduta.',
  },
  {
    index: '04.',
    title: 'Accesso privato con PIN a 4 cifre',
    description:
      'Protezione immediata dell’app sul dispositivo personale tramite codice KVC dedicato e blocco locale PIN a 4 cifre.',
  },
];

export function HeroSection({ onOpenWebApp }: HeroSectionProps) {
  const [previewRole, setPreviewRole] = useState<PreviewRole>('operator');

  const handleOpenAppLink = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
      e.preventDefault();
      onOpenWebApp();
    }
  };

  return (
    <section id="home" className="pt-28 pb-20 sm:pt-36 sm:pb-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Hero Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-stretch">
          {/* Left Column: Value Proposition & Primary Actions */}
          <div className="lg:col-span-6 flex flex-col justify-between">
            <div>
              {/* Clean unboxed version metadata (no pill box) */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400 mb-6">
                <span className="text-[#111113] dark:text-neutral-200 font-medium">
                  {KINEVALIS_CONFIG.version}
                </span>
                <span aria-hidden="true">·</span>
                <span>{KINEVALIS_CONFIG.licenseLabel}</span>
                <span aria-hidden="true">·</span>
                <span>Android, iOS e Desktop</span>
              </div>

              <h1
                className="text-[clamp(2.25rem,4vw,3.5rem)] font-semibold tracking-tight leading-[1.08] text-[#111113] dark:text-white mb-6"
                style={{ textWrap: 'balance' }}
              >
                Coaching sportivo, antropometria e nutrizione senza rumore.
              </h1>

              <p className="text-base sm:text-lg leading-relaxed text-neutral-600 dark:text-neutral-400 max-w-xl mb-8">
                Kinevalis riunisce il metodo scientifico per il professionista — protocollo
                antropometrico ISAK, dispendio energetico LARN / Fattoriale 24h e programmazione
                dell’allenamento — con un’app quotidiana leggera e rassicurante per il cliente.
              </p>

              {/* Primary + Secondary CTAs */}
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="/app"
                  onClick={handleOpenAppLink}
                  className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-lg text-sm font-medium bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-black"
                >
                  <span>Apri Kinevalis App</span>
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </a>
                <a
                  href="#download"
                  className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg text-sm font-medium border border-neutral-300 dark:border-[#2A2A30] bg-white dark:bg-[#111113] text-[#111113] dark:text-neutral-200 hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                >
                  <ArrowDown className="w-4 h-4" aria-hidden="true" />
                  <span>Installa l’App</span>
                </a>
                <a
                  href="#faq"
                  className="inline-flex items-center justify-center gap-1.5 h-11 px-3 text-sm font-medium text-neutral-600 dark:text-neutral-400 hover:text-[#111113] dark:hover:text-white transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg"
                >
                  <span>Esplora le FAQ</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>

            {/* Quiet methodological facts strip */}
            <div className="mt-10 pt-6 border-t border-neutral-200 dark:border-[#202024] grid grid-cols-3 gap-4">
              <div>
                <p className="font-mono tabular-nums text-sm font-semibold text-[#111113] dark:text-white">
                  ISAK · 8 pliche
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                  Protocollo antropometrico
                </p>
              </div>
              <div>
                <p className="font-mono tabular-nums text-sm font-semibold text-[#111113] dark:text-white">
                  LARN · 24h
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                  Dispendio fattoriale
                </p>
              </div>
              <div>
                <p className="font-mono tabular-nums text-sm font-semibold text-[#111113] dark:text-white">
                  KVO / KVC
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                  Sync separata e PIN
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Live-Themed Interface Preview */}
          <div className="lg:col-span-6 flex flex-col">
            <div className="flex-1 flex flex-col rounded-xl border border-neutral-200 dark:border-[#242428] bg-white dark:bg-[#111113] overflow-hidden">
              {/* Preview Top Bar with Role Switcher */}
              <div className="px-4 sm:px-5 py-3.5 border-b border-neutral-200 dark:border-[#222226] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                  <span className="text-[#111113] dark:text-neutral-200 font-medium">
                    Anteprima App
                  </span>
                  <span aria-hidden="true">/</span>
                  <span
                    className={
                      previewRole === 'operator'
                        ? 'text-[#1D4ED8] dark:text-[#60A5FA]'
                        : 'text-[#047857] dark:text-[#34D399]'
                    }
                  >
                    {previewRole === 'operator' ? 'KVO-8421' : 'KVC-3194'}
                  </span>
                </div>

                {/* Interactive Segmented Switcher */}
                <div
                  role="tablist"
                  aria-label="Seleziona anteprima interfaccia"
                  className="inline-flex items-center p-1 rounded-lg bg-[#F5F5F7] dark:bg-[#000000] border border-neutral-200/80 dark:border-[#222226]"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={previewRole === 'operator'}
                    onClick={() => setPreviewRole('operator')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                      previewRole === 'operator'
                        ? 'bg-[#2563EB] text-white'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-[#111113] dark:hover:text-white'
                    }`}
                  >
                    Operatore
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={previewRole === 'client'}
                    onClick={() => setPreviewRole('client')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                      previewRole === 'client'
                        ? 'bg-[#059669] text-white'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-[#111113] dark:hover:text-white'
                    }`}
                  >
                    Cliente
                  </button>
                </div>
              </div>

              {/* Preview Body */}
              {previewRole === 'operator' ? (
                <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-5">
                  <div>
                    <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-neutral-200/80 dark:border-[#222226]">
                      <div>
                        <p className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA]">
                          Area Operatore · Valutazione Antropometrica
                        </p>
                        <h2 className="text-lg font-semibold text-[#111113] dark:text-white mt-0.5">
                          Marco Bellini
                        </h2>
                      </div>
                      <span className="font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400">
                        KVC-3194 · Rilievo #04
                      </span>
                    </div>

                    {/* Tabular ISAK Metrics */}
                    <div className="grid grid-cols-3 gap-4 py-4 border-b border-neutral-200/80 dark:border-[#222226]">
                      <div>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          Σ8 Pliche ISAK
                        </p>
                        <p className="font-mono tabular-nums text-lg font-semibold text-[#111113] dark:text-white mt-1">
                          74,2 <span className="text-xs font-normal text-neutral-500">mm</span>
                        </p>
                        <p className="font-mono tabular-nums text-xs text-[#1D4ED8] dark:text-[#60A5FA] mt-0.5">
                          −6,8 mm vs T0
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          Massa Grassa
                        </p>
                        <p className="font-mono tabular-nums text-lg font-semibold text-[#111113] dark:text-white mt-1">
                          13,4<span className="text-xs font-normal text-neutral-500">%</span>
                        </p>
                        <p className="font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                          Peso 78,6 kg
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          TDEE 24h (LARN)
                        </p>
                        <p className="font-mono tabular-nums text-lg font-semibold text-[#111113] dark:text-white mt-1">
                          2.920 <span className="text-xs font-normal text-neutral-500">kcal</span>
                        </p>
                        <p className="font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                          LAF 1,68
                        </p>
                      </div>
                    </div>

                    {/* Macro Target & Protocol Breakdown */}
                    <div className="py-4 space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-neutral-500 dark:text-neutral-400">
                          Target giornaliero assegnato
                        </span>
                        <span className="font-mono tabular-nums text-[#111113] dark:text-neutral-200">
                          2.650 kcal · P 165g · C 310g · L 82g
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-neutral-100 dark:bg-[#1E1E24] overflow-hidden flex">
                        <div className="h-full bg-[#2563EB] dark:bg-[#3B82F6]" style={{ width: '25%' }} />
                        <div className="h-full bg-neutral-400 dark:bg-neutral-500" style={{ width: '47%' }} />
                        <div className="h-full bg-neutral-300 dark:bg-neutral-700" style={{ width: '28%' }} />
                      </div>
                      <div className="flex items-center justify-between text-xs pt-1 text-neutral-500 dark:text-neutral-400">
                        <span>Scheda attiva: Mesociclo 02 — Forza & Ipertrofia</span>
                        <span className="font-mono tabular-nums">4 sedute/sett</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-neutral-200/80 dark:border-[#222226] flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
                    <span>Calcoli calorici visibili solo in Area Operatore</span>
                    <span className="font-mono tabular-nums text-[#1D4ED8] dark:text-[#60A5FA]">
                      Sync attiva
                    </span>
                  </div>
                </div>
              ) : (
                <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-5">
                  <div>
                    <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-neutral-200/80 dark:border-[#222226]">
                      <div>
                        <p className="text-xs font-medium text-[#047857] dark:text-[#34D399]">
                          Area Cliente · La tua giornata
                        </p>
                        <h2 className="text-lg font-semibold text-[#111113] dark:text-white mt-0.5">
                          Lunedì · Allenamento B
                        </h2>
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400">
                        <Lock className="w-3 h-3" aria-hidden="true" />
                        <span>PIN attivo</span>
                      </span>
                    </div>

                    {/* Calm Food Diary without calories */}
                    <div className="py-4 border-b border-neutral-200/80 dark:border-[#222226] space-y-2.5">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-medium text-[#111113] dark:text-neutral-200">
                          Diario Alimentare
                        </p>
                        <span className="text-xs text-neutral-500 dark:text-neutral-400">
                          Modalità qualitativa (senza kcal)
                        </span>
                      </div>
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center justify-between text-neutral-700 dark:text-neutral-300">
                          <span className="inline-flex items-center gap-2">
                            <Check className="w-3.5 h-3.5 text-[#059669] dark:text-[#10B981]" aria-hidden="true" />
                            <span>Colazione · Avena, yogurt greco e frutti rossi</span>
                          </span>
                          <span className="font-mono tabular-nums text-xs text-neutral-500">07:40</span>
                        </div>
                        <div className="flex items-center justify-between text-neutral-700 dark:text-neutral-300">
                          <span className="inline-flex items-center gap-2">
                            <Check className="w-3.5 h-3.5 text-[#059669] dark:text-[#10B981]" aria-hidden="true" />
                            <span>Pranzo · Riso basmati, salmone e verdure di stagione</span>
                          </span>
                          <span className="font-mono tabular-nums text-xs text-neutral-500">13:15</span>
                        </div>
                      </div>
                    </div>

                    {/* Workout & Daily Wellness */}
                    <div className="py-4 grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          Seduta di oggi
                        </p>
                        <p className="text-sm font-medium text-[#111113] dark:text-white mt-1">
                          Spinta, Spalle e Core
                        </p>
                        <p className="font-mono tabular-nums text-xs text-[#047857] dark:text-[#34D399] mt-0.5">
                          6 esercizi · Foto guida incluse
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          Daily Wellness
                        </p>
                        <p className="font-mono tabular-nums text-sm font-medium text-[#111113] dark:text-white mt-1">
                          Sonno 7h 45m · Energia 4/5
                        </p>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                          Inviato al coach alle 08:05
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-neutral-200/80 dark:border-[#222226] flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
                    <span>Zero contatori calorici invasivi</span>
                    <span className="font-mono tabular-nums text-[#047857] dark:text-[#34D399]">
                      Profilo KVC-3194
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Comparative Dual-Experience Section */}
        <div className="mt-20 sm:mt-24 pt-14 border-t border-neutral-200 dark:border-[#202024]">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#111113] dark:text-white">
              Un’unica app, due esperienze nettamente separate.
            </h2>
            <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400 mt-3 leading-relaxed">
              Ogni utente accede solo agli strumenti pensati per il proprio ruolo: precisione
              clinico-sportiva per chi guida il percorso, semplicità e tutela del benessere mentale
              per chi lo vive ogni giorno.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {/* Esperienza Operatore (Blu Cobalto) */}
            <article className="rounded-xl border border-neutral-200 dark:border-[#242428] bg-white dark:bg-[#111113] p-6 sm:p-8 flex flex-col">
              <div className="pb-5 border-b border-neutral-200 dark:border-[#222226] flex items-baseline justify-between gap-4">
                <div>
                  <p className="text-xs font-mono tabular-nums font-medium text-[#1D4ED8] dark:text-[#60A5FA]">
                    Accesso KVO · Blu Cobalto
                  </p>
                  <h3 className="text-xl font-semibold text-[#111113] dark:text-white mt-1">
                    Esperienza Operatore
                  </h3>
                </div>
                <span className="text-xs text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                  Coach e Professionisti
                </span>
              </div>

              <ol className="divide-y divide-neutral-200/80 dark:divide-[#222226] mt-2 flex-1">
                {OPERATOR_FEATURES.map((item) => (
                  <li key={item.index} className="py-4 first:pt-4 last:pb-0">
                    <div className="flex items-baseline gap-3">
                      <span className="font-mono tabular-nums text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] shrink-0">
                        {item.index}
                      </span>
                      <div>
                        <h4 className="text-sm sm:text-base font-medium text-[#111113] dark:text-white">
                          {item.title}
                        </h4>
                        <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </article>

            {/* Esperienza Cliente (Verde Smeraldo) */}
            <article className="rounded-xl border border-neutral-200 dark:border-[#242428] bg-white dark:bg-[#111113] p-6 sm:p-8 flex flex-col">
              <div className="pb-5 border-b border-neutral-200 dark:border-[#222226] flex items-baseline justify-between gap-4">
                <div>
                  <p className="text-xs font-mono tabular-nums font-medium text-[#047857] dark:text-[#34D399]">
                    Accesso KVC · Verde Smeraldo
                  </p>
                  <h3 className="text-xl font-semibold text-[#111113] dark:text-white mt-1">
                    Esperienza Cliente
                  </h3>
                </div>
                <span className="text-xs text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                  Atleti e Assistiti
                </span>
              </div>

              <ol className="divide-y divide-neutral-200/80 dark:divide-[#222226] mt-2 flex-1">
                {CLIENT_FEATURES.map((item) => (
                  <li key={item.index} className="py-4 first:pt-4 last:pb-0">
                    <div className="flex items-baseline gap-3">
                      <span className="font-mono tabular-nums text-xs font-medium text-[#047857] dark:text-[#34D399] shrink-0">
                        {item.index}
                      </span>
                      <div>
                        <h4 className="text-sm sm:text-base font-medium text-[#111113] dark:text-white">
                          {item.title}
                        </h4>
                        <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
