import React from 'react';
import type {
  FitCheckData,
  TrainingIntensity,
  TrainingType,
  WeightTrend,
} from '../types/anthropometry';

interface FitCheckQuestionsProps {
  data: FitCheckData;
  onChange: (next: FitCheckData) => void;
  idPrefix?: string;
}

const TRAINING_TYPES: TrainingType[] = ['Aerobico', 'Misto', 'Anaerobico'];
const TRAINING_INTENSITIES: TrainingIntensity[] = ['Leggera', 'Moderata', 'Pesante'];
const WEIGHT_TRENDS: WeightTrend[] = ['Aumentato', 'Diminuito'];

function YesNoButtons({
  value,
  onSelect,
  questionId,
}: {
  value: boolean | null;
  onSelect: (val: boolean) => void;
  questionId: string;
}) {
  return (
    <div
      role="group"
      aria-labelledby={questionId}
      className="grid grid-cols-2 gap-0.5 p-0.5 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] shrink-0 w-full sm:w-36"
    >
      <button
        type="button"
        onClick={() => onSelect(true)}
        className={`h-9 rounded-[8px] text-[12px] font-medium transition-colors cursor-pointer ${
          value === true
            ? 'bg-white dark:bg-[#2C2C2E] text-blue-700 dark:text-[#3B82F6] font-semibold'
            : 'text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-[#FFFFFF]'
        }`}
      >
        SI
      </button>
      <button
        type="button"
        onClick={() => onSelect(false)}
        className={`h-9 rounded-[8px] text-[12px] font-medium transition-colors cursor-pointer ${
          value === false
            ? 'bg-white dark:bg-[#2C2C2E] text-slate-800 dark:text-[#FFFFFF] font-semibold'
            : 'text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-[#FFFFFF]'
        }`}
      >
        NO
      </button>
    </div>
  );
}

export function FitCheckQuestions({
  data,
  onChange,
  idPrefix = 'fc',
}: FitCheckQuestionsProps) {
  const update = (patch: Partial<FitCheckData>) => {
    onChange({
      ...data,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="divide-y divide-slate-200/80 dark:divide-[#222225]">
      {/* Q1: Lavoro fisicamente pesante */}
      <div className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3
            id={`${idPrefix}-job`}
            className="text-[14px] font-semibold text-slate-800 dark:text-[#FFFFFF]"
          >
            Lavoro fisicamente pesante?
          </h3>
          <p className="text-[12px] text-slate-600 dark:text-[#8E8E93] mt-0.5">
            Movimentazione carichi o stazione eretta prolungata.
          </p>
        </div>
        <YesNoButtons
          questionId={`${idPrefix}-job`}
          value={data.heavyPhysicalJob}
          onSelect={(val) => update({ heavyPhysicalJob: val })}
        />
      </div>

      {/* Q2: Hobby / tempo libero attivo */}
      <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3
            id={`${idPrefix}-leisure`}
            className="text-[14px] font-semibold text-slate-800 dark:text-[#FFFFFF]"
          >
            Hobby / tempo libero attivo?
          </h3>
          <p className="text-[12px] text-slate-600 dark:text-[#8E8E93] mt-0.5">
            Camminate frequenti, bici, sport ricreativi o spostamenti attivi.
          </p>
        </div>
        <YesNoButtons
          questionId={`${idPrefix}-leisure`}
          value={data.activeLeisure}
          onSelect={(val) => update({ activeLeisure: val })}
        />
      </div>

      {/* Q3: Allenamento strutturato */}
      <div className="py-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3
              id={`${idPrefix}-training`}
              className="text-[14px] font-semibold text-slate-800 dark:text-[#FFFFFF]"
            >
              Allenamento strutturato?
            </h3>
            <p className="text-[12px] text-slate-600 dark:text-[#8E8E93] mt-0.5">
              Programma di allenamento regolare pianificato durante la settimana.
            </p>
          </div>
          <YesNoButtons
            questionId={`${idPrefix}-training`}
            value={data.structuredTraining}
            onSelect={(val) =>
              update({
                structuredTraining: val,
                trainingType: val ? data.trainingType : null,
                trainingIntensity: val ? data.trainingIntensity : null,
              })
            }
          />
        </div>

        {data.structuredTraining === true && (
          <div className="pt-3 border-t border-slate-200/90 dark:border-[#222225] grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <span className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1.5">
                Tipologia di allenamento
              </span>
              <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E]">
                {TRAINING_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => update({ trainingType: type })}
                    className={`h-8 rounded-[8px] text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      data.trainingType === type
                        ? 'bg-white dark:bg-[#2C2C2E] text-blue-700 dark:text-[#3B82F6] font-semibold'
                        : 'text-slate-600 dark:text-[#8E8E93]'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1.5">
                Intensità percepita
              </span>
              <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E]">
                {TRAINING_INTENSITIES.map((intensity) => (
                  <button
                    key={intensity}
                    type="button"
                    onClick={() => update({ trainingIntensity: intensity })}
                    className={`h-8 rounded-[8px] text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      data.trainingIntensity === intensity
                        ? 'bg-white dark:bg-[#2C2C2E] text-blue-700 dark:text-[#3B82F6] font-semibold'
                        : 'text-slate-600 dark:text-[#8E8E93]'
                    }`}
                  >
                    {intensity}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Q4: Patologie o farmaci */}
      <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3
            id={`${idPrefix}-meds`}
            className="text-[14px] font-semibold text-slate-800 dark:text-[#FFFFFF]"
          >
            Patologie o farmaci che influiscono sul peso?
          </h3>
          <p className="text-[12px] text-slate-600 dark:text-[#8E8E93] mt-0.5">
            Condizioni metaboliche, endocrine o terapie con impatto ponderale.
          </p>
        </div>
        <YesNoButtons
          questionId={`${idPrefix}-meds`}
          value={data.weightAffectingConditionsOrMeds}
          onSelect={(val) => update({ weightAffectingConditionsOrMeds: val })}
        />
      </div>

      {/* Q5: Peso costante ultimo anno */}
      <div className="py-3.5 pb-0 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3
              id={`${idPrefix}-weight`}
              className="text-[14px] font-semibold text-slate-800 dark:text-[#FFFFFF]"
            >
              Peso costante entro 2-3 kg nell’ultimo anno?
            </h3>
            <p className="text-[12px] text-slate-600 dark:text-[#8E8E93] mt-0.5">
              Stabilità del peso corporeo negli ultimi 12 mesi.
            </p>
          </div>
          <YesNoButtons
            questionId={`${idPrefix}-weight`}
            value={data.stableWeightLastYear}
            onSelect={(val) =>
              update({
                stableWeightLastYear: val,
                weightChangeDirection: val ? null : data.weightChangeDirection,
              })
            }
          />
        </div>

        {data.stableWeightLastYear === false && (
          <div className="pt-3 border-t border-slate-200/90 dark:border-[#222225]">
            <span className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1.5">
              Direzione della variazione nell’ultimo anno
            </span>
            <div className="grid grid-cols-2 gap-0.5 p-0.5 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] max-w-xs">
              {WEIGHT_TRENDS.map((trend) => (
                <button
                  key={trend}
                  type="button"
                  onClick={() => update({ weightChangeDirection: trend })}
                  className={`h-8 rounded-[8px] text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    data.weightChangeDirection === trend
                      ? 'bg-white dark:bg-[#2C2C2E] text-blue-700 dark:text-[#3B82F6] font-semibold'
                      : 'text-slate-600 dark:text-[#8E8E93]'
                  }`}
                >
                  {trend}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
