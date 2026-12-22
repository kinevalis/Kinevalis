import { useState } from 'react';
import { Apple, Check, Clock, Dumbbell, Home, Lock, Ruler } from 'lucide-react';
import { KinevalisMark } from '../kinevalis-app/components/ui/KinevalisLogo';

type ClientPreviewTab = 'home' | 'progressi' | 'allenamenti' | 'diario';

const SKINFOLD_TREND = [
  { label: 'T1', value: '81,0', heightPct: 100 },
  { label: 'T2', value: '78,4', heightPct: 86 },
  { label: 'T3', value: '76,1', heightPct: 74 },
  { label: 'T4', value: '74,2', heightPct: 64 },
] as const;

const CLIENT_NAV_TABS: Array<{
  key: ClientPreviewTab;
  label: string;
  icon: typeof Home;
  activeTextClass: string;
}> = [
  {
    key: 'home',
    label: 'Home',
    icon: Home,
    activeTextClass: 'text-[#111113] dark:text-white',
  },
  {
    key: 'progressi',
    label: 'I miei progressi',
    icon: Ruler,
    activeTextClass: 'text-[#2563EB] dark:text-[#3B82F6]',
  },
  {
    key: 'allenamenti',
    label: 'I miei allenamenti',
    icon: Dumbbell,
    activeTextClass: 'text-[#EA580C] dark:text-[#F97316]',
  },
  {
    key: 'diario',
    label: 'Diario alimentare',
    icon: Apple,
    activeTextClass: 'text-[#059669] dark:text-[#10B981]',
  },
];

const CLIENT_WORKOUT_EXERCISES = [
  {
    name: 'Distensioni manubri inclinata',
    sets: '4 × 8 · 26 kg',
    meta: 'RPE 7,5',
    done: true,
  },
  {
    name: 'Croci ai cavi alti',
    sets: '3 × 12 · 14 kg',
    meta: 'RPE 8',
    done: true,
  },
  {
    name: 'Alzate laterali ai cavi',
    sets: '3 × 12 · 10 kg',
    meta: 'RPE 8',
    done: false,
  },
  {
    name: 'Plank con sovraccarico',
    sets: '3 × 45" · +10 kg',
    meta: 'Core',
    done: false,
  },
] as const;

const CLIENT_DIARY_MEALS = [
  {
    done: true,
    meal: 'Colazione',
    time: '07:40',
    kcal: '540 kcal',
    detail: 'Avena, yogurt greco e frutti rossi',
  },
  {
    done: true,
    meal: 'Pranzo',
    time: '13:15',
    kcal: '860 kcal',
    detail: 'Riso basmati, salmone e zucchine',
  },
  {
    done: true,
    meal: 'Spuntino',
    time: '17:00',
    kcal: '310 kcal',
    detail: 'Mela, mandorle e proteine isolate',
  },
  {
    done: false,
    meal: 'Cena',
    time: '20:30',
    kcal: '470 kcal',
    detail: 'Petto di pollo, patate e olio EVO',
  },
] as const;

