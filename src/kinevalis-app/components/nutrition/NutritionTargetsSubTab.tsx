import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Lock,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { ClientProfile } from '../../types/anthropometry';
import type {
  AthleteVolumeLevel,
  AthleteWeightBasis,
  BmrFormula,
  ClientNutritionState,
  DetMode,
  EmpiricalWindowDays,
  EnergyManagementConfig,
  EnergyPhase,
  FactorialActivityEntry,
  FatTargetMode,
  LafLevel,
  NutritionTargetConfig,
  PregnancyStatus,
  SubjectLevel,
  WaterTargetMode,
} from '../../types/nutrition';
import { formatItalianDate, getTodayIsoDate } from '../../utils/calculations';
import {
  blockInvalidNumericKeyDown,
  exceedsNumericLimit,
  HEIGHT_MAX_ERROR,
  MAX_BODY_WEIGHT_KG,
  MAX_HEIGHT_CM,
  sanitizeClampedHeightChange,
  sanitizeDecimalInput,
  sanitizeIntegerInput,
  WEIGHT_MAX_ERROR,
} from '../../utils/numericInput';
import {
  ATHLETE_VOLUME_OPTIONS,
  buildCascadedTargetPatch,
  calculateFactorialActivityExpenditure,
  calculateMetSessionKcal,
  cleanSportActivityLabel,
  computeNutritionCascade,
  DEFAULT_FACTORIAL_ACTIVITIES,
  evaluateBmrReliability,
  FACTORIAL_ACTIVITIES,
  FAO_FEMALE_FALLBACK_NOTE,
  getEffectiveWaterTargetMl,
  getLatestClientBiometrics,
  LAF_OPTIONS,
  MAX_CUSTOM_LAF,
  MIN_CUSTOM_LAF,
  PREGNANCY_STATUS_OPTIONS,
  PREGNANCY_WEIGHT_GAIN_RANGES,
  sanitizeCustomLafValue,
  type NutritionCascadeResult,
} from '../../utils/nutrition';
import {
  analyzeWeightChangeRate,
  getDefaultWeightRateRange,
  type SafetyEvaluation,
} from '../../utils/energyManagement';
import { calculateEmpiricalTdee } from '../../utils/empiricalTdee';
import { AccordionCard, type PreviewTone } from '../ui/AccordionCard';
import { EmpiricalTdeeCard } from './EmpiricalTdeeCard';

interface NutritionTargetsSubTabProps {
  client: ClientProfile;
  isPersonalProfile?: boolean;
  safetyEval: SafetyEvaluation;
  onUpdateNutrition: (updater: (prev: ClientNutritionState) => ClientNutritionState) => void;
  onGoToWellness: () => void;
}

const BMR_FORMULAS: Array<{ id: BmrFormula; label: string; shortLabel: string; year: string }> = [
  { id: 'mifflin', label: 'Mifflin-St Jeor', shortLabel: 'Mifflin', year: '1990' },
  { id: 'harris', label: 'Harris-Benedict', shortLabel: 'Harris', year: '1919' },
  { id: 'schofield', label: 'Schofield', shortLabel: 'Schofield', year: 'FAO/WHO 2001' },
];

const PHASE_OPTIONS: Array<{ id: EnergyPhase; label: string }> = [
  { id: 'cutting', label: 'Cutting' },
  { id: 'maintenance', label: 'Mantenimento' },
  { id: 'bulking', label: 'Bulking' },
];

const LEVEL_OPTIONS: Array<{ id: SubjectLevel; label: string; shortLabel: string }> = [
  { id: 'sedentary', label: 'Sedentario / Principiante', shortLabel: 'Sedentario' },
  { id: 'intermediate', label: 'Intermedio', shortLabel: 'Intermedio' },
  { id: 'advanced', label: 'Avanzato / Atleta', shortLabel: 'Avanzato' },
];

function formatPercentIt(val: number): string {
  const rounded = Number(val.toFixed(1));
  return rounded.toLocaleString('it-IT', {
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 1,
    maximumFractionDigits: 1,
  });
}

function formatDecimalDraft(val: number, maxDecimals = 2): string {
  const rounded = Number(val.toFixed(maxDecimals));
  return String(rounded);
}

function splitHoursToHm(hours: number): { h: number; m: number } {
  const totalMin = Math.max(0, Math.min(1440, Math.round(hours * 60)));
  return {
    h: Math.floor(totalMin / 60),
    m: totalMin % 60,
  };
}