export function AppPreviewShowcase() {
  const [clientTab, setClientTab] = useState<ClientPreviewTab>('home');

  return (
    <div className="w-full flex flex-col items-center justify-center touch-pan-y">
      {/* Centered Unboxed Label */}
      <div className="mb-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
        <span className="text-[#111113] dark:text-neutral-200 font-medium">
          Anteprima App Cliente
        </span>
        <span aria-hidden="true">·</span>
        <span className="text-[#047857] dark:text-[#34D399]">Mario Rossi · KVC-3194</span>
      </div>

      {/* Realistic Fixed-Height Smartphone Frame (Zero Internal Scrollbar, touch-action: pan-y) */}
      <div className="w-full max-w-[324px] mx-auto rounded-[32px] border-2 border-neutral-300 dark:border-[#2E2E36] bg-[#E8E8EE] dark:bg-[#16161B] p-2.5 shadow-[0_18px_50px_-24px_rgba(0,0,0,0.35)] dark:shadow-[0_22px_60px_-24px_rgba(0,0,0,0.85)] touch-pan-y">
        <div className="h-[448px] rounded-[23px] border border-neutral-200 dark:border-[#23232A] bg-white dark:bg-[#0B0B0E] overflow-hidden flex flex-col justify-between touch-pan-y">
          {/* Top Chrome: Status Bar + Client App Header */}
          <div className="shrink-0">
            <div className="px-4 pt-2.5 pb-1 flex items-center justify-between text-[10px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
              <span className="font-semibold text-[#111113] dark:text-neutral-200">09:41</span>
              <span
                aria-hidden="true"
                className="w-12 h-1 rounded-full bg-neutral-300 dark:bg-neutral-700"
              />
              <span>5G · 92%</span>
            </div>

            <div className="px-4 py-2 border-b border-neutral-200 dark:border-[#1E1E24] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <KinevalisMark className="w-4 h-4 text-[#111113] dark:text-white shrink-0" />
                <span
                  aria-hidden="true"
                  className="h-3.5 w-px bg-neutral-200 dark:bg-[#26262E] shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#111113] dark:text-white truncate leading-tight">
                    Mario Rossi
                  </p>
                  <p className="text-[10px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400 leading-tight">
                    KVC-3194
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#047857] dark:text-[#34D399] shrink-0">
                <Lock className="w-3 h-3" aria-hidden="true" />
                <span>PIN</span>
              </span>
            </div>
          </div>

          {/* Fixed Non-Scrollable Screen Body (overflow-hidden, fits comfortably without clipping) */}
          <div className="flex-1 overflow-hidden px-4 py-3 flex flex-col justify-between">
            {clientTab === 'home' && (
              <>
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-mono text-neutral-500 dark:text-neutral-400">
                      Lunedì · Riepilogo giornaliero
                    </p>
                    <p className="text-sm font-semibold text-[#111113] dark:text-white">
                      Buongiorno, Mario
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-[10px] text-[#047857] dark:text-[#34D399]">
                    Sync OK
                  </span>
                </div>

                {/* Daily Wellness Summary */}
                <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-neutral-200/80 dark:border-[#1E1E24] text-center font-mono tabular-nums">
                  <div>
                    <p className="text-[10px] text-neutral-500 dark:text-neutral-400">Sonno</p>
                    <p className="text-xs font-semibold text-[#111113] dark:text-white mt-0.5">
                      7h 45m
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-neutral-500 dark:text-neutral-400">Energia</p>
                    <p className="text-xs font-semibold text-[#047857] dark:text-[#34D399] mt-0.5">
                      4 / 5
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-neutral-500 dark:text-neutral-400">Peso</p>
                    <p className="text-xs font-semibold text-[#111113] dark:text-white mt-0.5">
                      78,6 kg
                    </p>
                  </div>
                </div>

                {/* Today's Workout Preview (non-navigating display block) */}
                <div className="p-2.5 rounded-lg border border-neutral-200 dark:border-[#23232A] bg-[#F5F5F7]/70 dark:bg-[#131317]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono text-[#EA580C] dark:text-[#F97316]">
                      Seduta di oggi
                    </span>
                    <span className="font-mono tabular-nums text-[10px] text-neutral-500">
                      6 esercizi
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#111113] dark:text-white mt-0.5">
                    Allenamento B · Spinta e Spalle
                  </p>
                  <p className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                    Foto guida e timer recupero pronti
                  </p>
                </div>

                {/* Today's Nutrition Preview (non-navigating display block) */}
                <div className="p-2.5 rounded-lg border border-neutral-200 dark:border-[#23232A] bg-[#F5F5F7]/70 dark:bg-[#131317]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono text-[#059669] dark:text-[#10B981]">
                      Diario alimentare
                    </span>
                    <span className="font-mono tabular-nums text-[10px] text-neutral-500">
                      3 / 4 pasti
                    </span>
                  </div>
                  <p className="font-mono tabular-nums text-xs font-semibold text-[#111113] dark:text-white mt-0.5">
                    2.180 / 2.650 kcal
                  </p>
                  <p className="font-mono tabular-nums text-[10px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                    P 142g · C 248g · L 64g
                  </p>
                </div>
              </>
            )}

            {clientTab === 'progressi' && (
              <>
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-mono text-[#2563EB] dark:text-[#60A5FA]">
                      I miei progressi · ISAK
                    </p>
                    <p className="text-sm font-semibold text-[#111113] dark:text-white">
                      Misure e plicometria
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-[10px] text-[#2563EB] dark:text-[#60A5FA]">
                    −6,8 mm vs T1
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 py-2 border-y border-neutral-200/80 dark:border-[#1E1E24] font-mono tabular-nums">
                  <div>
                    <p className="text-[10px] text-neutral-500 dark:text-neutral-400">Σ8 Pliche</p>
                    <p className="text-xs font-semibold text-[#111113] dark:text-white mt-0.5">
                      74,2 mm
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-neutral-500 dark:text-neutral-400">Massa Gr.</p>
                    <p className="text-xs font-semibold text-[#111113] dark:text-white mt-0.5">
                      13,4%
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-neutral-500 dark:text-neutral-400">Peso</p>
                    <p className="text-xs font-semibold text-[#111113] dark:text-white mt-0.5">
                      78,6 kg
                    </p>
                  </div>
                </div>

                {/* Skinfold Bar Chart */}
                <div className="space-y-1.5">
                  <p className="text-[10px] font-medium text-neutral-500 dark:text-neutral-400">
                    Andamento Σ8 Pliche (T1 → T4)
                  </p>
                  <div className="grid grid-cols-4 gap-2.5 items-end h-[88px] pt-1">
                    {SKINFOLD_TREND.map((point, idx) => (
                      <div
                        key={point.label}
                        className="flex flex-col items-center gap-1 h-full justify-end"
                      >
                        <span className="font-mono tabular-nums text-[9px] text-neutral-500 dark:text-neutral-400">
                          {point.value}
                        </span>
                        <div className="w-full flex-1 flex items-end">
                          <div
                            className={`w-full rounded-xs ${
                              idx === SKINFOLD_TREND.length - 1
                                ? 'bg-[#2563EB] dark:bg-[#3B82F6]'
                                : 'bg-neutral-200 dark:bg-[#26262E]'
                            }`}
                            style={{ height: `${point.heightPct}%` }}
                          />
                        </div>
                        <span className="font-mono tabular-nums text-[9px] text-neutral-500">
                          {point.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Circumferences Row */}
                <div className="pt-2 border-t border-neutral-200/80 dark:border-[#1E1E24] grid grid-cols-3 gap-1 text-center font-mono tabular-nums">
                  <div>
                    <p className="text-[9px] text-neutral-500">Vita</p>
                    <p className="text-[11px] font-semibold text-[#111113] dark:text-white">
                      81,5 cm
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] text-neutral-500">Torace</p>
                    <p className="text-[11px] font-semibold text-[#111113] dark:text-white">
                      102,0 cm
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] text-neutral-500">Braccio</p>
                    <p className="text-[11px] font-semibold text-[#111113] dark:text-white">
                      36,4 cm
                    </p>
                  </div>
                </div>
              </>
            )}

            {clientTab === 'allenamenti' && (
              <>
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-mono text-[#EA580C] dark:text-[#F97316]">
                      I miei allenamenti · Mesociclo 02
                    </p>
                    <p className="text-sm font-semibold text-[#111113] dark:text-white">
                      Allenamento B · Spinta
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[10px] text-neutral-500">
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    01:30
                  </span>
                </div>

                <ul className="divide-y divide-neutral-200/80 dark:divide-[#1E1E24] border-y border-neutral-200/80 dark:border-[#1E1E24]">
                  {CLIENT_WORKOUT_EXERCISES.map((ex) => (
                    <li key={ex.name} className="py-2 flex items-center justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 border ${
                            ex.done
                              ? 'border-[#EA580C] bg-[#EA580C] text-white'
                              : 'border-neutral-300 dark:border-neutral-600'
                          }`}
                        >
                          {ex.done && <Check className="w-2.5 h-2.5" />}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-[#111113] dark:text-neutral-100 truncate leading-tight">
                            {ex.name}
                          </p>
                          <p className="font-mono tabular-nums text-[10px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                            {ex.sets} · {ex.meta}
                          </p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                  <span>Foto guida incluse</span>
                  <span className="text-[#EA580C] dark:text-[#F97316]">2 / 4 completati</span>
                </div>
              </>
            )}

            {clientTab === 'diario' && (
              <>
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-mono text-[#059669] dark:text-[#10B981]">
                      Diario alimentare · Standard LARN
                    </p>
                    <p className="font-mono tabular-nums text-sm font-semibold text-[#111113] dark:text-white">
                      2.180{' '}
                      <span className="text-[11px] font-normal text-neutral-500">/ 2.650 kcal</span>
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-[10px] text-[#059669] dark:text-[#10B981]">
                    82% target
                  </span>
                </div>

                {/* Macro Progress & Breakdown */}
                <div className="space-y-1.5 py-2 border-y border-neutral-200/80 dark:border-[#1E1E24]">
                  <div className="w-full h-1.5 rounded-full bg-neutral-100 dark:bg-[#1C1C22] overflow-hidden flex">
                    <div
                      className="h-full bg-[#2563EB] dark:bg-[#3B82F6]"
                      style={{ width: '26%' }}
                    />
                    <div
                      className="h-full bg-[#059669] dark:bg-[#10B981]"
                      style={{ width: '46%' }}
                    />
                    <div
                      className="h-full bg-neutral-400 dark:bg-neutral-500"
                      style={{ width: '28%' }}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-1 font-mono tabular-nums text-[10px] text-neutral-600 dark:text-neutral-400">
                    <span>
                      P <strong className="text-[#111113] dark:text-white">142</strong>/165g
                    </span>
                    <span className="text-center">
                      C <strong className="text-[#111113] dark:text-white">248</strong>/310g
                    </span>
                    <span className="text-right">
                      L <strong className="text-[#111113] dark:text-white">64</strong>/82g
                    </span>
                  </div>
                </div>

                {/* Compact Meal List */}
                <ul className="space-y-1.5">
                  {CLIENT_DIARY_MEALS.map((item) => (
                    <li
                      key={item.meal}
                      className="flex items-start justify-between gap-2 text-[11px]"
                    >
                      <div className="flex items-start gap-1.5 min-w-0">
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 border ${
                            item.done
                              ? 'border-[#059669] bg-[#059669] text-white'
                              : 'border-neutral-300 dark:border-neutral-600'
                          }`}
                        >
                          {item.done && <Check className="w-2.5 h-2.5" />}
                        </span>
                        <div className="min-w-0">
                          <p className="font-medium text-[#111113] dark:text-neutral-100 leading-tight">
                            {item.meal}{' '}
                            <span className="font-mono text-[10px] font-normal text-neutral-500">
                              · {item.time}
                            </span>
                          </p>
                          <p className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate leading-tight">
                            {item.detail}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono tabular-nums text-[10px] text-neutral-600 dark:text-neutral-300 shrink-0">
                        {item.kcal}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          {/* Anchored Bottom 4-Tab Navigation Bar (Exclusive Screen Switcher) */}
          <div
            role="tablist"
            aria-label="Navigazione App Cliente"
            className="shrink-0 px-1.5 py-2 border-t border-neutral-200 dark:border-[#1E1E24] bg-[#F5F5F7] dark:bg-[#121216] grid grid-cols-4 gap-0.5"
          >
            {CLIENT_NAV_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = clientTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setClientTab(tab.key)}
                  className={`flex flex-col items-center justify-center gap-0.5 py-1 px-0.5 rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#2563EB] ${
                    active
                      ? `${tab.activeTextClass} bg-white dark:bg-[#1C1C22]`
                      : 'text-neutral-500 dark:text-neutral-400 hover:text-[#111113] dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                  <span className="text-[8.5px] font-medium leading-[1.1] text-center tracking-tight">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <p className="mt-3 text-xs text-neutral-500 dark:text-neutral-400 text-center">
        Seleziona una delle 4 voci nel menu in basso per esplorare l’app.
      </p>
    </div>
  );
}