function formatTotalMinutesAsHm(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function NutritionTargetsSubTab({
  client,
  isPersonalProfile = false,
  safetyEval,
  onUpdateNutrition,
  onGoToWellness,
}: NutritionTargetsSubTabProps) {
  const isPersonal = Boolean(isPersonalProfile || client.isOperatorPersonalProfile);
  const cfg = client.nutrition.targetConfig;
  const eCfg = client.nutrition.energySafety.config;
  const biometrics = useMemo(() => getLatestClientBiometrics(client), [client]);

  // Temporary fallback inputs only when latest measurement lacks a value
  const [fallbackWeight, setFallbackWeight] = useState<string>('70');
  const [fallbackHeight, setFallbackHeight] = useState<string>('175');
  const [fallbackAge, setFallbackAge] = useState<string>('30');

  const [pendingSedentaryBulk, setPendingSedentaryBulk] = useState<boolean>(false);

  // Operator Personal Profile direct DET editing states (Custom LAF + 24h Factorial picker)
  const [customLafDraft, setCustomLafDraft] = useState<string>(() =>
    cfg.customLafValue != null ? formatDecimalDraft(cfg.customLafValue, 2) : ''
  );
  const [customLafError, setCustomLafError] = useState<string | null>(null);
  const [personalFactorialPickerOpen, setPersonalFactorialPickerOpen] =
    useState<boolean>(false);
  const [personalFactorialSearch, setPersonalFactorialSearch] = useState<string>('');
  const [personalFactorialCategory, setPersonalFactorialCategory] = useState<
    'Tutte' | 'Quotidiane' | 'Sport'
  >('Tutte');

  // Smooth decimal draft inputs for macro parameters
  const [larnProteinDraft, setLarnProteinDraft] = useState<string>(() =>
    formatDecimalDraft(cfg.larnProteinGPerKg, 2)
  );
  const [athleteProteinDraft, setAthleteProteinDraft] = useState<string>(() =>
    formatDecimalDraft(cfg.athleteProteinGPerKg, 2)
  );
  const [athleteFatGPerKgDraft, setAthleteFatGPerKgDraft] = useState<string>(() =>
    formatDecimalDraft(cfg.athleteFatGPerKg, 2)
  );
  const [athleteFatPctDraft, setAthleteFatPctDraft] = useState<string>(() =>
    String(Math.round(cfg.athleteFatPercent))
  );

  useEffect(() => {
    setLarnProteinDraft(formatDecimalDraft(cfg.larnProteinGPerKg, 2));
    setAthleteProteinDraft(formatDecimalDraft(cfg.athleteProteinGPerKg, 2));
    setAthleteFatGPerKgDraft(formatDecimalDraft(cfg.athleteFatGPerKg, 2));
    setAthleteFatPctDraft(String(Math.round(cfg.athleteFatPercent)));
  }, [client.id]);

  useEffect(() => {
    setCustomLafDraft(
      cfg.customLafValue != null ? formatDecimalDraft(cfg.customLafValue, 2) : ''
    );
    setCustomLafError(null);
  }, [client.id, cfg.customLafValue]);

  const fallbackWeightExceedsMax = exceedsNumericLimit(
    fallbackWeight,
    MAX_BODY_WEIGHT_KG
  );
  const fallbackHeightExceedsMax = exceedsNumericLimit(
    fallbackHeight,
    MAX_HEIGHT_CM
  );

  const rawFallbackWeight = Number(fallbackWeight.replace(',', '.')) || 0;
  const rawFallbackHeight = Number(fallbackHeight.replace(',', '.')) || 0;

  const effectiveWeight =
    biometrics.weightKg ??
    (rawFallbackWeight > MAX_BODY_WEIGHT_KG
      ? MAX_BODY_WEIGHT_KG
      : rawFallbackWeight);
  const effectiveHeight =
    biometrics.heightCm ??
    (rawFallbackHeight > MAX_HEIGHT_CM ? MAX_HEIGHT_CM : rawFallbackHeight);
  const effectiveAge = biometrics.age ?? (Number(fallbackAge.replace(',', '.')) || 0);

  const effectiveBmi = useMemo(() => {
    if (biometrics.bmi !== null) return biometrics.bmi;
    if (effectiveWeight > 0 && effectiveHeight > 0) {
      const hm = effectiveHeight / 100;
      return Number((effectiveWeight / (hm * hm)).toFixed(1));
    }
    return null;
  }, [biometrics.bmi, effectiveWeight, effectiveHeight]);

  const bmrReliability = useMemo(
    () =>
      evaluateBmrReliability({
        formula: cfg.bmrFormula,
        bmi: effectiveBmi,
        age: effectiveAge > 0 ? effectiveAge : null,
        sex: biometrics.sex,
        fmPercent: biometrics.fmPercent,
      }),
    [cfg.bmrFormula, effectiveBmi, effectiveAge, biometrics.sex, biometrics.fmPercent]
  );

  const todayIso = getTodayIsoDate();

  // Probe 28-day window to auto-select 28 days when sufficient data exists, else 14 days
  const empiricalProbe28 = useMemo(
    () =>
      calculateEmpiricalTdee({
        measurements: client.measurements,
        dailyLogs: client.nutrition.dailyLogs,
        windowDays: 28,
        todayIso,
      }),
    [client.measurements, client.nutrition.dailyLogs, todayIso]
  );

  const [empiricalWindow, setEmpiricalWindow] = useState<EmpiricalWindowDays>(
    () => cfg.empiricalWindowDays ?? (empiricalProbe28.isValid ? 28 : 14)
  );

  useEffect(() => {
    setEmpiricalWindow(cfg.empiricalWindowDays ?? (empiricalProbe28.isValid ? 28 : 14));
  }, [client.id, cfg.empiricalWindowDays, empiricalProbe28.isValid]);

  // Core empirical calculation (independent of BMR/theoretical DET, feeds Step 2 when detMode === 'empirical')
  const empiricalCore = useMemo(
    () =>
      calculateEmpiricalTdee({
        measurements: client.measurements,
        dailyLogs: client.nutrition.dailyLogs,
        windowDays: empiricalWindow,
        todayIso,
      }),
    [client.measurements, client.nutrition.dailyLogs, empiricalWindow, todayIso]
  );

  const resolvedEmpiricalTdeeKcal =
    empiricalCore.isValid && empiricalCore.empiricalTdeeKcal !== null
      ? empiricalCore.empiricalTdeeKcal
      : cfg.empiricalTdeeKcal ?? null;

  // Single Source of Truth sequential cascade (Step 1 -> Step 2 -> Step 3 -> Step 4)
  const cascade = useMemo(
    () =>
      computeNutritionCascade({
        sex: biometrics.sex,
        weightKg: effectiveWeight,
        heightCm: effectiveHeight,
        age: effectiveAge,
        bmi: effectiveBmi,
        ffmKg: biometrics.ffmKg,
        targetConfig: cfg,
        energyConfig: eCfg,
        energyExpenditureCompleted: client.nutrition.energyExpenditureCompleted === true,
        isPersonalProfile: isPersonal,
        empiricalTdeeKcal: resolvedEmpiricalTdeeKcal,
      }),
    [
      biometrics.sex,
      effectiveWeight,
      effectiveHeight,
      effectiveAge,
      effectiveBmi,
      biometrics.ffmKg,
      cfg,
      eCfg,
      client.nutrition.energyExpenditureCompleted,
      isPersonal,
      resolvedEmpiricalTdeeKcal,
    ]
  );

  const {
    bmrKcal,
    bmrHourly,
    clientEnergyCompleted,
    selectedLafOption,
    lafFactor,
    lafDetKcal,
    factorialResult,
    activeDetKcal,
    activeRealLaf,
    pregnancyStatus,
    isPregnancyActive,
    pregnancyOption,
    pregnancySupplementKcal,
    maintenanceTdeeKcal,
    detMethodLabel,
    effectivePhase,
    effectivePhasePercent,
    phaseClass,
    phaseTargetKcal,
    athleteWeightInfo,
    macros,
  } = cascade;

  const theoreticalDetRef: {
    kcal: number | null;
    label: 'LAF' | 'Fattoriale 24h' | null;
  } = useMemo(() => {
    if (cfg.detMode === 'laf') {
      return { kcal: lafDetKcal, label: lafDetKcal !== null ? 'LAF' : null };
    }
    if (factorialResult?.detKcal != null) {
      return { kcal: factorialResult.detKcal, label: 'Fattoriale 24h' };
    }
    return { kcal: lafDetKcal, label: lafDetKcal !== null ? 'LAF' : null };
  }, [cfg.detMode, lafDetKcal, factorialResult]);

  // Full empirical result enriched with BMR & theoretical DET comparison / deviation warning
  const empiricalResult = useMemo(
    () =>
      calculateEmpiricalTdee({
        measurements: client.measurements,
        dailyLogs: client.nutrition.dailyLogs,
        windowDays: empiricalWindow,
        todayIso,
        bmrKcal,
        theoreticalDetKcal: theoreticalDetRef.kcal,
      }),
    [
      client.measurements,
      client.nutrition.dailyLogs,
      empiricalWindow,
      todayIso,
      bmrKcal,
      theoreticalDetRef.kcal,
    ]
  );

  const isEmpiricalDetActive =
    cfg.detMode === 'empirical' &&
    empiricalResult.isValid &&
    empiricalResult.empiricalTdeeKcal !== null &&
    activeDetKcal === empiricalResult.empiricalTdeeKcal;

  const clientEnergyUpdatedLabel = client.nutrition.energyExpenditureUpdatedAt
    ? formatItalianDate(client.nutrition.energyExpenditureUpdatedAt.slice(0, 10))
    : null;

  // Synced client sport sessions (read-only Operator view with MET & estimated kcal)
  const syncedSportSessions = useMemo(() => {
    const raw = client.nutrition.sportSessions ?? [];
    const hasWeight =
      biometrics.weightKg !== null &&
      Number.isFinite(biometrics.weightKg) &&
      biometrics.weightKg > 0;
    const rows = [...raw]
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return (b.createdAt ?? '').localeCompare(a.createdAt ?? '');
      })
      .map((s) => ({
        ...s,
        cleanName: cleanSportActivityLabel(s.activityName),
        kcal: hasWeight
          ? calculateMetSessionKcal(s.met, biometrics.weightKg as number, s.minutes / 60)
          : null,
      }));
    const totalMinutes = rows.reduce((sum, item) => sum + item.minutes, 0);
    const totalKcal = hasWeight
      ? rows.reduce((sum, item) => sum + (item.kcal ?? 0), 0)
      : null;
    return {
      rows,
      totalMinutes,
      totalKcal,
      hasWeight,
    };
  }, [client.nutrition.sportSessions, biometrics.weightKg]);

  const effectiveBaseTdee = maintenanceTdeeKcal ?? cfg.targetKcal;
  const maxDeltaKcal = Math.max(0, Math.round(effectiveBaseTdee * 0.5));

  // Safety Rosso blocks ONLY calorie reductions in Cutting; all other cascade updates are allowed
  const isRedSafetyCuttingReduction = (
    nextCascade: NutritionCascadeResult,
    currentTargetKcal: number
  ): boolean =>
    safetyEval.blockAutoCalorieSuggestions &&
    nextCascade.effectivePhase === 'cutting' &&
    nextCascade.phaseTargetKcal < currentTargetKcal;

  const currentCascadeBlockedByRedSafety = isRedSafetyCuttingReduction(cascade, cfg.targetKcal);
  const currentCascadeBlockedByExtremePhase =
    phaseClass.requiresExplicitConfirmation && !eCfg.extremePhaseConfirmed;

  // Fluid bidirectional draft states for Deficit/Surplus (% <-> kcal/die)
  const [activePhaseField, setActivePhaseField] = useState<'kcal' | 'percent' | null>(null);
  const [deltaKcalDraft, setDeltaKcalDraft] = useState<string>(() =>
    String(Math.abs(phaseClass.deltaKcal))
  );
  const [percentDraft, setPercentDraft] = useState<string>(() =>
    formatDecimalDraft(effectivePhasePercent, 1)
  );

  useEffect(() => {
    if (activePhaseField !== 'kcal') {
      setDeltaKcalDraft(String(Math.abs(phaseClass.deltaKcal)));
    }
  }, [phaseClass.deltaKcal, effectivePhase, client.id, effectiveBaseTdee, activePhaseField]);

  useEffect(() => {
    if (activePhaseField !== 'percent') {
      setPercentDraft(formatDecimalDraft(effectivePhasePercent, 1));
    }
  }, [effectivePhasePercent, effectivePhase, client.id, activePhaseField]);

  // Automatic initial / biometric / client-sync cascade alignment when not manually overridden
  useEffect(() => {
    if (cfg.isManualTargetOverride) return;
    if (maintenanceTdeeKcal === null) return;
    if (currentCascadeBlockedByRedSafety || currentCascadeBlockedByExtremePhase) return;

    const needsSync =
      cfg.targetKcal !== phaseTargetKcal ||
      cfg.targetProteinG !== macros.proteinG ||
      cfg.targetCarbsG !== macros.carbsG ||
      cfg.targetFatG !== macros.fatG ||
      cfg.targetFiberG !== macros.fiberG ||
      cfg.targetSaturatedFatMaxG !== macros.saturatedFatMaxG ||
      cfg.calorieDeltaKcal !== phaseClass.deltaKcal;

    if (!needsSync) return;

    const patch = buildCascadedTargetPatch(cascade);
    onUpdateNutrition((prev) => {
      if (prev.targetConfig.isManualTargetOverride) return prev;
      return {
        ...prev,
        targetConfig: {
          ...prev.targetConfig,
          ...patch,
          updatedAt: new Date().toISOString(),
        },
      };
    });
  }, [
    cfg.isManualTargetOverride,
    cfg.targetKcal,
    cfg.targetProteinG,
    cfg.targetCarbsG,
    cfg.targetFatG,
    cfg.targetFiberG,
    cfg.targetSaturatedFatMaxG,
    cfg.calorieDeltaKcal,
    maintenanceTdeeKcal,
    phaseTargetKcal,
    phaseClass.deltaKcal,
    macros.proteinG,
    macros.carbsG,
    macros.fatG,
    macros.fiberG,
    macros.saturatedFatMaxG,
    currentCascadeBlockedByRedSafety,
    currentCascadeBlockedByExtremePhase,
    cascade,
    onUpdateNutrition,
  ]);

  const defaultRate = useMemo(
    () => getDefaultWeightRateRange(effectivePhase, eCfg.subjectLevel),
    [effectivePhase, eCfg.subjectLevel]
  );
  const activeRateMin = eCfg.customRateMinPct ?? defaultRate.minPct;
  const activeRateMax = eCfg.customRateMaxPct ?? defaultRate.maxPct;

  const weightRate = useMemo(
    () =>
      analyzeWeightChangeRate({
        measurements: client.measurements,
        phase: effectivePhase,
        targetMinPct: activeRateMin,
        targetMaxPct: activeRateMax,
      }),
    [client.measurements, effectivePhase, activeRateMin, activeRateMax]
  );

  /**
   * Atomic cascade updater: applies target/energy parameter changes and immediately
   * propagates Steps 1 -> 4 into Target Giornaliero Attivo (clearing manual override),
   * while strictly honoring Safety Rosso (Cutting reductions only) & Extreme Phase confirmation.
   */
  const commitWithCascade = (
    targetPatch?: Partial<NutritionTargetConfig>,
    energyPatch?: Partial<EnergyManagementConfig>,
    extraEnergySafetyUpdater?: (
      prevEs: ClientNutritionState['energySafety']
    ) => ClientNutritionState['energySafety'],
    energyMeta?: {
      energyExpenditureCompleted: boolean;
      energyExpenditureUpdatedAt: string;
    }
  ) => {
    const nowIso = new Date().toISOString();
    onUpdateNutrition((prev) => {
      const nextTargetBase: NutritionTargetConfig = {
        ...prev.targetConfig,
        ...(targetPatch ?? {}),
        updatedAt: nowIso,
      };
      const nextEnergyBase: EnergyManagementConfig = {
        ...prev.energySafety.config,
        ...(energyPatch ?? {}),
      };
      const nextEsBase: ClientNutritionState['energySafety'] = {
        ...(extraEnergySafetyUpdater
          ? extraEnergySafetyUpdater(prev.energySafety)
          : prev.energySafety),
        config: nextEnergyBase,
      };
      const nextEnergyCompleted = energyMeta
        ? energyMeta.energyExpenditureCompleted
        : prev.energyExpenditureCompleted === true;

      const nextCascade = computeNutritionCascade({
        sex: biometrics.sex,
        weightKg: effectiveWeight,
        heightCm: effectiveHeight,
        age: effectiveAge,
        bmi: effectiveBmi,
        ffmKg: biometrics.ffmKg,
        targetConfig: nextTargetBase,
        energyConfig: nextEnergyBase,
        energyExpenditureCompleted: nextEnergyCompleted,
        isPersonalProfile: isPersonal,
        empiricalTdeeKcal:
          nextTargetBase.empiricalTdeeKcal ?? resolvedEmpiricalTdeeKcal,
      });

      const blockedBySafety = isRedSafetyCuttingReduction(
        nextCascade,
        prev.targetConfig.targetKcal
      );
      const blockedByExtreme =
        nextCascade.phaseClass.requiresExplicitConfirmation &&
        !nextEnergyBase.extremePhaseConfirmed;

      const finalTargetConfig: NutritionTargetConfig =
        !blockedBySafety && !blockedByExtreme
          ? {
              ...nextTargetBase,
              ...buildCascadedTargetPatch(nextCascade),
              updatedAt: nowIso,
            }
          : nextTargetBase;

      return {
        ...prev,
        ...(energyMeta ?? {}),
        targetConfig: finalTargetConfig,
        energySafety: nextEsBase,
      };
    });
  };

  // Manual-only update (for Target giornalieri attivi override or Water target)
  const updateConfigDirect = (patch: Partial<NutritionTargetConfig>) => {
    onUpdateNutrition((prev) => ({
      ...prev,
      targetConfig: {
        ...prev.targetConfig,
        ...patch,
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  const updateEnergyConfigOnly = (patch: Partial<EnergyManagementConfig>) => {
    onUpdateNutrition((prev) => ({
      ...prev,
      energySafety: {
        ...prev.energySafety,
        config: {
          ...prev.energySafety.config,
          ...patch,
        },
      },
    }));
  };

  const handleRestoreFromCalculation = () => {
    if (currentCascadeBlockedByRedSafety || currentCascadeBlockedByExtremePhase) return;
    commitWithCascade({ isManualTargetOverride: false });
  };

  const handleChangeEmpiricalWindow = (nextWindow: EmpiricalWindowDays) => {
    setEmpiricalWindow(nextWindow);
    const nextEmp = calculateEmpiricalTdee({
      measurements: client.measurements,
      dailyLogs: client.nutrition.dailyLogs,
      windowDays: nextWindow,
      todayIso,
    });
    if (
      cfg.detMode === 'empirical' &&
      nextEmp.isValid &&
      nextEmp.empiricalTdeeKcal !== null
    ) {
      commitWithCascade({
        empiricalWindowDays: nextWindow,
        empiricalTdeeKcal: nextEmp.empiricalTdeeKcal,
      });
    } else {
      updateConfigDirect({ empiricalWindowDays: nextWindow });
    }
  };

  const handleApplyEmpiricalDet = () => {
    if (!empiricalResult.isValid || empiricalResult.empiricalTdeeKcal === null) return;
    commitWithCascade({
      detMode: 'empirical',
      empiricalWindowDays: empiricalWindow,
      empiricalTdeeKcal: empiricalResult.empiricalTdeeKcal,
    });
  };

  const handleSelectDetMode = (nextMode: DetMode) => {
    if (nextMode === 'empirical') {
      if (empiricalResult.isValid && empiricalResult.empiricalTdeeKcal !== null) {
        handleApplyEmpiricalDet();
      } else if (cfg.empiricalTdeeKcal) {
        commitWithCascade({ detMode: 'empirical' });
      }
      return;
    }
    if (isPersonal && nextMode === 'laf') {
      commitWithCascade(
        { detMode: 'laf' },
        undefined,
        undefined,
        {
          energyExpenditureCompleted: true,
          energyExpenditureUpdatedAt: new Date().toISOString(),
        }
      );
      return;
    }
    commitWithCascade({ detMode: nextMode });
  };

  // Operator Personal Profile direct LAF & Factorial 24h handlers
  const personalFactorialTotalMinutes = useMemo(
    () =>
      cfg.factorialActivities.reduce(
        (sum, entry) => sum + Math.max(0, Math.round(entry.hours * 60)),
        0
      ),
    [cfg.factorialActivities]
  );

  const personalFactorialRemainingMinutes = 1440 - personalFactorialTotalMinutes;

  const personalCustomLafPreview = useMemo(() => {
    const raw = customLafDraft.trim().replace(',', '.');
    if (!raw) return null;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return null;
    return sanitizeCustomLafValue(parsed);
  }, [customLafDraft]);

  const personalAvailableActivities = useMemo(() => {
    const existingIds = new Set(cfg.factorialActivities.map((e) => e.activityId));
    const q = personalFactorialSearch.trim().toLowerCase();
    return FACTORIAL_ACTIVITIES.filter((act) => {
      if (existingIds.has(act.id)) return false;
      if (
        personalFactorialCategory !== 'Tutte' &&
        act.category !== personalFactorialCategory
      ) {
        return false;
      }
      if (!q) return true;
      return (
        act.label.toLowerCase().includes(q) ||
        act.category.toLowerCase().includes(q)
      );
    });
  }, [
    cfg.factorialActivities,
    personalFactorialCategory,
    personalFactorialSearch,
  ]);

  const handlePersonalSelectLaf = (level: LafLevel) => {
    if (!isPersonal) return;
    setCustomLafError(null);
    setCustomLafDraft('');
    commitWithCascade(
      {
        detMode: 'laf',
        lafLevel: level,
        customLafValue: null,
      },
      undefined,
      undefined,
      {
        energyExpenditureCompleted: true,
        energyExpenditureUpdatedAt: new Date().toISOString(),
      }
    );
  };

  const handlePersonalApplyCustomLaf = () => {
    if (!isPersonal) return;
    const normalized = customLafDraft.trim().replace(',', '.');
    if (!normalized) {
      setCustomLafError(
        `Inserisci un valore numerico tra ${MIN_CUSTOM_LAF.toFixed(2).replace('.', ',')} e ${MAX_CUSTOM_LAF.toFixed(2).replace('.', ',')}.`
      );
      return;
    }
    const parsed = Number(normalized);
    if (
      !Number.isFinite(parsed) ||
      parsed < MIN_CUSTOM_LAF ||
      parsed > MAX_CUSTOM_LAF
    ) {
      setCustomLafError(
        `Il valore LAF deve essere compreso tra ${MIN_CUSTOM_LAF.toFixed(2).replace('.', ',')} e ${MAX_CUSTOM_LAF.toFixed(2).replace('.', ',')}.`
      );
      return;
    }
    const cleanVal = Number(parsed.toFixed(2));
    setCustomLafError(null);
    setCustomLafDraft(formatDecimalDraft(cleanVal, 2));
    commitWithCascade(
      {
        detMode: 'laf',
        customLafValue: cleanVal,
      },
      undefined,
      undefined,
      {
        energyExpenditureCompleted: true,
        energyExpenditureUpdatedAt: new Date().toISOString(),
      }
    );
  };

  const handlePersonalClearCustomLaf = () => {
    if (!isPersonal) return;
    setCustomLafError(null);
    setCustomLafDraft('');
    commitWithCascade(
      {
        detMode: 'laf',
        customLafValue: null,
      },
      undefined,
      undefined,
      {
        energyExpenditureCompleted: true,
        energyExpenditureUpdatedAt: new Date().toISOString(),
      }
    );
  };

  const commitPersonalFactorialActivities = (
    nextList: FactorialActivityEntry[]
  ) => {
    if (!isPersonal) return;
    const totalMin = nextList.reduce(
      (sum, entry) => sum + Math.max(0, Math.round(entry.hours * 60)),
      0
    );
    commitWithCascade(
      {
        detMode: 'factorial',
        factorialActivities: nextList,
      },
      undefined,
      undefined,
      {
        energyExpenditureCompleted: totalMin > 0,
        energyExpenditureUpdatedAt: new Date().toISOString(),
      }
    );
  };

  const handlePersonalFactorialTimeChange = (
    activityId: string,
    rawH: number,
    rawM: number
  ) => {
    if (!isPersonal) return;
    const h = Math.max(0, Math.min(24, Math.floor(Number.isFinite(rawH) ? rawH : 0)));
    const m =
      h === 24
        ? 0
        : Math.max(0, Math.min(59, Math.floor(Number.isFinite(rawM) ? rawM : 0)));
    const nextHours = Number((h + m / 60).toFixed(4));
    const nextList = cfg.factorialActivities.map((entry) =>
      entry.activityId === activityId ? { ...entry, hours: nextHours } : entry
    );
    commitPersonalFactorialActivities(nextList);
  };

  const handlePersonalAddFactorialActivity = (activityId: string) => {
    if (!isPersonal) return;
    if (cfg.factorialActivities.some((e) => e.activityId === activityId)) return;
    const remaining = Math.max(0, 1440 - personalFactorialTotalMinutes);
    const defaultMinutes = remaining > 0 ? Math.min(remaining, 60) : 30;
    const nextHours = Number((defaultMinutes / 60).toFixed(4));
    commitPersonalFactorialActivities([
      ...cfg.factorialActivities,
      { activityId, hours: nextHours },
    ]);
  };

  const handlePersonalRemoveFactorialActivity = (activityId: string) => {
    if (!isPersonal) return;
    commitPersonalFactorialActivities(
      cfg.factorialActivities.filter((entry) => entry.activityId !== activityId)
    );
  };

  const handlePersonalCompleteTo24h = () => {
    if (!isPersonal || personalFactorialRemainingMinutes <= 0) return;
    const addHours = personalFactorialRemainingMinutes / 60;
    const targetId = 'seduto';
    const existingIdx = cfg.factorialActivities.findIndex(
      (e) => e.activityId === targetId
    );
    if (existingIdx >= 0) {
      const nextList = cfg.factorialActivities.map((entry, idx) =>
        idx === existingIdx
          ? {
              ...entry,
              hours: Number(
                Math.min(24, entry.hours + addHours).toFixed(4)
              ),
            }
          : entry
      );
      commitPersonalFactorialActivities(nextList);
    } else {
      commitPersonalFactorialActivities([
        ...cfg.factorialActivities,
        {
          activityId: targetId,
          hours: Number(Math.min(24, addHours).toFixed(4)),
        },
      ]);
    }
  };

  const handlePersonalLoadDefaultDay = () => {
    if (!isPersonal) return;
    commitPersonalFactorialActivities(
      DEFAULT_FACTORIAL_ACTIVITIES.map((item) => ({ ...item }))
    );
  };

  const handleSelectPregnancyStatus = (nextStatus: PregnancyStatus) => {
    const activatingPregnancy = nextStatus !== 'none';
    const shouldDisableCutting = activatingPregnancy && eCfg.phase === 'cutting';
    commitWithCascade(
      { pregnancyStatus: nextStatus },
      shouldDisableCutting
        ? {
            phase: 'maintenance',
            phasePercent: 0,
            extremePhaseConfirmed: false,
            customRateMinPct: null,
            customRateMaxPct: null,
          }
        : undefined
    );
  };

  const handleSelectPhase = (nextPhase: EnergyPhase) => {
    if (isPregnancyActive && nextPhase === 'cutting') {
      return;
    }
    if (
      nextPhase === 'bulking' &&
      eCfg.subjectLevel === 'sedentary' &&
      !eCfg.sedentaryBulkAcknowledged
    ) {
      setPendingSedentaryBulk(true);
      return;
    }
    setPendingSedentaryBulk(false);
    const nextPercent =
      nextPhase === 'maintenance'
        ? 0
        : eCfg.phase === nextPhase && eCfg.phasePercent > 0
        ? eCfg.phasePercent
        : 10;

    setActivePhaseField(null);
    commitWithCascade(undefined, {
      phase: nextPhase,
      phasePercent: nextPercent,
      extremePhaseConfirmed: false,
      customRateMinPct: null,
      customRateMaxPct: null,
    });
  };

  const handleConfirmSedentaryBulk = () => {
    setPendingSedentaryBulk(false);
    setActivePhaseField(null);
    commitWithCascade(undefined, {
      phase: 'bulking',
      phasePercent: eCfg.phase === 'bulking' && eCfg.phasePercent > 0 ? eCfg.phasePercent : 10,
      sedentaryBulkAcknowledged: true,
      extremePhaseConfirmed: false,
      customRateMinPct: null,
      customRateMaxPct: null,
    });
  };

  const handleSelectLevel = (nextLevel: SubjectLevel) => {
    if (nextLevel === 'sedentary' && eCfg.phase === 'bulking') {
      updateEnergyConfigOnly({
        subjectLevel: nextLevel,
        sedentaryBulkAcknowledged: false,
        customRateMinPct: null,
        customRateMaxPct: null,
      });
      setPendingSedentaryBulk(true);
      return;
    }
    setPendingSedentaryBulk(false);
    updateEnergyConfigOnly({
      subjectLevel: nextLevel,
      customRateMinPct: null,
      customRateMaxPct: null,
    });
  };

  const handleChangePercent = (raw: string) => {
    const cleaned = sanitizeDecimalInput(raw, 50, percentDraft);
    setPercentDraft(cleaned);
    if (cleaned === '' || cleaned === '.' || cleaned === ',') {
      setDeltaKcalDraft('');
      return;
    }
    const num = Number(cleaned.replace(',', '.'));
    if (!Number.isFinite(num)) return;
    const clampedPct = Math.min(50, Math.max(0, num));
    const kcalMag = Math.min(maxDeltaKcal, Math.round((effectiveBaseTdee * clampedPct) / 100));
    setDeltaKcalDraft(String(kcalMag));
    commitWithCascade(undefined, {
      phasePercent: Number(clampedPct.toFixed(3)),
      extremePhaseConfirmed: false,
    });
  };

  const handleBlurPercent = () => {
    setActivePhaseField(null);
    setPercentDraft(formatDecimalDraft(effectivePhasePercent, 1));
    setDeltaKcalDraft(String(Math.abs(phaseClass.deltaKcal)));
  };

  const handleChangeDeltaKcal = (raw: string) => {
    const digits = raw.replace(/[^0-9]/g, '');
    if (digits === '') {
      setDeltaKcalDraft('');
      setPercentDraft('');
      return;
    }
    const parsed = Number(digits);
    if (!Number.isFinite(parsed)) return;
    const clampedKcal = maxDeltaKcal > 0 ? Math.min(parsed, maxDeltaKcal) : 0;
    setDeltaKcalDraft(String(clampedKcal));

    const nextPct =
      effectiveBaseTdee > 0
        ? Math.min(50, Number(((clampedKcal / effectiveBaseTdee) * 100).toFixed(3)))
        : 0;
    setPercentDraft(formatDecimalDraft(nextPct, 1));
    commitWithCascade(undefined, {
      phasePercent: nextPct,
      extremePhaseConfirmed: false,
    });
  };

  const handleBlurDeltaKcal = () => {
    setActivePhaseField(null);
    setDeltaKcalDraft(String(Math.abs(phaseClass.deltaKcal)));
    setPercentDraft(formatDecimalDraft(effectivePhasePercent, 1));
  };

  const handleLarnCarbSliderChange = (nextCarbPct: number) => {
    const complementaryFat = Math.max(
      20,
      Math.min(35, Math.round(100 - macros.proteinPct - nextCarbPct))
    );
    commitWithCascade({
      larnCarbPercent: nextCarbPct,
      larnFatPercent: complementaryFat,
    });
  };

  const handleLarnFatSliderChange = (nextFatPct: number) => {
    const complementaryCarb = Math.max(
      45,
      Math.min(60, Math.round(100 - macros.proteinPct - nextFatPct))
    );
    commitWithCascade({
      larnFatPercent: nextFatPct,
      larnCarbPercent: complementaryCarb,
    });
  };

  const handleSelectAthleteVolume = (vol: AthleteVolumeLevel) => {
    const opt = ATHLETE_VOLUME_OPTIONS.find((o) => o.id === vol);
    commitWithCascade({
      athleteVolume: vol,
      athleteCarbGPerKg: opt ? opt.defaultGPerKg : cfg.athleteCarbGPerKg,
    });
  };

  const handleSelectAthleteWeightBasis = (basis: AthleteWeightBasis) => {
    commitWithCascade({ athleteWeightBasis: basis });
  };

  const manualMacroKcal =
    cfg.targetProteinG * 4 + cfg.targetCarbsG * 4 + cfg.targetFatG * 9;
  const manualMacroDiff = manualMacroKcal - cfg.targetKcal;
  const fiberRangeMin = Math.round((cfg.targetKcal / 1000) * 12.6);
  const fiberRangeMax = Math.round((cfg.targetKcal / 1000) * 16.7);
  const satLimit10PctG = Math.round((cfg.targetKcal * 0.1) / 9);
  const effectiveWaterTargetMl = useMemo(
    () => getEffectiveWaterTargetMl(cfg, effectiveWeight > 0 ? effectiveWeight : null),
    [cfg, effectiveWeight]
  );

  // Accordion concise right-side previews
  const activeFormulaShort =
    BMR_FORMULAS.find((f) => f.id === cfg.bmrFormula)?.shortLabel ?? 'Mifflin';
  const bmrPreview =
    bmrKcal !== null
      ? `${bmrKcal.toLocaleString('it-IT')} kcal · ${activeFormulaShort}`
      : 'Inserisci dati';

  const detPreview =
    maintenanceTdeeKcal !== null
      ? `${maintenanceTdeeKcal.toLocaleString('it-IT')} kcal · ${detMethodLabel}`
      : '—';

  const phaseShortLabel =
    effectivePhase === 'cutting'
      ? effectivePhasePercent > 0
        ? `Cutting −${formatPercentIt(effectivePhasePercent)}%`
        : 'Cutting (0%)'
      : effectivePhase === 'bulking'
      ? effectivePhasePercent > 0
        ? `Bulking +${formatPercentIt(effectivePhasePercent)}%`
        : 'Bulking (0%)'
      : isPregnancyActive
      ? `Gravidanza · ${pregnancyOption.shortLabel}`
      : 'Mantenimento';

  const phaseDeltaSummaryLabel =
    isPregnancyActive && phaseClass.deltaKcal === 0
      ? `+${pregnancySupplementKcal} kcal/die gravidanza`
      : effectivePhase === 'maintenance'
      ? '0% · Normocalorica'
      : phaseClass.deltaKcal === 0
      ? '0 kcal/die'
      : `${phaseClass.deltaKcal > 0 ? '+' : '−'}${Math.abs(phaseClass.deltaKcal).toLocaleString(
          'it-IT'
        )} kcal/die`;

  const phasePreviewTone: PreviewTone =
    phaseClass.severity === 'blocked'
      ? 'red'
      : phaseClass.severity === 'warning'
      ? 'amber'
      : 'emerald';

  const macroPreview = `P ${cfg.targetProteinG}g · C ${cfg.targetCarbsG}g · G ${cfg.targetFatG}g`;

  const pregnancyPreview = isPregnancyActive
    ? `${pregnancyOption.shortLabel} (+${pregnancySupplementKcal} kcal)`
    : 'Non in gravidanza';

  const larnCarbSliderValue = Math.min(60, Math.max(45, Math.round(macros.carbsPct)));

  const weightBasisOptions: Array<{
    id: AthleteWeightBasis;
    label: string;
    disabled: boolean;
  }> = [
    { id: 'auto', label: 'Automatico', disabled: false },
    { id: 'actual', label: 'Peso corporeo', disabled: false },
    { id: 'ffm', label: 'FFM', disabled: athleteWeightInfo.ffmKg === null },
    {
      id: 'ideal24',
      label: 'Ideale BMI 24',
      disabled: athleteWeightInfo.ideal24WeightKg === null,
    },
  ];

  return (
    <div className="space-y-3.5 sm:space-y-4">
      {/* Single Source of Truth Top KPI Bar: DET / Mantenimento · Target Attivo · Fase Attiva */}
      <section
        aria-label="Riepilogo fabbisogno energetico"
        className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden"
      >
        <div className="grid grid-cols-3 divide-x divide-slate-200/80 dark:divide-[#222225]">
          <div className="p-3.5 sm:p-4 min-w-0">
            <div className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] truncate">
              DET / Mantenimento
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-lg sm:text-2xl font-semibold tabular-nums tracking-tight text-slate-800 dark:text-white">
                {maintenanceTdeeKcal !== null
                  ? maintenanceTdeeKcal.toLocaleString('it-IT')
                  : '—'}
              </span>
              <span className="text-[11px] text-slate-600 dark:text-[#8E8E93]">kcal</span>
            </div>
            <div className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93] mt-0.5 truncate">
              {bmrKcal !== null ? `MB ${bmrKcal.toLocaleString('it-IT')} kcal` : 'MB —'} ·{' '}
              {detMethodLabel}
              {pregnancySupplementKcal > 0 ? ` (+${pregnancySupplementKcal})` : ''}
            </div>
          </div>

          <div className="p-3.5 sm:p-4 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] truncate">
                Target attivo
              </span>
              {cfg.isManualTargetOverride && (
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100/90 dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#2C2C2E] text-slate-800 dark:text-white leading-none shrink-0">
                  Personalizzato
                </span>
              )}
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-lg sm:text-2xl font-semibold tabular-nums tracking-tight text-emerald-800 dark:text-[#10B981]">
                {cfg.targetKcal.toLocaleString('it-IT')}
              </span>
              <span className="text-[11px] text-slate-600 dark:text-[#8E8E93]">kcal</span>
            </div>
            <div className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93] mt-0.5 truncate">
              {macroPreview}
            </div>
            {cfg.isManualTargetOverride &&
              !currentCascadeBlockedByRedSafety &&
              !currentCascadeBlockedByExtremePhase && (
                <button
                  type="button"
                  onClick={handleRestoreFromCalculation}
                  className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-800 dark:text-[#10B981] hover:underline cursor-pointer"
                >
                  <RotateCcw strokeWidth={2} className="w-2.5 h-2.5" />
                  <span>Ripristina da calcolo</span>
                </button>
              )}
          </div>

          <div className="p-3.5 sm:p-4 min-w-0">
            <div className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] truncate">
              Fase attiva
            </div>
            <div className="mt-1 text-sm sm:text-base font-semibold tabular-nums tracking-tight text-slate-800 dark:text-white truncate">
              {phaseShortLabel}
            </div>
            <div className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93] mt-0.5 truncate">
              {phaseDeltaSummaryLabel}
            </div>
          </div>
        </div>

        {safetyEval.blockAutoCalorieSuggestions && (
          <div className="px-4 py-2.5 border-t border-slate-200/90 dark:border-[#222225] bg-[#EF4444]/10 flex items-center justify-between gap-2 text-xs text-red-700 dark:text-[#EF4444]">
            <div className="flex items-center gap-1.5 min-w-0">
              <ShieldAlert strokeWidth={1.75} className="w-3.5 h-3.5 shrink-0" />
              <span className="font-medium truncate">
                Safety Rosso: riduzioni caloriche automatiche in Cutting bloccate
              </span>
            </div>
            <button
              type="button"
              onClick={onGoToWellness}
              className="font-semibold underline underline-offset-2 shrink-0 cursor-pointer"
            >
              Dettagli
            </button>
          </div>
        )}
      </section>

      {/* Step 1 — Accordion 1: Metabolismo Basale (MB) & Affidabilità */}
      <AccordionCard
        title="1. Metabolismo Basale (MB) & Affidabilità"
        subtitle={
          biometrics.sourceDate
            ? `${
                biometrics.weightIsFromClient ? 'Peso cliente del' : 'Rilevazione del'
              } ${formatItalianDate(biometrics.sourceDate)} · ${
                biometrics.sex === 'M' ? 'Uomo' : 'Donna'
              }`
            : `Parametri di stima · ${biometrics.sex === 'M' ? 'Uomo' : 'Donna'}`
        }
        preview={bmrPreview}
        previewTone={bmrReliability.tone === 'warning' ? 'amber' : 'neutral'}
        noPadding
      >
        {/* Biometrics Reference Strip */}
        <div className="grid grid-cols-3 sm:grid-cols-6 divide-x divide-slate-200/80 dark:divide-[#222225] border-b border-slate-200/90 dark:border-[#222225]">
          <div className="p-3 border-b sm:border-b-0 border-slate-200/90 dark:border-[#222225]">
            <div className="text-[10px] text-slate-600 dark:text-[#8E8E93]">
              Peso ·{' '}
              {biometrics.weightKg !== null ? (
                biometrics.weightIsFromClient ? (
                  <span className="font-semibold text-blue-700 dark:text-[#3B82F6]">
                    Peso cliente
                  </span>
                ) : (
                  'Misurato'
                )
              ) : (
                'Manuale'
              )}
            </div>
            {biometrics.weightKg !== null ? (
              <div className="text-sm font-semibold tabular-nums text-slate-800 dark:text-white mt-0.5">
                {biometrics.weightKg.toFixed(1)} kg
              </div>
            ) : (
              <div>
                <input
                  type="number"
                  min={0}
                  max={MAX_BODY_WEIGHT_KG}
                  step="0.1"
                  inputMode="decimal"
                  value={fallbackWeight}
                  onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                  onChange={(e) =>
                    setFallbackWeight(sanitizeDecimalInput(e.target.value))
                  }
                  aria-label="Peso di stima in kg"
                  aria-invalid={fallbackWeightExceedsMax}
                  className={`mt-1 w-full h-7 px-2 rounded-md bg-slate-100/90 dark:bg-[#1C1C1E] border text-xs font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                    fallbackWeightExceedsMax
                      ? 'border-[#DC2626] dark:border-[#EF4444]'
                      : 'border-transparent focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]'
                  }`}
                />
                {fallbackWeightExceedsMax && (
                  <p
                    role="alert"
                    className="mt-1 text-[10px] font-medium leading-tight text-red-700 dark:text-[#EF4444]"
                  >
                    {WEIGHT_MAX_ERROR}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="p-3 border-b sm:border-b-0 border-slate-200/90 dark:border-[#222225]">
            <div className="text-[10px] text-slate-600 dark:text-[#8E8E93]">
              Statura ·{' '}
              {biometrics.heightCm !== null
                ? client.defaults.heightCm.trim()
                  ? 'Da anagrafica'
                  : 'Misurato'
                : 'Manuale'}
            </div>
            {biometrics.heightCm !== null ? (
              <div className="text-sm font-semibold tabular-nums text-slate-800 dark:text-white mt-0.5">
                {biometrics.heightCm} cm
              </div>
            ) : (
              <div>
                <input
                  type="number"
                  min={0}
                  max={MAX_HEIGHT_CM}
                  step="0.1"
                  inputMode="decimal"
                  value={fallbackHeight}
                  onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                  onChange={(e) =>
                    setFallbackHeight(sanitizeClampedHeightChange(e))
                  }
                  aria-label="Statura di stima in cm"
                  aria-invalid={fallbackHeightExceedsMax}
                  className={`mt-1 w-full h-7 px-2 rounded-md bg-slate-100/90 dark:bg-[#1C1C1E] border text-xs font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                    fallbackHeightExceedsMax
                      ? 'border-[#DC2626] dark:border-[#EF4444]'
                      : 'border-transparent focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]'
                  }`}
                />
                {fallbackHeightExceedsMax && (
                  <p
                    role="alert"
                    className="mt-1 text-[10px] font-medium leading-tight text-red-700 dark:text-[#EF4444]"
                  >
                    {HEIGHT_MAX_ERROR}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="p-3 border-b sm:border-b-0 border-slate-200/90 dark:border-[#222225]">
            <div className="text-[10px] text-slate-600 dark:text-[#8E8E93]">
              Età ·{' '}
              {biometrics.age !== null
                ? client.birthDate
                  ? 'Da anagrafica'
                  : 'Misurato'
                : 'Manuale'}
            </div>
            {biometrics.age !== null ? (
              <div className="text-sm font-semibold tabular-nums text-slate-800 dark:text-white mt-0.5">
                {biometrics.age} anni
              </div>
            ) : (
              <input
                type="text"
                inputMode="numeric"
                value={fallbackAge}
                onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                onChange={(e) =>
                  setFallbackAge(sanitizeIntegerInput(e.target.value, 120, fallbackAge))
                }
                aria-label="Età di stima"
                className="mt-1 w-full h-7 px-2 rounded-md bg-slate-100/90 dark:bg-[#1C1C1E] text-xs font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
              />
            )}
          </div>

          <div className="p-3">
            <div className="text-[10px] text-slate-600 dark:text-[#8E8E93]">
              BMI · Stimato
            </div>
            <div className="text-sm font-semibold tabular-nums text-slate-800 dark:text-white mt-0.5">
              {effectiveBmi !== null ? effectiveBmi.toFixed(1) : '—'}
            </div>
          </div>

          <div className="p-3">
            <div className="text-[10px] text-slate-600 dark:text-[#8E8E93]">
              FM% · {biometrics.fmPercent !== null ? 'Stimato' : 'N/D'}
            </div>
            <div className="text-sm font-semibold tabular-nums text-slate-800 dark:text-white mt-0.5">
              {biometrics.fmPercent !== null ? `${biometrics.fmPercent.toFixed(1)}%` : '—'}
            </div>
          </div>

          <div className="p-3">
            <div className="text-[10px] text-slate-600 dark:text-[#8E8E93]">
              FFM · {biometrics.ffmKg !== null ? 'Stimato' : 'N/D'}
            </div>
            <div className="text-sm font-semibold tabular-nums text-slate-800 dark:text-white mt-0.5">
              {biometrics.ffmKg !== null ? `${biometrics.ffmKg.toFixed(1)} kg` : '—'}
            </div>
          </div>
        </div>

        <div className="p-4 space-y-3">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E]">
            {BMR_FORMULAS.map((f) => {
              const active = cfg.bmrFormula === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => commitWithCascade({ bmrFormula: f.id })}
                  className={`min-h-[40px] px-2 py-1.5 rounded-[8px] text-center transition-colors cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#2C2C2E] text-slate-800 dark:text-white font-semibold'
                      : 'text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white font-medium'
                  }`}
                >
                  <div className="text-[11px] sm:text-xs leading-tight truncate">
                    {f.label}
                  </div>
                  <div className="text-[10px] text-slate-600 dark:text-[#8E8E93] leading-tight mt-0.5">
                    {f.year}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Dynamic Formula Reliability Note */}
          <div className="px-3 py-2.5 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`text-[11px] font-semibold ${
                  bmrReliability.tone === 'emerald'
                    ? 'text-emerald-800 dark:text-[#10B981]'
                    : bmrReliability.tone === 'warning'
                    ? 'text-[#D97706] dark:text-[#FBBF24]'
                    : 'text-slate-800 dark:text-white'
                }`}
              >
                Affidabilità stimata · {bmrReliability.levelLabel}
              </span>
              <span className="text-[10px] tabular-nums text-slate-600 dark:text-[#8E8E93]">
                Range ottimale BMI 18,5–25
              </span>
            </div>

            <p className="text-xs text-slate-600 dark:text-[#8E8E93] leading-relaxed">
              {bmrReliability.formulaNote}
            </p>

            {bmrReliability.bmiWarning && (
              <div className="flex items-start gap-1.5 pt-1 border-t border-slate-200/90 dark:border-[#222225] text-xs font-medium text-[#D97706] dark:text-[#FBBF24]">
                <AlertTriangle strokeWidth={1.75} className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{bmrReliability.bmiWarning}</span>
              </div>
            )}

            {bmrReliability.profileHint && (
              <p className="text-[11px] text-slate-600 dark:text-[#8E8E93] pt-0.5">
                {bmrReliability.profileHint}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 divide-x divide-slate-200/80 dark:divide-[#222225] border border-slate-200/90 dark:border-[#222225] rounded-[10px]">
            <div className="p-3">
              <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                MB giornaliero
              </div>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-xl font-semibold tabular-nums tracking-tight text-slate-800 dark:text-white">
                  {bmrKcal !== null ? bmrKcal.toLocaleString('it-IT') : '—'}
                </span>
                <span className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                  kcal/die
                </span>
              </div>
            </div>
            <div className="p-3">
              <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                MB orario (MB / 24)
              </div>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-xl font-semibold tabular-nums tracking-tight text-slate-800 dark:text-white">
                  {bmrHourly !== null ? bmrHourly.toFixed(1) : '—'}
                </span>
                <span className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                  kcal/h
                </span>
              </div>
            </div>
          </div>
        </div>
      </AccordionCard>

      {/* Step 2 — Accordion 2: Dispendio Energetico (DET / Fattoriale 24h) */}
      <AccordionCard
        title="2. Dispendio Energetico (DET / Fattoriale 24h)"
        subtitle={`LAF, diario 24h (${biometrics.sex === 'M' ? 'M' : 'F'}) e calibrazione empirica`}
        preview={detPreview}
        previewTone="emerald"
        noPadding
      >
        {/* Mode Switcher Bar */}
        <div className="px-4 py-3 border-b border-slate-200/90 dark:border-[#222225] flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-[#8E8E93]">
            Modalità calcolo DET
          </span>
          <div className="flex items-center gap-1 p-0.5 rounded-[9px] bg-slate-100/90 dark:bg-[#1C1C1E]">
            {(
              [
                { id: 'laf', label: 'Rapida (LAF)', disabled: false },
                { id: 'factorial', label: 'Fattoriale 24h', disabled: false },
                {
                  id: 'empirical',
                  label: 'Empirico',
                  disabled: !empiricalResult.isValid && !cfg.empiricalTdeeKcal,
                },
              ] as Array<{ id: DetMode; label: string; disabled: boolean }>
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                disabled={m.disabled}
                onClick={() => handleSelectDetMode(m.id)}
                title={
                  m.disabled
                    ? 'Richiede dati sufficienti in Calibrazione Empirica'
                    : undefined
                }
                className={`h-8 px-2.5 sm:px-3 rounded-[7px] text-xs font-medium transition-colors whitespace-nowrap ${
                  m.disabled
                    ? 'opacity-40 cursor-not-allowed text-slate-600 dark:text-[#8E8E93]'
                    : cfg.detMode === m.id
                    ? 'bg-white dark:bg-[#2C2C2E] text-slate-800 dark:text-white font-semibold cursor-pointer'
                    : 'text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white cursor-pointer'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* LAF, 24h Factorial, or Empirical Active Header */}
        {cfg.detMode === 'empirical' ? (
          <div className="px-4 py-3 bg-slate-100/75 dark:bg-[#1C1C1E]/50 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-slate-600 dark:text-[#8E8E93] tabular-nums">
              Modalità attiva:{' '}
              <span className="font-semibold text-slate-800 dark:text-white">
                TDEE Empirico ({empiricalWindow} gg)
              </span>
              {empiricalResult.isValid && empiricalResult.reliabilityLabel && (
                <span> · {empiricalResult.reliabilityLabel}</span>
              )}
            </div>
            <span className="text-[11px] font-medium text-emerald-800 dark:text-[#10B981]">
              Calibrato su peso e diario
            </span>
          </div>
        ) : cfg.detMode === 'laf' ? (
          isPersonal ? (
            <div>
              <div className="px-4 py-2.5 bg-slate-100/75 dark:bg-[#1C1C1E]/50 border-b border-slate-200/90 dark:border-[#222225] flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-600 dark:text-[#8E8E93] tabular-nums">
                  {lafFactor !== null ? (
                    <>
                      LAF attivo:{' '}
                      <span className="font-semibold text-slate-800 dark:text-white">
                        {cfg.customLafValue != null
                          ? 'Personalizzato'
                          : selectedLafOption.label}
                      </span>{' '}
                      <span className="font-mono font-semibold text-emerald-800 dark:text-[#10B981]">
                        ({lafFactor.toFixed(2)})
                      </span>
                      {clientEnergyUpdatedLabel && (
                        <span> · Salvato il {clientEnergyUpdatedLabel}</span>
                      )}
                    </>
                  ) : (
                    <span>Livello di Attività Fisica (LAF · 5 livelli LARN)</span>
                  )}
                </div>

                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-emerald-50 dark:bg-[#10B981]/10 border border-emerald-200/90 dark:border-[#10B981]/25 text-[10px] font-semibold text-emerald-800 dark:text-[#10B981] shrink-0">
                  <Sparkles strokeWidth={1.75} className="w-3 h-3" />
                  <span>Modifica diretta</span>
                </span>
              </div>

              {/* 5 LARN LAF Interactive Levels */}
              <div
                role="radiogroup"
                aria-label="Seleziona Livello di Attività Fisica (LAF)"
                className="divide-y divide-slate-200/80 dark:divide-[#222225]"
              >
                {LAF_OPTIONS.map((opt) => {
                  const selected =
                    cfg.customLafValue == null && selectedLafOption.id === opt.id;
                  const val = biometrics.sex === 'M' ? opt.male : opt.female;
                  const estDet = bmrKcal ? Math.round(bmrKcal * val) : null;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => handlePersonalSelectLaf(opt.id)}
                      className={`w-full text-left px-4 py-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between transition-colors cursor-pointer ${
                        selected
                          ? 'bg-emerald-50/60 dark:bg-[#10B981]/[0.08]'
                          : 'hover:bg-[#F5F7FA] dark:hover:bg-[#1C1C1E]/60'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span
                            className={`text-sm font-semibold leading-snug ${
                              selected
                                ? 'text-slate-900 dark:text-white'
                                : 'text-slate-700 dark:text-[#D1D1D6]'
                            }`}
                          >
                            {opt.label}
                          </span>
                          <span
                            className={`text-xs font-mono tabular-nums shrink-0 ${
                              selected
                                ? 'text-emerald-800 dark:text-[#10B981] font-semibold'
                                : 'text-slate-600 dark:text-[#8E8E93]'
                            }`}
                          >
                            LAF {val.toFixed(2)}
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 dark:text-[#8E8E93] leading-relaxed mt-1 break-words">
                          {opt.description}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-sm font-semibold tabular-nums ${
                            selected
                              ? 'text-slate-900 dark:text-white'
                              : 'text-slate-600 dark:text-[#8E8E93]'
                          }`}
                        >
                          {estDet !== null ? `${estDet.toLocaleString('it-IT')} kcal` : '—'}
                        </span>
                        <span
                          className={`inline-flex items-center justify-center w-5 h-5 rounded-full border transition-colors ${
                            selected
                              ? 'bg-[#059669] dark:bg-[#10B981] border-[#059669] dark:border-[#10B981] text-white dark:text-[#0B0B0C]'
                              : 'border-slate-300 dark:border-[#3A3A3C]'
                          }`}
                        >
                          {selected && <Check strokeWidth={2.5} className="w-3 h-3" />}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Custom Numeric LAF Input */}
              <div className="px-4 py-3.5 border-t border-slate-200/90 dark:border-[#222225] bg-[#F5F7FA] dark:bg-[#161618] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-slate-800 dark:text-white">
                      Valore LAF personalizzato
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                      Inserisci un coefficiente manuale tra{' '}
                      {MIN_CUSTOM_LAF.toFixed(2).replace('.', ',')} e{' '}
                      {MAX_CUSTOM_LAF.toFixed(2).replace('.', ',')} (es. 1,68)
                    </div>
                  </div>
                  {cfg.customLafValue != null && (
                    <button
                      type="button"
                      onClick={handlePersonalClearCustomLaf}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      <RotateCcw strokeWidth={1.75} className="w-3 h-3" />
                      <span>Usa livelli LARN</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[140px] max-w-[200px]">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={customLafDraft}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handlePersonalApplyCustomLaf();
                          return;
                        }
                        blockInvalidNumericKeyDown(e, true);
                      }}
                      onChange={(e) => {
                        setCustomLafError(null);
                        setCustomLafDraft(sanitizeDecimalInput(e.target.value));
                      }}
                      placeholder={
                        lafFactor !== null ? lafFactor.toFixed(2) : '1.60'
                      }
                      aria-label="Valore LAF personalizzato"
                      className={`w-full h-9 px-3 rounded-[8px] bg-white dark:bg-[#111113] border text-sm font-semibold tabular-nums text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#636366] focus:outline-none ${
                        customLafError
                          ? 'border-[#DC2626] dark:border-[#EF4444]'
                          : 'border-slate-200/90 dark:border-[#2C2C2E] focus:border-[#059669] dark:focus:border-[#10B981]'
                      }`}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handlePersonalApplyCustomLaf}
                    className="h-9 px-3.5 rounded-[8px] bg-[#059669] dark:bg-[#10B981] hover:bg-[#047857] dark:hover:bg-[#34D399] text-white dark:text-[#0B0B0C] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Applica LAF
                  </button>
                  {personalCustomLafPreview !== null && bmrKcal !== null && (
                    <span className="text-xs tabular-nums text-slate-600 dark:text-[#8E8E93]">
                      Anteprima:{' '}
                      <strong className="text-emerald-800 dark:text-[#10B981]">
                        {Math.round(
                          bmrKcal * personalCustomLafPreview
                        ).toLocaleString('it-IT')}{' '}
                        kcal/die
                      </strong>
                    </span>
                  )}
                </div>

                {customLafError && (
                  <p
                    role="alert"
                    className="text-[11px] font-medium text-red-700 dark:text-[#EF4444]"
                  >
                    {customLafError}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div>
              <div className="px-4 py-2.5 bg-slate-100/75 dark:bg-[#1C1C1E]/50 border-b border-slate-200/90 dark:border-[#222225] flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-600 dark:text-[#8E8E93] tabular-nums">
                  {clientEnergyCompleted && lafFactor !== null ? (
                    <>
                      LAF scelto:{' '}
                      <span className="font-semibold text-slate-800 dark:text-white">
                        {selectedLafOption.label}
                      </span>{' '}
                      <span className="font-mono font-semibold text-emerald-800 dark:text-[#10B981]">
                        ({lafFactor.toFixed(2)})
                      </span>
                      {clientEnergyUpdatedLabel && (
                        <span> · Aggiornato il {clientEnergyUpdatedLabel}</span>
                      )}
                    </>
                  ) : (
                    <span>Livello di Attività Fisica (LAF · 5 livelli LARN)</span>
                  )}
                </div>

                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none text-[10px] font-semibold text-slate-600 dark:text-[#8E8E93] shrink-0">
                  <Lock strokeWidth={1.75} className="w-3 h-3" />
                  <span>Sincronizzato dal cliente</span>
                </span>
              </div>

              {!clientEnergyCompleted ? (
                <div className="px-4 py-6 text-center space-y-1.5">
                  <div className="inline-flex items-center justify-center h-9 w-9 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] text-slate-600 dark:text-[#8E8E93] mx-auto">
                    <Clock strokeWidth={1.75} className="w-4 h-4" />
                  </div>
                  <p className="text-[13px] font-medium text-slate-800 dark:text-white">
                    In attesa della compilazione del Livello di Attività Fisica (LAF) da parte del
                    cliente in Diario alimentare.
                  </p>
                  <p className="text-[11px] leading-relaxed text-slate-600 dark:text-[#8E8E93] max-w-md mx-auto">
                    Appena il cliente selezionerà il proprio livello abituale e salverà le 24 ore
                    tipo, il livello LAF e il corrispondente indice numerico compariranno qui in
                    sola lettura.
                  </p>
                </div>
              ) : (
                <div
                  aria-label="Livello di Attività Fisica sincronizzato dal cliente (sola lettura)"
                  className="divide-y divide-slate-200/80 dark:divide-[#222225] select-none"
                >
                  {LAF_OPTIONS.map((opt) => {
                    const selected = selectedLafOption.id === opt.id;
                    const val = biometrics.sex === 'M' ? opt.male : opt.female;
                    const estDet = bmrKcal ? Math.round(bmrKcal * val) : null;
                    return (
                      <div
                        key={opt.id}
                        aria-disabled="true"
                        className={`w-full px-4 py-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between cursor-not-allowed ${
                          selected ? 'bg-[#F5F7FA] dark:bg-[#1C1C1E]' : 'opacity-45'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span
                              className={`text-sm font-semibold leading-snug ${
                                selected
                                  ? 'text-slate-800 dark:text-white'
                                  : 'text-slate-600 dark:text-[#8E8E93]'
                              }`}
                            >
                              {opt.label}
                            </span>
                            <span
                              className={`text-xs font-mono tabular-nums shrink-0 ${
                                selected
                                  ? 'text-emerald-800 dark:text-[#10B981] font-semibold'
                                  : 'text-slate-600 dark:text-[#8E8E93]'
                              }`}
                            >
                              LAF {val.toFixed(2)}
                            </span>
                          </div>
                          <div className="text-xs text-slate-600 dark:text-[#8E8E93] leading-relaxed mt-1 break-words">
                            {opt.description}
                          </div>
                        </div>
                        {selected && (
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-sm font-semibold tabular-nums text-slate-800 dark:text-white">
                              {estDet !== null ? `${estDet.toLocaleString('it-IT')} kcal` : '—'}
                            </span>
                            <Check
                              strokeWidth={2}
                              className="w-4 h-4 text-emerald-800 dark:text-[#10B981]"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )
        ) : isPersonal ? (
          <div>
            {/* Personal Profile 24h Factorial Header */}
            <div className="px-4 py-2.5 bg-slate-100/75 dark:bg-[#1C1C1E]/50 border-b border-slate-200/90 dark:border-[#222225] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-[#8E8E93] tabular-nums">
                <span>
                  Tempo assegnato:{' '}
                  <strong
                    className={
                      personalFactorialTotalMinutes === 1440
                        ? 'text-emerald-800 dark:text-[#10B981]'
                        : personalFactorialTotalMinutes > 1440
                        ? 'text-red-700 dark:text-[#EF4444]'
                        : 'text-[#D97706] dark:text-[#FBBF24]'
                    }
                  >
                    {formatTotalMinutesAsHm(personalFactorialTotalMinutes)} / 24:00
                  </strong>
                </span>
                {personalFactorialRemainingMinutes > 0 && (
                  <span className="text-[11px] font-medium text-[#D97706] dark:text-[#FBBF24]">
                    · Mancano {formatTotalMinutesAsHm(personalFactorialRemainingMinutes)}
                  </span>
                )}
                {personalFactorialRemainingMinutes === 0 && (
                  <span className="text-[11px] font-medium text-emerald-800 dark:text-[#10B981]">
                    · Giornata completa
                  </span>
                )}
                {personalFactorialRemainingMinutes < 0 && (
                  <span className="text-[11px] font-medium text-red-700 dark:text-[#EF4444]">
                    · Eccesso +{formatTotalMinutesAsHm(Math.abs(personalFactorialRemainingMinutes))}
                  </span>
                )}
                {clientEnergyUpdatedLabel && (
                  <span className="hidden sm:inline">
                    · Salvato il {clientEnergyUpdatedLabel}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {personalFactorialTotalMinutes > 0 &&
                  personalFactorialRemainingMinutes > 0 && (
                    <button
                      type="button"
                      onClick={handlePersonalCompleteTo24h}
                      className="px-2 py-0.5 rounded-[6px] bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#2C2C2E] text-[10px] font-semibold text-slate-700 dark:text-white hover:border-[#059669] dark:hover:border-[#10B981] transition-colors cursor-pointer"
                    >
                      Completa a 24:00
                    </button>
                  )}
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-emerald-50 dark:bg-[#10B981]/10 border border-emerald-200/90 dark:border-[#10B981]/25 text-[10px] font-semibold text-emerald-800 dark:text-[#10B981]">
                  <Sparkles strokeWidth={1.75} className="w-3 h-3" />
                  <span>Modifica diretta</span>
                </span>
              </div>
            </div>

            {/* Active 24h Factorial Activities Editor */}
            {cfg.factorialActivities.length === 0 ? (
              <div className="px-4 py-6 text-center space-y-3">
                <div className="inline-flex items-center justify-center h-9 w-9 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] text-emerald-800 dark:text-[#10B981] mx-auto">
                  <Clock strokeWidth={1.75} className="w-4 h-4" />
                </div>
                <div className="space-y-1">
                  <p className="text-[13px] font-medium text-slate-800 dark:text-white">
                    Compila la tua giornata tipo sulle 24 ore
                  </p>
                  <p className="text-[11px] leading-relaxed text-slate-600 dark:text-[#8E8E93] max-w-md mx-auto">
                    Aggiungi le attività quotidiane e sportive con ore e minuti oppure carica una
                    giornata base modificabile. Il DET e il LAF medio si aggiornano e si salvano in
                    automatico.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={handlePersonalLoadDefaultDay}
                    className="h-9 px-3.5 rounded-[8px] bg-[#059669] dark:bg-[#10B981] hover:bg-[#047857] dark:hover:bg-[#34D399] text-white dark:text-[#0B0B0C] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Carica giornata base (24:00)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPersonalFactorialPickerOpen(true)}
                    className="h-9 px-3.5 rounded-[8px] bg-white dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#2C2C2E] text-xs font-semibold text-slate-700 dark:text-white hover:border-[#059669] dark:hover:border-[#10B981] transition-colors cursor-pointer"
                  >
                    Aggiungi attività
                  </button>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-slate-200/80 dark:divide-[#222225]">
                {cfg.factorialActivities.map((entry) => {
                  const def = FACTORIAL_ACTIVITIES.find((a) => a.id === entry.activityId);
                  if (!def) return null;
                  const { h, m } = splitHoursToHm(entry.hours);
                  const exp = calculateFactorialActivityExpenditure({
                    def,
                    hours: entry.hours,
                    sex: biometrics.sex,
                    bmrKcal,
                    weightKg: effectiveWeight > 0 ? effectiveWeight : null,
                  });
                  return (
                    <div
                      key={entry.activityId}
                      className="px-4 py-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[13.5px] font-medium text-slate-800 dark:text-white leading-snug break-words">
                          {def.label}
                        </div>
                        <div className="text-xs tabular-nums text-slate-600 dark:text-[#8E8E93] leading-relaxed mt-0.5">
                          {exp.energyModel === 'met' && exp.met !== null ? (
                            <>
                              {def.category} ·{' '}
                              <span className="font-medium text-slate-800 dark:text-white">
                                {exp.met.toLocaleString('it-IT')} MET
                              </span>
                              {exp.index !== null && (
                                <> · Indice eq. {exp.index.toFixed(2)}</>
                              )}
                              {' · '}
                              <span
                                className={
                                  exp.kcal !== null
                                    ? 'font-medium text-emerald-800 dark:text-[#10B981]'
                                    : ''
                                }
                              >
                                {exp.kcal !== null
                                  ? `${exp.kcal.toLocaleString('it-IT')} kcal`
                                  : '— kcal'}
                              </span>
                            </>
                          ) : (
                            <>
                              {def.category} · Indice{' '}
                              {exp.index !== null ? exp.index.toFixed(2) : '—'} ·{' '}
                              <span
                                className={
                                  exp.kcal !== null
                                    ? 'font-medium text-emerald-800 dark:text-[#10B981]'
                                    : ''
                                }
                              >
                                {exp.kcal !== null
                                  ? `${exp.kcal.toLocaleString('it-IT')} kcal`
                                  : '— kcal'}
                              </span>
                            </>
                          )}
                        </div>
                        {exp.energyModel === 'fao_par' &&
                          biometrics.sex === 'F' &&
                          def.femaleUsesMaleRef && (
                            <div className="text-[10px] leading-snug text-slate-600 dark:text-[#8E8E93] mt-0.5">
                              {FAO_FEMALE_FALLBACK_NOTE}
                            </div>
                          )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={String(h)}
                            onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                            onChange={(e) => {
                              const cleaned = sanitizeIntegerInput(
                                e.target.value,
                                24,
                                String(h)
                              );
                              const nextH = cleaned === '' ? 0 : Number(cleaned);
                              handlePersonalFactorialTimeChange(
                                entry.activityId,
                                nextH,
                                nextH === 24 ? 0 : m
                              );
                            }}
                            aria-label={`Ore per ${def.label}`}
                            className="w-12 h-9 px-2 text-center rounded-[8px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#2C2C2E] text-sm font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
                          />
                          <span className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
                            h
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            inputMode="numeric"
                            disabled={h === 24}
                            value={String(m)}
                            onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                            onChange={(e) => {
                              const cleaned = sanitizeIntegerInput(
                                e.target.value,
                                59,
                                String(m)
                              );
                              const nextM = cleaned === '' ? 0 : Number(cleaned);
                              handlePersonalFactorialTimeChange(
                                entry.activityId,
                                h,
                                nextM
                              );
                            }}
                            aria-label={`Minuti per ${def.label}`}
                            className="w-12 h-9 px-2 text-center rounded-[8px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#2C2C2E] text-sm font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:border-[#059669] dark:focus:border-[#10B981] disabled:opacity-45 disabled:cursor-not-allowed"
                          />
                          <span className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
                            min
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handlePersonalRemoveFactorialActivity(entry.activityId)
                          }
                          aria-label={`Rimuovi ${def.label}`}
                          title="Rimuovi attività"
                          className="h-9 w-9 inline-flex items-center justify-center rounded-[8px] text-slate-500 dark:text-[#8E8E93] hover:text-red-700 dark:hover:text-[#EF4444] hover:bg-red-50 dark:hover:bg-[#EF4444]/10 transition-colors cursor-pointer"
                        >
                          <Trash2 strokeWidth={1.75} className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Personal Profile Activity Picker Bar & Drawer */}
            <div className="px-4 py-3 border-t border-slate-200/90 dark:border-[#222225] bg-[#F5F7FA] dark:bg-[#161618] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setPersonalFactorialPickerOpen((open) => !open)
                  }
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[8px] bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#2C2C2E] shadow-sm dark:shadow-none text-xs font-semibold text-slate-800 dark:text-white hover:border-[#059669] dark:hover:border-[#10B981] transition-colors cursor-pointer"
                >
                  {personalFactorialPickerOpen ? (
                    <>
                      <X strokeWidth={1.75} className="w-3.5 h-3.5" />
                      <span>Chiudi elenco attività</span>
                    </>
                  ) : (
                    <>
                      <Plus strokeWidth={2} className="w-3.5 h-3.5 text-emerald-700 dark:text-[#10B981]" />
                      <span>Aggiungi attività (quotidiane / sport)</span>
                    </>
                  )}
                </button>

                {cfg.factorialActivities.length > 0 && (
                  <button
                    type="button"
                    onClick={handlePersonalLoadDefaultDay}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <RotateCcw strokeWidth={1.75} className="w-3 h-3" />
                    <span>Ripristina giornata base (24:00)</span>
                  </button>
                )}
              </div>

              {personalFactorialPickerOpen && (
                <div className="rounded-[10px] bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#2C2C2E] overflow-hidden">
                  <div className="p-2.5 border-b border-slate-200/90 dark:border-[#222225] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <div className="relative flex-1">
                      <Search
                        strokeWidth={1.75}
                        className="w-3.5 h-3.5 text-slate-400 dark:text-[#8E8E93] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      />
                      <input
                        type="text"
                        value={personalFactorialSearch}
                        onChange={(e) => setPersonalFactorialSearch(e.target.value)}
                        placeholder="Cerca attività o sport (es. sonno, camminata, pesi, corsa)..."
                        className="w-full h-8 pl-8 pr-3 rounded-[7px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#2C2C2E] text-xs text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#636366] focus:outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
                      />
                    </div>
                    <div className="flex items-center gap-1 p-0.5 rounded-[7px] bg-slate-100/90 dark:bg-[#1C1C1E] shrink-0">
                      {(['Tutte', 'Quotidiane', 'Sport'] as const).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setPersonalFactorialCategory(cat)}
                          className={`h-7 px-2.5 rounded-[6px] text-[11px] font-medium transition-colors cursor-pointer ${
                            personalFactorialCategory === cat
                              ? 'bg-white dark:bg-[#2C2C2E] text-slate-800 dark:text-white font-semibold'
                              : 'text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="max-h-60 overflow-y-auto divide-y divide-slate-200/80 dark:divide-[#222225]">
                    {personalAvailableActivities.length === 0 ? (
                      <div className="px-3 py-4 text-center text-xs text-slate-600 dark:text-[#8E8E93]">
                        Nessuna attività disponibile per questo filtro.
                      </div>
                    ) : (
                      personalAvailableActivities.map((act) => {
                        const refVal =
                          biometrics.sex === 'M' ? act.male : act.female;
                        return (
                          <button
                            key={act.id}
                            type="button"
                            onClick={() => handlePersonalAddFactorialActivity(act.id)}
                            className="w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-[#F5F7FA] dark:hover:bg-[#1C1C1E] transition-colors cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-slate-800 dark:text-white truncate">
                                {act.label}
                              </div>
                              <div className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93]">
                                {act.category} ·{' '}
                                {act.energyModel === 'met' && act.met != null
                                  ? `${act.met.toLocaleString('it-IT')} MET`
                                  : `Indice ${refVal.toFixed(2)}`}
                              </div>
                            </div>
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-emerald-50 dark:bg-[#10B981]/10 text-[11px] font-semibold text-emerald-800 dark:text-[#10B981] shrink-0">
                              <Plus strokeWidth={2} className="w-3 h-3" />
                              <span>Aggiungi</span>
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div>
            <div className="px-4 py-2.5 bg-slate-100/75 dark:bg-[#1C1C1E]/50 border-b border-slate-200/90 dark:border-[#222225] flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-600 dark:text-[#8E8E93] tabular-nums">
                {clientEnergyCompleted ? (
                  <>
                    Ore assegnate:{' '}
                    <span
                      className={`font-semibold ${
                        factorialResult && Math.abs(factorialResult.totalHours - 24) < 0.01
                          ? 'text-emerald-800 dark:text-[#10B981]'
                          : 'text-slate-800 dark:text-white'
                      }`}
                    >
                      {factorialResult ? factorialResult.totalHours.toFixed(1) : '0.0'} / 24 h
                    </span>
                    {clientEnergyUpdatedLabel && (
                      <span> · Aggiornato il {clientEnergyUpdatedLabel}</span>
                    )}
                  </>
                ) : (
                  <span>Giornata tipo 24h</span>
                )}
              </div>

              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none text-[10px] font-semibold text-slate-600 dark:text-[#8E8E93] shrink-0">
                <Lock strokeWidth={1.75} className="w-3 h-3" />
                <span>Sincronizzato dal cliente</span>
              </span>
            </div>

            {!clientEnergyCompleted ? (
              <div className="px-4 py-6 text-center space-y-1.5">
                <div className="inline-flex items-center justify-center h-9 w-9 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] text-slate-600 dark:text-[#8E8E93] mx-auto">
                  <Clock strokeWidth={1.75} className="w-4 h-4" />
                </div>
                <p className="text-[13px] font-medium text-slate-800 dark:text-white">
                  In attesa della compilazione della giornata tipo da parte del cliente in Diario
                  alimentare.
                </p>
                <p className="text-[11px] leading-relaxed text-slate-600 dark:text-[#8E8E93] max-w-md mx-auto">
                  Appena il cliente salverà le sue 24 ore tipo, attività, indici IEI/PAR,
                  calorie per attività e DET totale verranno sincronizzati automaticamente qui
                  in sola lettura.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200/80 dark:divide-[#222225]">
                {cfg.factorialActivities
                  .filter((entry) => entry.hours > 0)
                  .map((entry) => {
                    const def = FACTORIAL_ACTIVITIES.find((a) => a.id === entry.activityId);
                    if (!def) return null;
                    const exp = calculateFactorialActivityExpenditure({
                      def,
                      hours: entry.hours,
                      sex: biometrics.sex,
                      bmrKcal,
                      weightKg: biometrics.weightKg,
                    });
                    return (
                      <div
                        key={entry.activityId}
                        className="px-4 py-3 flex items-start sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-[13.5px] font-medium text-slate-800 dark:text-white leading-snug break-words">
                            {def.label}
                          </div>
                          <div className="text-xs tabular-nums text-slate-600 dark:text-[#8E8E93] leading-relaxed mt-0.5">
                            {exp.energyModel === 'met' && exp.met !== null ? (
                              <>
                                {def.category} ·{' '}
                                <span className="font-medium text-slate-800 dark:text-white">
                                  {exp.met.toLocaleString('it-IT')} MET
                                </span>
                                {exp.index !== null && (
                                  <> · Indice eq. {exp.index.toFixed(2)}</>
                                )}
                                {' · '}
                                <span
                                  className={
                                    exp.kcal !== null
                                      ? 'font-medium text-emerald-800 dark:text-[#10B981]'
                                      : ''
                                  }
                                >
                                  {exp.kcal !== null
                                    ? `${exp.kcal.toLocaleString('it-IT')} kcal`
                                    : '— kcal'}
                                </span>
                              </>
                            ) : (
                              <>
                                {def.category} · Indice{' '}
                                {exp.index !== null ? exp.index.toFixed(2) : '—'} ·{' '}
                                {exp.kcal !== null
                                  ? `${exp.kcal.toLocaleString('it-IT')} kcal`
                                  : '— kcal'}
                              </>
                            )}
                          </div>
                          {exp.energyModel === 'met' && exp.kcal === null && (
                            <div className="text-[10px] leading-snug text-slate-600 dark:text-[#8E8E93] mt-0.5">
                              Peso cliente non registrato: calcolo kcal MET in attesa del peso.
                            </div>
                          )}
                          {exp.energyModel === 'fao_par' &&
                            biometrics.sex === 'F' &&
                            def.femaleUsesMaleRef && (
                              <div className="text-[10px] leading-snug text-slate-600 dark:text-[#8E8E93] mt-0.5">
                                {FAO_FEMALE_FALLBACK_NOTE}
                              </div>
                            )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <input
                            type="text"
                            readOnly
                            disabled
                            value={String(Number(entry.hours.toFixed(2)))}
                            aria-label={`Ore per ${def.label} (sincronizzato dal cliente, sola lettura)`}
                            className="w-16 h-9 px-2.5 text-right rounded-[8px] bg-[#F5F7FA] dark:bg-[#161618] border border-slate-200/90 dark:border-[#222225] text-sm font-semibold tabular-nums text-slate-600 dark:text-[#8E8E93] cursor-not-allowed select-none"
                          />
                          <span className="text-xs text-slate-600 dark:text-[#8E8E93]">h</span>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}

        {/* DET Summary Strip */}
        <div className="px-4 py-3.5 border-t border-slate-200/90 dark:border-[#222225] bg-slate-100/75 dark:bg-[#1C1C1E]/40 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs text-slate-600 dark:text-[#8E8E93]">
              {cfg.detMode === 'empirical'
                ? `DET empirico (${empiricalWindow} gg)`
                : `DET stimato (${cfg.detMode === 'factorial' ? 'Fattoriale 24h' : 'LAF'})`}
            </div>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="text-lg font-semibold tabular-nums text-slate-800 dark:text-white">
                {activeDetKcal !== null ? activeDetKcal.toLocaleString('it-IT') : '—'}
              </span>
              <span className="text-xs text-slate-600 dark:text-[#8E8E93]">kcal/die</span>
            </div>
          </div>
          <div className="sm:text-right">
            <div className="text-xs text-slate-600 dark:text-[#8E8E93]">
              LAF reale (DET / MB)
            </div>
            <div className="text-base font-semibold tabular-nums text-emerald-800 dark:text-[#10B981] mt-0.5">
              {activeRealLaf !== null ? activeRealLaf.toFixed(2) : '—'}
            </div>
          </div>
        </div>

        {/* Empirical TDEE Calibration (Operator View only) */}
        <EmpiricalTdeeCard
          result={empiricalResult}
          windowDays={empiricalWindow}
          theoreticalDetLabel={theoreticalDetRef.label}
          isEmpiricalActive={isEmpiricalDetActive}
          onChangeWindow={handleChangeEmpiricalWindow}
          onApplyAsActiveDet={handleApplyEmpiricalDet}
          onSwitchToTheoretical={(mode) => handleSelectDetMode(mode)}
        />

        {/* Legacy Synced Client Sport Sessions (shown read-only ONLY if residual records exist in localStorage) */}
        {syncedSportSessions.rows.length > 0 && (
          <div className="border-t border-slate-200/90 dark:border-[#222225]">
            <div className="px-4 py-3 bg-slate-100/75 dark:bg-[#1C1C1E]/50 border-b border-slate-200/90 dark:border-[#222225] flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-slate-800 dark:text-white">
                  Sedute sportive registrate (MET)
                </div>
                <div className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93] mt-0.5">
                  {syncedSportSessions.rows.length}{' '}
                  {syncedSportSessions.rows.length === 1 ? 'seduta' : 'sedute'} ·{' '}
                  {syncedSportSessions.totalMinutes.toLocaleString('it-IT')} min ·{' '}
                  <span
                    className={
                      syncedSportSessions.totalKcal !== null
                        ? 'font-semibold text-emerald-800 dark:text-[#10B981]'
                        : 'text-slate-600 dark:text-[#8E8E93]'
                    }
                  >
                    {syncedSportSessions.totalKcal !== null
                      ? `${syncedSportSessions.totalKcal.toLocaleString('it-IT')} kcal`
                      : '— kcal'}
                  </span>
                </div>
              </div>

              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none text-[10px] font-semibold text-slate-600 dark:text-[#8E8E93] shrink-0">
                <Lock strokeWidth={1.75} className="w-3 h-3" />
                <span>Sincronizzato dal cliente</span>
              </span>
            </div>

            <div className="divide-y divide-slate-200/80 dark:divide-[#222225] max-h-64 overflow-y-auto">
              {syncedSportSessions.rows.map((session) => (
                <div
                  key={session.id}
                  className="px-4 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] font-medium text-slate-800 dark:text-white leading-snug break-words">
                      {session.cleanName}
                    </div>
                    <div className="text-xs tabular-nums text-slate-600 dark:text-[#8E8E93] leading-relaxed mt-0.5">
                      {formatItalianDate(session.date)}
                      {session.intensity
                        ? ` · ${
                            session.intensity === 'leggero'
                              ? 'Leggero'
                              : session.intensity === 'intenso'
                              ? 'Intenso'
                              : 'Moderato'
                          }`
                        : ''}
                      {' · '}
                      {session.minutes} min · {session.met.toLocaleString('it-IT')} MET
                    </div>
                  </div>
                  <div
                    className={`text-sm font-semibold tabular-nums shrink-0 ${
                      session.kcal !== null
                        ? 'text-emerald-800 dark:text-[#10B981]'
                        : 'text-slate-600 dark:text-[#8E8E93]'
                    }`}
                  >
                    {session.kcal !== null
                      ? `${session.kcal.toLocaleString('it-IT')} kcal`
                      : '— kcal'}
                  </div>
                </div>
              ))}
            </div>

            <div className="px-4 py-2.5 bg-slate-100/75 dark:bg-[#1C1C1E]/30 border-t border-slate-200/90 dark:border-[#222225] text-[11px] leading-relaxed text-slate-600 dark:text-[#8E8E93]">
              Dati informativi sincronizzati dal cliente; non si sommano automaticamente al DET
              da LAF/Fattoriale per evitare doppi conteggi.
            </div>
          </div>
        )}
      </AccordionCard>

      {/* Optional Accordion (Female Only): Stato fisiologico Gravidanza */}
      {biometrics.sex === 'F' && (
        <AccordionCard
          title="Stato fisiologico: Gravidanza"
          subtitle="Opzionale · Supplemento energetico e indicazioni gestazionali"
          preview={pregnancyPreview}
          previewTone={isPregnancyActive ? 'emerald' : 'neutral'}
        >
          <div className="space-y-3.5">
            <div>
              <div className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1.5">
                Stato gestazionale
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E]">
                {PREGNANCY_STATUS_OPTIONS.map((opt) => {
                  const active = pregnancyStatus === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectPregnancyStatus(opt.id)}
                      className={`min-h-[38px] px-2 py-1 rounded-[8px] text-[11px] sm:text-xs transition-colors cursor-pointer ${
                        active
                          ? 'bg-white dark:bg-[#2C2C2E] text-emerald-800 dark:text-[#10B981] font-semibold'
                          : 'text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white font-medium'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {isPregnancyActive && (
              <>
                <div className="p-3 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-800 dark:text-white">
                      Supplemento energetico ({pregnancyOption.label})
                    </span>
                    <span className="font-semibold tabular-nums text-emerald-800 dark:text-[#10B981]">
                      +{pregnancySupplementKcal} kcal/g
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-[#8E8E93] leading-relaxed">
                    Applicato automaticamente al DET / Mantenimento (+0 kcal 1° trim., +250
                    kcal/g 2° trim., +500 kcal/g 3° trim.). I suggerimenti di Cutting / deficit
                    calorico sono disabilitati.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-800 dark:text-white">
                    Intervalli orientativi di aumento di peso in gravidanza
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {PREGNANCY_WEIGHT_GAIN_RANGES.map((row) => {
                      const matches = row.matchesBmi(effectiveBmi);
                      return (
                        <div
                          key={row.id}
                          className={`px-2.5 py-2 rounded-[9px] border ${
                            matches
                              ? 'border-[#059669] dark:border-[#10B981] bg-[#059669]/5 dark:bg-[#10B981]/10'
                              : 'border-slate-200/90 dark:border-[#222225] bg-slate-100/75 dark:bg-[#1C1C1E]/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 text-[11px]">
                            <span className="font-medium text-slate-800 dark:text-white">
                              {row.label}
                            </span>
                            <span className="text-[10px] tabular-nums text-slate-600 dark:text-[#8E8E93]">
                              {row.bmiHint}
                            </span>
                          </div>
                          <div
                            className={`text-xs font-semibold tabular-nums mt-0.5 ${
                              matches
                                ? 'text-emerald-800 dark:text-[#10B981]'
                                : 'text-slate-800 dark:text-white'
                            }`}
                          >
                            {row.gainRange}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-[#8E8E93]">
                  <div className="font-semibold text-slate-800 dark:text-white">
                    Raccomandazioni nutrizionali e di sicurezza alimentare
                  </div>
                  <ul className="space-y-1 list-disc pl-4">
                    <li>
                      <span className="font-medium text-slate-800 dark:text-white">
                        Priorità micronutrienti:
                      </span>{' '}
                      folati (vitamina B9), ferro, calcio e vitamine del gruppo B.
                    </li>
                    <li>
                      <span className="font-medium text-slate-800 dark:text-white">
                        Alimenti da evitare:
                      </span>{' '}
                      carni crude o insaccati non cotti, frutta e verdura cruda non lavate
                      accuratamente, latte e formaggi non pastorizzati.
                    </li>
                  </ul>
                  <p className="pt-1.5 border-t border-slate-200/90 dark:border-[#222225] text-[11px] font-medium text-slate-800 dark:text-white">
                    Nota clinica: indicazioni puramente orientative. Per piano nutrizionale,
                    integrazioni e monitoraggio gestazionale rimandare sempre al medico o al
                    nutrizionista abilitato.
                  </p>
                </div>
              </>
            )}
          </div>
        </AccordionCard>
      )}

      {/* Step 3 — Accordion 3: Fase Energetica & Target Calorico della Fase */}
      <AccordionCard
        title="3. Fase Energetica (Target Calorico) & Trend Peso"
        subtitle={
          weightRate.calculable && weightRate.weeklyPctChange !== null
            ? `Trend peso: ${weightRate.weeklyPctChange > 0 ? '+' : ''}${weightRate.weeklyPctChange.toFixed(2)}%/sett`
            : 'DET ± deficit/surplus reale della fase e velocità ponderale'
        }
        preview={phaseShortLabel}
        previewTone={phasePreviewTone}
      >
        <div className="space-y-4">
          {/* Phase Selector */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E]">
            {PHASE_OPTIONS.map((p) => {
              const active = effectivePhase === p.id;
              const disabled = isPregnancyActive && p.id === 'cutting';
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleSelectPhase(p.id)}
                  className={`h-9 px-2 rounded-[8px] text-xs transition-colors whitespace-nowrap ${
                    disabled
                      ? 'opacity-40 cursor-not-allowed text-slate-600 dark:text-[#8E8E93] font-medium'
                      : active
                      ? 'bg-white dark:bg-[#2C2C2E] text-emerald-800 dark:text-[#10B981] font-semibold cursor-pointer'
                      : 'text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white font-medium cursor-pointer'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {isPregnancyActive && (
            <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
              Stato gravidanza attivo ({pregnancyOption.label}): i suggerimenti di Cutting e
              deficit calorico sono disabilitati.
            </div>
          )}

          {/* Subject Level Selector */}
          <div>
            <div className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1.5">
              Livello del soggetto
            </div>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E]">
              {LEVEL_OPTIONS.map((lvl) => {
                const active = eCfg.subjectLevel === lvl.id;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => handleSelectLevel(lvl.id)}
                    className={`h-9 px-2 rounded-[8px] text-[11px] sm:text-xs transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#2C2C2E] text-slate-800 dark:text-white font-semibold'
                        : 'text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white font-medium'
                    }`}
                  >
                    <span className="sm:hidden">{lvl.shortLabel}</span>
                    <span className="hidden sm:inline">{lvl.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sedentary Bulking Warning Gate */}
          {pendingSedentaryBulk && (
            <div className="p-3.5 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-[#F59E0B] space-y-2.5">
              <div className="flex items-start gap-2 text-xs font-medium text-amber-800 dark:text-[#F59E0B]">
                <AlertTriangle strokeWidth={1.75} className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Avviso Bulking su soggetto Sedentario / Principiante: senza allenamento
                  contro resistenza strutturato il surplus favorisce prevalentemente
                  l’accumulo di massa grassa.
                </span>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingSedentaryBulk(false)}
                  className="h-8 px-3 rounded-[8px] bg-white dark:bg-[#2C2C2E] text-xs font-medium text-slate-800 dark:text-white cursor-pointer"
                >
                  Mantieni fase attuale
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSedentaryBulk}
                  className="h-8 px-3 rounded-[8px] bg-slate-800 dark:bg-white text-white dark:text-[#000000] text-xs font-semibold cursor-pointer"
                >
                  Attiva comunque Bulking
                </button>
              </div>
            </div>
          )}

          {/* Maintenance Summary Strip */}
          {effectivePhase === 'maintenance' && (
            <div className="px-3.5 py-2.5 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-600 dark:text-[#8E8E93]">
                Normocalorica · 0% (0 kcal/die)
              </span>
              <span className="font-semibold tabular-nums text-slate-800 dark:text-white">
                Target fase {phaseTargetKcal.toLocaleString('it-IT')} kcal
              </span>
            </div>
          )}

          {/* Bidirectional Deficit / Surplus Controls */}
          {effectivePhase !== 'maintenance' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                    {effectivePhase === 'cutting' ? 'Deficit (% su DET)' : 'Surplus (% su DET)'}
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={percentDraft}
                    onFocus={() => setActivePhaseField('percent')}
                    onBlur={handleBlurPercent}
                    onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                    onChange={(e) => handleChangePercent(e.target.value)}
                    aria-label={
                      effectivePhase === 'cutting'
                        ? 'Percentuale di deficit su DET'
                        : 'Percentuale di surplus su DET'
                    }
                    className="w-full h-10 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] text-sm font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                    {effectivePhase === 'cutting' ? 'Deficit (kcal/die)' : 'Surplus (kcal/die)'}
                    {maxDeltaKcal > 0 && (
                      <span className="font-normal text-slate-500">
                        {' '}
                        · max {maxDeltaKcal}
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={deltaKcalDraft}
                    onFocus={() => setActivePhaseField('kcal')}
                    onBlur={handleBlurDeltaKcal}
                    onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                    onChange={(e) => handleChangeDeltaKcal(e.target.value)}
                    aria-label={
                      effectivePhase === 'cutting'
                        ? 'Deficit giornaliero in kcal'
                        : 'Surplus giornaliero in kcal'
                    }
                    className="w-full h-10 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] text-sm font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
                  />
                </div>

                <div className="col-span-2 sm:col-span-1 h-10 px-3 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] flex items-center justify-between">
                  <span className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                    Target fase
                  </span>
                  <span className="text-sm font-semibold tabular-nums text-emerald-800 dark:text-[#10B981]">
                    {phaseTargetKcal.toLocaleString('it-IT')} kcal
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-600 dark:text-[#8E8E93]">
                  Classificazione operativa:{' '}
                  <span
                    className={`font-semibold ${
                      phaseClass.severity === 'blocked'
                        ? 'text-red-700 dark:text-[#EF4444]'
                        : phaseClass.severity === 'warning'
                        ? 'text-[#D97706] dark:text-[#F59E0B]'
                        : 'text-emerald-800 dark:text-[#10B981]'
                    }`}
                  >
                    {phaseClass.label}
                  </span>
                </span>
                <span className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93]">
                  {phaseDeltaSummaryLabel}
                </span>
              </div>

              {currentCascadeBlockedByRedSafety && (
                <div className="p-3 rounded-[10px] bg-[#EF4444]/10 border border-[#EF4444]/40 flex items-start gap-2 text-xs font-medium text-red-700 dark:text-[#EF4444]">
                  <ShieldAlert strokeWidth={1.75} className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Safety Rosso attivo: il Target attivo ({cfg.targetKcal.toLocaleString('it-IT')}{' '}
                    kcal) non viene ridotto automaticamente in Cutting. Verifica i parametri in
                    Wellness &amp; Analisi o imposta Mantenimento.
                  </span>
                </div>
              )}

              {phaseClass.warningMessage && (
                <div
                  className={`p-3 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border space-y-2 ${
                    phaseClass.severity === 'blocked'
                      ? 'border-[#EF4444]'
                      : 'border-[#F59E0B]'
                  }`}
                >
                  <div
                    className={`flex items-start gap-2 text-xs font-medium ${
                      phaseClass.severity === 'blocked'
                        ? 'text-red-700 dark:text-[#EF4444]'
                        : 'text-amber-800 dark:text-[#F59E0B]'
                    }`}
                  >
                    <AlertTriangle strokeWidth={1.75} className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{phaseClass.warningMessage}</span>
                  </div>

                  {phaseClass.requiresExplicitConfirmation && (
                    <label className="flex items-start gap-2 pt-1 text-xs text-slate-800 dark:text-white cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={eCfg.extremePhaseConfirmed}
                        onChange={(e) =>
                          commitWithCascade(undefined, {
                            extremePhaseConfirmed: e.target.checked,
                          })
                        }
                        className="mt-0.5 accent-[#059669] dark:accent-[#10B981]"
                      />
                      <span>
                        Conferma esplicita del professionista: autorizzo l’applicazione di
                        questo margine energetico estremo al Target attivo.
                      </span>
                    </label>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Weight Rate of Change */}
          <div className="pt-3 border-t border-slate-200/90 dark:border-[#222225] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-slate-800 dark:text-white">
                    Velocità di variazione del peso
                  </span>
                  <span className="text-[10px] text-slate-600 dark:text-[#8E8E93]">
                    · {weightRate.calculable ? 'Misurato' : 'Dati mancanti'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-[#8E8E93] tabular-nums">
                  {weightRate.calculable && weightRate.fromDate && weightRate.toDate
                    ? `Pesate Valutazione (${formatItalianDate(weightRate.fromDate)} → ${formatItalianDate(weightRate.toDate)})`
                    : 'Calcolata automaticamente dalle rilevazioni del Modulo Valutazione'}
                </p>
              </div>

              <div className="text-right">
                {weightRate.calculable && weightRate.weeklyPctChange !== null ? (
                  <>
                    <div className="text-sm font-semibold tabular-nums text-slate-800 dark:text-white">
                      {weightRate.weeklyPctChange > 0 ? '+' : ''}
                      {weightRate.weeklyPctChange.toFixed(2)}% / sett
                    </div>
                    <div className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93]">
                      {weightRate.weeklyKgChange !== null
                        ? `${weightRate.weeklyKgChange > 0 ? '+' : ''}${weightRate.weeklyKgChange.toFixed(2)} kg/sett`
                        : ''}
                    </div>
                  </>
                ) : (
                  <span className="text-xs font-medium text-slate-600 dark:text-[#8E8E93]">
                    Non calcolabile
                  </span>
                )}
              </div>
            </div>

            <div className="text-xs text-slate-600 dark:text-[#8E8E93]">
              Esito:{' '}
              <span
                className={`font-semibold ${
                  weightRate.comparisonStatus === 'in_target'
                    ? 'text-emerald-800 dark:text-[#10B981]'
                    : weightRate.comparisonStatus === 'too_fast' ||
                      weightRate.comparisonStatus === 'opposite'
                    ? 'text-[#D97706] dark:text-[#F59E0B]'
                    : 'text-slate-800 dark:text-white'
                }`}
              >
                {weightRate.comparisonLabel}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-[#8E8E93] mb-1">
                  Target min (%/sett · Manuale)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={String(activeRateMin)}
                  onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                  onChange={(e) => {
                    const s = sanitizeDecimalInput(e.target.value, 5);
                    const n = Number(s.replace(',', '.'));
                    updateEnergyConfigOnly({
                      customRateMinPct: s === '' ? null : Number.isFinite(n) ? n : activeRateMin,
                    });
                  }}
                  className="w-full h-9 px-2.5 rounded-[8px] bg-slate-100/90 dark:bg-[#1C1C1E] text-xs font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-600 dark:text-[#8E8E93] mb-1">
                  Target max (%/sett · Manuale)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={String(activeRateMax)}
                  onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                  onChange={(e) => {
                    const s = sanitizeDecimalInput(e.target.value, 5);
                    const n = Number(s.replace(',', '.'));
                    updateEnergyConfigOnly({
                      customRateMaxPct: s === '' ? null : Number.isFinite(n) ? n : activeRateMax,
                    });
                  }}
                  className="w-full h-9 px-2.5 rounded-[8px] bg-slate-100/90 dark:bg-[#1C1C1E] text-xs font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
                />
              </div>
            </div>
          </div>
        </div>
      </AccordionCard>

      {/* Step 4 — Accordion 4: Ripartizione Macronutrienti (chiusa sul Target fase) & Override manuale */}
      <AccordionCard
        title="4. Ripartizione Macronutrienti (LARN / Atleta)"
        subtitle="Chiusa esattamente sul Target della Fase · 4 kcal/g P e C · 9 kcal/g G"
        preview={macroPreview}
        noPadding
      >
        <div className="px-4 py-3 border-b border-slate-200/90 dark:border-[#222225] flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-[#8E8E93]">
            Protocollo di ripartizione
          </span>
          <div className="flex items-center gap-1 p-0.5 rounded-[9px] bg-slate-100/90 dark:bg-[#1C1C1E]">
            <button
              type="button"
              onClick={() => commitWithCascade({ macroPreset: 'larn' })}
              className={`h-8 px-3 rounded-[7px] text-xs font-medium transition-colors cursor-pointer ${
                cfg.macroPreset !== 'athlete'
                  ? 'bg-white dark:bg-[#2C2C2E] text-slate-800 dark:text-white font-semibold'
                  : 'text-slate-600 dark:text-[#8E8E93]'
              }`}
            >
              Standard LARN
            </button>
            <button
              type="button"
              onClick={() => commitWithCascade({ macroPreset: 'athlete' })}
              className={`h-8 px-3 rounded-[7px] text-xs font-medium transition-colors cursor-pointer ${
                cfg.macroPreset === 'athlete'
                  ? 'bg-white dark:bg-[#2C2C2E] text-slate-800 dark:text-white font-semibold'
                  : 'text-slate-600 dark:text-[#8E8E93]'
              }`}
            >
              Atleta
            </button>
          </div>
        </div>

        <div className="p-4 space-y-4">
          {cfg.macroPreset !== 'athlete' ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-slate-600 dark:text-[#8E8E93]">
                    Carboidrati (45–60%)
                  </span>
                  <span className="font-semibold tabular-nums text-slate-800 dark:text-white">
                    {formatPercentIt(macros.carbsPct)}% · {macros.carbsG} g
                  </span>
                </div>
                <input
                  type="range"
                  min={45}
                  max={60}
                  step={1}
                  value={larnCarbSliderValue}
                  onChange={(e) => handleLarnCarbSliderChange(Number(e.target.value))}
                  className="w-full accent-[#059669] dark:accent-[#10B981] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-slate-600 dark:text-[#8E8E93]">
                    Grassi (20–35%)
                  </span>
                  <span className="font-semibold tabular-nums text-slate-800 dark:text-white">
                    {formatPercentIt(macros.fatPct)}% · {macros.fatG} g
                  </span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={35}
                  step={1}
                  value={cfg.larnFatPercent}
                  onChange={(e) => handleLarnFatSliderChange(Number(e.target.value))}
                  className="w-full accent-[#059669] dark:accent-[#10B981] cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-600 dark:text-[#8E8E93] mb-1">
                  Proteine (PRI LARN: 0,9 g/kg) · {macros.proteinG} g
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={larnProteinDraft}
                    onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                    onChange={(e) => {
                      const s = sanitizeDecimalInput(e.target.value, 4, larnProteinDraft);
                      setLarnProteinDraft(s);
                      if (s === '' || s === '.' || s === ',') return;
                      const n = Number(s.replace(',', '.'));
                      if (Number.isFinite(n)) {
                        commitWithCascade({ larnProteinGPerKg: n });
                      }
                    }}
                    onBlur={() =>
                      setLarnProteinDraft(formatDecimalDraft(cfg.larnProteinGPerKg, 2))
                    }
                    className="w-full h-9 px-2.5 rounded-[8px] bg-slate-100/90 dark:bg-[#1C1C1E] text-sm font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
                  />
                  <span className="text-xs text-slate-600 dark:text-[#8E8E93] shrink-0">
                    g/kg
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* Athlete Reference Weight Selector */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
                    Peso di riferimento per g/kg
                  </span>
                  <span className="text-[11px] font-semibold tabular-nums text-slate-800 dark:text-white">
                    Riferimento attivo:{' '}
                    {athleteWeightInfo.referenceWeightKg.toFixed(1).replace('.', ',')} kg ·{' '}
                    {athleteWeightInfo.label}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E]">
                  {weightBasisOptions.map((opt) => {
                    const active = (cfg.athleteWeightBasis ?? 'auto') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={opt.disabled}
                        onClick={() => handleSelectAthleteWeightBasis(opt.id)}
                        className={`h-8 px-2 rounded-[8px] text-[11px] transition-colors whitespace-nowrap ${
                          opt.disabled
                            ? 'opacity-40 cursor-not-allowed text-slate-600 dark:text-[#8E8E93] font-medium'
                            : active
                            ? 'bg-white dark:bg-[#2C2C2E] text-emerald-800 dark:text-[#10B981] font-semibold cursor-pointer'
                            : 'text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white font-medium cursor-pointer'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {athleteWeightInfo.autoNote && (
                  <p className="text-[11px] leading-snug text-slate-600 dark:text-[#8E8E93]">
                    {athleteWeightInfo.autoNote}
                  </p>
                )}
              </div>

              {/* Training Volume Reference (used for carb adequacy verification) */}
              <div>
                <div className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1.5">
                  Volume di allenamento (riferimento Carboidrati g/kg)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                  {ATHLETE_VOLUME_OPTIONS.map((opt) => {
                    const active = cfg.athleteVolume === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectAthleteVolume(opt.id)}
                        className={`p-2.5 rounded-[10px] border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#059669] dark:border-[#10B981] bg-[#F5F7FA] dark:bg-[#1C1C1E]'
                            : 'border-slate-200/90 dark:border-[#222225] hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E]/50'
                        }`}
                      >
                        <div className="text-xs font-semibold text-slate-800 dark:text-white">
                          {opt.label}
                        </div>
                        <div className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93] mt-0.5">
                          {opt.minGPerKg}–{opt.maxGPerKg} g/kg · {opt.durationHint}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Athlete Macro Inputs: Protein (g/kg), Fat (% or g/kg), Carbs (auto-closed on Target fase) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block text-[11px] text-slate-600 dark:text-[#8E8E93] mb-1">
                    Proteine (g/kg rif.) · {macros.proteinG} g
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={athleteProteinDraft}
                    onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                    onChange={(e) => {
                      const s = sanitizeDecimalInput(e.target.value, 4, athleteProteinDraft);
                      setAthleteProteinDraft(s);
                      if (s === '' || s === '.' || s === ',') return;
                      const n = Number(s.replace(',', '.'));
                      if (Number.isFinite(n)) {
                        commitWithCascade({ athleteProteinGPerKg: n });
                      }
                    }}
                    onBlur={() =>
                      setAthleteProteinDraft(formatDecimalDraft(cfg.athleteProteinGPerKg, 2))
                    }
                    className="w-full h-9 px-2.5 rounded-[8px] bg-slate-100/90 dark:bg-[#1C1C1E] text-sm font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                      Grassi ({cfg.athleteFatMode === 'g_per_kg' ? 'g/kg rif.' : '%'}) ·{' '}
                      {macros.fatG} g
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        commitWithCascade({
                          athleteFatMode: (cfg.athleteFatMode === 'g_per_kg'
                            ? 'percent'
                            : 'g_per_kg') as FatTargetMode,
                        })
                      }
                      className="text-[11px] font-medium text-emerald-800 dark:text-[#10B981] cursor-pointer"
                    >
                      Usa {cfg.athleteFatMode === 'g_per_kg' ? '%' : 'g/kg'}
                    </button>
                  </div>
                  {cfg.athleteFatMode === 'g_per_kg' ? (
                    <input
                      type="text"
                      inputMode="decimal"
                      value={athleteFatGPerKgDraft}
                      onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                      onChange={(e) => {
                        const s = sanitizeDecimalInput(
                          e.target.value,
                          3,
                          athleteFatGPerKgDraft
                        );
                        setAthleteFatGPerKgDraft(s);
                        if (s === '' || s === '.' || s === ',') return;
                        const n = Number(s.replace(',', '.'));
                        if (Number.isFinite(n)) {
                          commitWithCascade({ athleteFatGPerKg: n });
                        }
                      }}
                      onBlur={() =>
                        setAthleteFatGPerKgDraft(formatDecimalDraft(cfg.athleteFatGPerKg, 2))
                      }
                      className="w-full h-9 px-2.5 rounded-[8px] bg-slate-100/90 dark:bg-[#1C1C1E] text-sm font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
                    />
                  ) : (
                    <input
                      type="text"
                      inputMode="numeric"
                      value={athleteFatPctDraft}
                      onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                      onChange={(e) => {
                        const s = sanitizeIntegerInput(e.target.value, 45, athleteFatPctDraft);
                        setAthleteFatPctDraft(s);
                        if (s === '') return;
                        const n = Number(s);
                        if (Number.isFinite(n)) {
                          commitWithCascade({ athleteFatPercent: n });
                        }
                      }}
                      onBlur={() =>
                        setAthleteFatPctDraft(String(Math.round(cfg.athleteFatPercent)))
                      }
                      className="w-full h-9 px-2.5 rounded-[8px] bg-slate-100/90 dark:bg-[#1C1C1E] text-sm font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
                    />
                  )}
                </div>

                <div>
                  <div className="text-[11px] text-slate-600 dark:text-[#8E8E93] mb-1">
                    Carboidrati (chiusura su Target fase)
                  </div>
                  <div className="h-9 px-2.5 rounded-[8px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-2 text-xs tabular-nums">
                    <span className="font-semibold text-slate-800 dark:text-white">
                      {macros.carbsG} g
                    </span>
                    <span className="text-slate-600 dark:text-[#8E8E93]">
                      {macros.actualCarbGPerKg.toFixed(1).replace('.', ',')} g/kg ·{' '}
                      {formatPercentIt(macros.carbsPct)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Discrete Amber Carb-Volume Adequacy Warning (never raises total kcal) */}
              {macros.carbVolumeWarning && (
                <div className="p-3 rounded-[10px] bg-[#F59E0B]/10 border border-[#F59E0B]/40 flex items-start gap-2 text-xs text-amber-800 dark:text-[#FBBF24]">
                  <AlertTriangle strokeWidth={1.75} className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{macros.carbVolumeWarning}</span>
                </div>
              )}
            </div>
          )}

          {/* Cascaded Exact Closure Strip */}
          <div className="p-3.5 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] space-y-2">
            {currentCascadeBlockedByRedSafety && (
              <div className="flex items-start gap-2 text-xs font-medium text-red-700 dark:text-[#EF4444]">
                <ShieldAlert strokeWidth={1.75} className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Riduzione calorica in Cutting bloccata dal Safety Engine (Criticità).
                </span>
              </div>
            )}

            {!currentCascadeBlockedByRedSafety && currentCascadeBlockedByExtremePhase && (
              <div className="flex items-start gap-2 text-xs font-medium text-red-700 dark:text-[#EF4444]">
                <AlertTriangle strokeWidth={1.75} className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Aggiornamento sospeso: spunta la conferma esplicita del professionista nella
                  sezione Fase Energetica.
                </span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="space-y-0.5">
                <div className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
                  Ripartizione a cascata ({cfg.macroPreset === 'athlete' ? 'Atleta' : 'Standard LARN'})
                </div>
                <div className="text-sm font-semibold tabular-nums text-slate-800 dark:text-white">
                  {phaseTargetKcal.toLocaleString('it-IT')} kcal · P {macros.proteinG}g · C{' '}
                  {macros.carbsG}g · G {macros.fatG}g
                </div>
                <div className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93]">
                  {formatPercentIt(macros.proteinPct)}% P · {formatPercentIt(macros.carbsPct)}% C ·{' '}
                  {formatPercentIt(macros.fatPct)}% G · Fibre {macros.fiberG} g · Saturi max{' '}
                  {macros.saturatedFatMaxG} g
                </div>
              </div>

              {cfg.isManualTargetOverride ? (
                <button
                  type="button"
                  disabled={
                    currentCascadeBlockedByRedSafety || currentCascadeBlockedByExtremePhase
                  }
                  onClick={handleRestoreFromCalculation}
                  className="h-9 px-3.5 rounded-[9px] bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#059669] disabled:opacity-40 text-white dark:text-[#000000] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                >
                  <RotateCcw strokeWidth={2} className="w-3.5 h-3.5" />
                  <span>Ripristina da calcolo</span>
                </button>
              ) : (
                !currentCascadeBlockedByRedSafety &&
                !currentCascadeBlockedByExtremePhase && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-[#10B981] shrink-0">
                    <Check strokeWidth={2.25} className="w-3.5 h-3.5" />
                    <span>Attivo in tutta l’app</span>
                  </span>
                )
              )}
            </div>
          </div>
        </div>

        {/* Editable Active Targets (Manual Override) */}
        <div className="px-4 py-3.5 border-t border-slate-200/90 dark:border-[#222225]">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-semibold text-slate-800 dark:text-white">
                  Target giornalieri attivi (modifica manuale)
                </h3>
                {cfg.isManualTargetOverride && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100/90 dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#2C2C2E] text-slate-800 dark:text-white leading-none">
                    Personalizzato
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-[#8E8E93] tabular-nums mt-0.5">
                Somma macro: {manualMacroKcal.toLocaleString('it-IT')} kcal
                {manualMacroDiff !== 0 && (
                  <span className="text-[#D97706] dark:text-[#FBBF24]">
                    {' '}
                    ({manualMacroDiff > 0 ? '+' : ''}
                    {manualMacroDiff} kcal vs Target)
                  </span>
                )}{' '}
                · Fibre LARN: {fiberRangeMin}–{fiberRangeMax} g · Saturi &lt;10%:{' '}
                {satLimit10PctG} g
              </p>
            </div>

            {cfg.isManualTargetOverride &&
              !currentCascadeBlockedByRedSafety &&
              !currentCascadeBlockedByExtremePhase && (
                <button
                  type="button"
                  onClick={handleRestoreFromCalculation}
                  className="text-[11px] font-semibold text-emerald-800 dark:text-[#10B981] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <RotateCcw strokeWidth={2} className="w-3 h-3" />
                  <span>Ripristina da calcolo</span>
                </button>
              )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-slate-600 dark:text-[#8E8E93] mb-1">
                Target Kcal
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={cfg.targetKcal === 0 ? '' : String(cfg.targetKcal)}
                onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                onChange={(e) => {
                  const s = sanitizeIntegerInput(e.target.value, 12000);
                  const nextKcal = s ? Number(s) : 0;
                  updateConfigDirect({
                    targetKcal: nextKcal,
                    targetFiberG: Math.round((nextKcal / 1000) * 14.5),
                    targetSaturatedFatMaxG: Math.round((nextKcal * 0.1) / 9),
                    isManualTargetOverride: true,
                  });
                }}
                className="w-full h-10 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] text-sm font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-600 dark:text-[#8E8E93] mb-1">
                Proteine (g){' '}
                {effectiveWeight > 0 && (
                  <span className="tabular-nums">
                    · {(cfg.targetProteinG / effectiveWeight).toFixed(1)} g/kg
                  </span>
                )}
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={cfg.targetProteinG === 0 ? '' : String(cfg.targetProteinG)}
                onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                onChange={(e) => {
                  const s = sanitizeIntegerInput(e.target.value, 800);
                  updateConfigDirect({
                    targetProteinG: s ? Number(s) : 0,
                    isManualTargetOverride: true,
                  });
                }}
                className="w-full h-10 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] text-sm font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-600 dark:text-[#8E8E93] mb-1">
                Carboidrati (g){' '}
                {effectiveWeight > 0 && (
                  <span className="tabular-nums">
                    · {(cfg.targetCarbsG / effectiveWeight).toFixed(1)} g/kg
                  </span>
                )}
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={cfg.targetCarbsG === 0 ? '' : String(cfg.targetCarbsG)}
                onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                onChange={(e) => {
                  const s = sanitizeIntegerInput(e.target.value, 1500);
                  updateConfigDirect({
                    targetCarbsG: s ? Number(s) : 0,
                    isManualTargetOverride: true,
                  });
                }}
                className="w-full h-10 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] text-sm font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-600 dark:text-[#8E8E93] mb-1">
                Grassi (g){' '}
                {effectiveWeight > 0 && (
                  <span className="tabular-nums">
                    · {(cfg.targetFatG / effectiveWeight).toFixed(1)} g/kg
                  </span>
                )}
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={cfg.targetFatG === 0 ? '' : String(cfg.targetFatG)}
                onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                onChange={(e) => {
                  const s = sanitizeIntegerInput(e.target.value, 500);
                  updateConfigDirect({
                    targetFatG: s ? Number(s) : 0,
                    isManualTargetOverride: true,
                  });
                }}
                className="w-full h-10 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] text-sm font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-600 dark:text-[#8E8E93] mb-1">
                Fibre target (g)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={cfg.targetFiberG === 0 ? '' : String(cfg.targetFiberG)}
                onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                onChange={(e) => {
                  const s = sanitizeIntegerInput(e.target.value, 150);
                  updateConfigDirect({
                    targetFiberG: s ? Number(s) : 0,
                    isManualTargetOverride: true,
                  });
                }}
                className="w-full h-10 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] text-sm font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-600 dark:text-[#8E8E93] mb-1">
                Saturi max (g &lt;10%)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={
                  cfg.targetSaturatedFatMaxG === 0 ? '' : String(cfg.targetSaturatedFatMaxG)
                }
                onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                onChange={(e) => {
                  const s = sanitizeIntegerInput(e.target.value, 200);
                  updateConfigDirect({
                    targetSaturatedFatMaxG: s ? Number(s) : 0,
                    isManualTargetOverride: true,
                  });
                }}
                className="w-full h-10 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] text-sm font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
              />
            </div>
          </div>

          {/* Daily Water Target Setting */}
          <div className="mt-4 pt-3.5 border-t border-slate-200/90 dark:border-[#222225] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-semibold text-slate-800 dark:text-white">
                  Target idratazione giornaliero
                </h4>
                <p className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93]">
                  Target attivo cliente:{' '}
                  <span className="font-semibold text-emerald-800 dark:text-[#10B981]">
                    {effectiveWaterTargetMl.toLocaleString('it-IT')} ml/die
                  </span>
                </p>
              </div>

              <div className="flex items-center gap-1 p-0.5 rounded-[9px] bg-slate-100/90 dark:bg-[#1C1C1E]">
                {(
                  [
                    { id: 'weight_35', label: '35 ml/kg' },
                    { id: 'kcal_1', label: '1 ml/kcal' },
                    { id: 'manual', label: 'Manuale' },
                  ] as Array<{ id: WaterTargetMode; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateConfigDirect({ waterTargetMode: opt.id })}
                    className={`h-8 px-2.5 rounded-[7px] text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      cfg.waterTargetMode === opt.id
                        ? 'bg-white dark:bg-[#2C2C2E] text-slate-800 dark:text-white font-semibold'
                        : 'text-slate-600 dark:text-[#8E8E93]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {cfg.waterTargetMode === 'manual' && (
              <div className="flex items-center gap-2">
                <label className="text-xs text-slate-600 dark:text-[#8E8E93] whitespace-nowrap">
                  Target manuale (ml):
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={cfg.manualWaterTargetMl === 0 ? '' : String(cfg.manualWaterTargetMl)}
                  onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                  onChange={(e) => {
                    const cleaned = sanitizeIntegerInput(e.target.value, 10000);
                    updateConfigDirect({
                      waterTargetMode: 'manual',
                      manualWaterTargetMl: cleaned ? Number(cleaned) : 0,
                    });
                  }}
                  aria-label="Target acqua giornaliero manuale in ml"
                  className="w-28 h-9 px-3 rounded-[8px] bg-slate-100/90 dark:bg-[#1C1C1E] text-sm font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
                />
              </div>
            )}
          </div>
        </div>
      </AccordionCard>
    </div>
  );
}
